const express = require('express');
const cors = require('cors');
let app = express();
app.use(express.json());
let port = 3010

const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { sql, conectar } = require('./database.js');

app.use(cors());

const pastaUploads = path.join(__dirname, "./img");

app.use("/img", express.static(pastaUploads));

if (!fs.existsSync(pastaUploads)) {
    fs.mkdirSync(pastaUploads, { recursive: true });
}

const storage = multer.diskStorage({

    destination: function (req, file, cb) {
        cb(null, pastaUploads);
    },

    filename: function (req, file, cb) {

        const extensao = path.extname(file.originalname);

        const nomeArquivo =
            `${Date.now()}-${Math.round(Math.random() * 1E9)}${extensao}`;

        cb(null, nomeArquivo);
    }
});

const upload = multer({
    storage: storage
})

// Usuário fixo enquanto o módulo de cadastro/login (outro módulo do projeto) não estiver integrado
const ID_USUARIO_FIXO = 1;

// Histórico (doações ou retiradas). Só aparecem os itens em que o atendente já escolheu o lote.
async function listarHistorico(tipo) {
    const cn = await conectar();
    const resultado = await cn.request()
        .input('tipo', sql.VarChar(10), tipo)
        .query(`
            SELECT a.Id_agendamento, lm.Id_lote_produto, p.Categoria, a.Data_agendada, lp.Validade, lp.Lote, lm.Quantidade FROM Agendamento a
            INNER JOIN Movimentacao m ON a.Id_agendamento = m.Id_agendamento AND m.Tipo = @tipo
            INNER JOIN Lote_movimentacao lm ON m.Id_movimentacao = lm.Id_movimentacao
            INNER JOIN Lote_produto lp ON lm.Id_lote_produto = lp.Id_lote_produto
            INNER JOIN Produto p ON p.Id_produto = lp.Id_produto
            ORDER BY a.Data_agendada DESC;
        `)
    return resultado.recordset;
}

app.get('/retirada', async (req, resp) => {
    try {
        resp.json(await listarHistorico('Retirada'))
    } catch (error) {
        console.error("Erro ao listar retiradas: ", error.message);
        resp.status(500).json({ erro: "Não foi possível carregar as retiradas.", detalhe: error.message })
    }
})

app.get('/doacao', async (req, resp) => {
    try {
        resp.json(await listarHistorico('Doacao'))
    } catch (error) {
        console.error("Erro ao listar doações: ", error.message);
        resp.status(500).json({ erro: "Não foi possível carregar as doações.", detalhe: error.message })
    }
})

// GET /recibo/:id?tipo=Doacao|Retirada
// Dados de um agendamento para montar o recibo: pessoa + itens (produto, lote, quantidade)
app.get('/recibo/:id', async (req, resp) => {
    try {
        const tipo = req.query.tipo === 'Retirada' ? 'Retirada' : 'Doacao';
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return resp.status(400).json({ erro: "Código do recibo inválido." })
        }

        const cn = await conectar();
        const resultado = await cn.request()
            .input('id', sql.Int, id)
            .input('tipo', sql.VarChar(10), tipo)
            .query(`
                -- CPF/CNPJ por subconsulta (TOP 1): se o usuário tiver mais de um documento
                -- cadastrado, um JOIN repetiria cada item do recibo uma vez por documento
                SELECT a.Id_agendamento, a.Data_agendada, m.Tipo,
                       u.Nome,
                       (SELECT TOP 1 f.CPF FROM Fisico f WHERE f.Id_usuario = u.Id_usuario ORDER BY f.CPF) AS CPF,
                       (SELECT TOP 1 j.CNPJ FROM Juridico j WHERE j.Id_usuario = u.Id_usuario ORDER BY j.CNPJ) AS CNPJ,
                       p.Id_produto, p.Nome AS Produto, p.Peso, p.Categoria,
                       lp.Lote, lm.Quantidade
                FROM Agendamento a
                INNER JOIN Usuario u ON u.Id_usuario = a.Id_usuario
                INNER JOIN Movimentacao m ON m.Id_agendamento = a.Id_agendamento AND m.Tipo = @tipo
                INNER JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao
                INNER JOIN Lote_produto lp ON lp.Id_lote_produto = lm.Id_lote_produto
                INNER JOIN Produto p ON p.Id_produto = lp.Id_produto
                WHERE a.Id_agendamento = @id
            `)

        const linhas = resultado.recordset;
        if (linhas.length === 0) {
            return resp.status(404).json({ erro: "Recibo não encontrado." })
        }

        const primeira = linhas[0];
        resp.json({
            Id_agendamento: Number(primeira.Id_agendamento),
            Tipo: primeira.Tipo,
            Data_agendada: primeira.Data_agendada,
            Nome: primeira.Nome,
            Documento: primeira.CPF ?? primeira.CNPJ ?? null,
            Itens: linhas.map(l => ({
                Id_produto: Number(l.Id_produto),
                Produto: l.Produto,
                Peso: l.Peso,
                Categoria: l.Categoria,
                Lote: l.Lote,
                Quantidade: l.Quantidade === null ? null : Number(l.Quantidade),
            })),
        })
    } catch (error) {
        console.error("Erro ao carregar recibo: ", error.message);
        resp.status(500).json({ erro: "Não foi possível carregar o recibo.", detalhe: error.message })
    }
})

// Cria o agendamento + a movimentação + a linha em Lote_movimentacao (só com o Id_movimentacao).
// O lote e a quantidade são escolhidos depois pelo atendente na tela de Admin.
// Tudo numa transação: se uma inserção falhar, nenhuma fica gravada.
async function criarAgendamento(dataAgendada, tipo) {
    const cn = await conectar();
    const resultado = await cn.request()
        .input('dataAgendada', sql.Date, dataAgendada)
        .input('tipo', sql.VarChar(10), tipo)
        .input('idUsuario', sql.Int, ID_USUARIO_FIXO)
        .query(`
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;

            DECLARE @idAgendamento INT, @idMovimentacao INT;

            INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario)
            VALUES (@dataAgendada, @tipo, @idUsuario);
            SET @idAgendamento = SCOPE_IDENTITY();

            INSERT INTO Movimentacao (Tipo, Id_agendamento)
            VALUES (@tipo, @idAgendamento);
            SET @idMovimentacao = SCOPE_IDENTITY();

            INSERT INTO Lote_movimentacao (Id_movimentacao)
            VALUES (@idMovimentacao);

            COMMIT TRANSACTION;

            SELECT @idAgendamento AS Id_agendamento, @idMovimentacao AS Id_movimentacao;
        `)
    return resultado.recordset[0];
}

app.post('/agendarDoacao', async (req, resp) => {
    try {
        const {
            dataAgendada,
        } = req.body

        const agendamento = await criarAgendamento(dataAgendada, 'Doacao');

        resp.status(201).json({
            "MS": "OK",
            ...agendamento
        })
    } catch (e) {
        console.error("Erro ao realizar agendamento: ", e.message);
        resp.status(500).json({ error: e.message });
    }
})

app.post('/agendarRetirada', async (req, resp) => {
    try {
        const {
            dataAgendada
        } = req.body

        const agendamento = await criarAgendamento(dataAgendada, 'Retirada');

        resp.status(201).json({
            "MS": "OK",
            ...agendamento
        })
    } catch (e) {
        console.error("Erro ao realizar agendamento: ", e.message)
        resp.status(500).json({ error: e.message })
    }
})

app.post('/cadastrarPet', upload.single("foto"), async (req, res) => {
    try {
        const {
            nome,
            idade,
            porte,
            especie,
            sexo,
            castrado,
            microchip
        } = req.body;

        // O FormData sempre envia texto: "1" = castrado, "0" = não castrado, vazio = não informado
        const castradoBit = castrado === '1' ? 1 : castrado === '0' ? 0 : null;

        const cn = await conectar();

        const result = await cn
        .request()
        .input('nome', sql.VarChar(50), nome)
        .input('idade', sql.VarChar(7), idade)
        .input('porte', sql.VarChar(10), porte)
        .input('especie', sql.VarChar(10), especie)
        .input('sexo', sql.Char(1), sexo || null)
        .input('castrado', sql.Bit, castradoBit)
        .input('microchip', sql.VarChar(19), microchip || null)
        .query(`
            INSERT INTO Animal
            (
                Nome,
                Idade,
                Porte,
                Especie,
                Sexo,
                Castrado,
                Microchip,
                CPF
            )
            OUTPUT INSERTED.*
            VALUES
            (
                @nome,
                @idade,
                @porte,
                @especie,
                @sexo,
                @castrado,
                @microchip,
                '617.517.719-38'
            )
        `)
        
        const idAnimal = result.recordset[0].Id_animal

        if (req.file) {
            const caminhoFoto = `/img/${req.file.filename}`

            await cn
            .request()
            .input("id_animal", sql.Int, idAnimal)
            .input("url_foto", sql.VarChar(255), caminhoFoto)
            .query(`
                INSERT INTO Foto
                (
                    Id_animal,
                    Url_foto,
                    Principal,
                    Data_cadastro
                )
                VALUES
                (
                    @id_animal,
                    @url_foto,
                    1,
                    GETDATE()
                )
            `)
        }

        res.status(201).json({
            mensagem: 'Animal cadastrado com sucesso!',
        })
    } catch (error) {
        console.error("Erro ao cadastrar pet: ", error);
        res.status(500).json({ erro: error.message })
    }
})

// Rotas da área Admin (Projeto/app/(private)/Admin): ver Server/rotas/admin.js
app.use('/admin', require('./rotas/admin.js'));
app.use('/admin', require('./rotas/adminOperacoes.js'));

app.listen(port, () => {
    console.log(`Servidor http://localhost:${port}`);
}); 