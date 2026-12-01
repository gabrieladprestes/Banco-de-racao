// Rotas usadas pela área Admin do Projeto (Next.js).
// Registradas no index_Sql.js com: app.use('/admin', require('./rotas/admin.js'))
//
// As respostas usam os nomes do banco (ex.: Especie "Canino"/"Felino", CEP).
// A tradução para o formato das telas fica no front, em Projeto/services.
//
// CRUD de donatários, doadores e animais:
//   GET    /admin/donatarios              lista (com os animais)
//   POST   /admin/donatarios              cadastra (Usuario + Fisico [+ animais])
//   PUT    /admin/donatarios/:id          altera os dados (o CPF não muda)
//   DELETE /admin/donatarios/:id          exclui (bloqueado se tiver agendamento)
//   POST   /admin/donatarios/:id/animais  cadastra um animal do donatário
//   PUT    /admin/animais/:id             altera um animal
//   DELETE /admin/animais/:id             exclui um animal (e as fotos dele)
//   GET    /admin/doadores                lista (com o histórico de doações)
//   POST   /admin/doadores                cadastra (Usuario + Fisico ou Juridico)
//   PUT    /admin/doadores/:id            altera os dados (o CPF/CNPJ não muda)
//   DELETE /admin/doadores/:id            exclui (bloqueado se tiver agendamento)

const express = require('express');
const { sql, conectar } = require('../database.js');

const router = express.Router();

// O driver do SQL Server pode devolver números como texto (ex.: "7"),
// e nem sempre do mesmo jeito em consultas diferentes. Converte antes de comparar.
const numero = valor => (valor === null || valor === undefined ? null : Number(valor));

// ---------------------------------------------------------------------------
// Erros: cada um vira um status HTTP com uma mensagem que a tela mostra
// ---------------------------------------------------------------------------

class ErroRequisicao extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}
const invalido = mensagem => new ErroRequisicao(400, mensagem);      // dado errado ou faltando
const naoEncontrado = mensagem => new ErroRequisicao(404, mensagem);
const conflito = mensagem => new ErroRequisicao(409, mensagem);      // CPF repetido, tem agendamento...

function responderErro(resp, contexto, error) {
    if (error instanceof ErroRequisicao) {
        return resp.status(error.status).json({ erro: error.message });
    }
    console.error(`Erro em ${contexto}:`, error.message);
    resp.status(500).json({ erro: `Não foi possível ${contexto}.`, detalhe: error.message });
}

// ---------------------------------------------------------------------------
// Validação: confere o que chega da tela antes de ir para o banco
// ---------------------------------------------------------------------------

const somenteDigitos = valor => String(valor ?? '').replace(/\D/g, '');

// Texto opcional ou obrigatório, com o tamanho máximo da coluna no banco
function texto(valor, campo, max, obrigatorio = false) {
    const t = String(valor ?? '').trim();
    if (obrigatorio && !t) throw invalido(`Informe ${campo}.`);
    if (t.length > max) throw invalido(`Campo ${campo.replace(/^(o|a) /, '')}: no máximo ${max} caracteres.`);
    return t || null;
}

// CPF e CNPJ ficam no banco com pontuação, como no script do grupo
function cpf(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 11) throw invalido('O CPF deve ter 11 dígitos.');
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function cnpj(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 14) throw invalido('O CNPJ deve ter 14 dígitos.');
    return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

// CadÚnico (NIS): 11 dígitos, no formato 425.84295.12-4
function cadUnico(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 11) throw invalido('O CadÚnico deve ter 11 dígitos.');
    return d.replace(/(\d{3})(\d{5})(\d{2})(\d{1})/, '$1.$2.$3-$4');
}

function cep(valor) {
    const d = somenteDigitos(valor);
    if (!d) return null;
    if (d.length !== 8) throw invalido('O CEP deve ter 8 dígitos.');
    return d.replace(/(\d{5})(\d{3})/, '$1-$2');
}

function data(valor, campo) {
    const t = String(valor ?? '').trim();
    if (!t) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || isNaN(Date.parse(t))) throw invalido(`${campo} inválida.`);
    return t;
}

// Valor de uma lista fechada (ex.: espécie). Vazio vira null quando o campo é opcional.
function opcao(valor, campo, opcoes, obrigatorio = false) {
    const t = String(valor ?? '').trim();
    if (!t) {
        if (obrigatorio) throw invalido(`Informe ${campo}.`);
        return null;
    }
    if (!opcoes.includes(t)) throw invalido(`Valor inválido para ${campo.replace(/^(o|a) /, '')}. Use: ${opcoes.join(', ')}.`);
    return t;
}

const simNao = valor => (valor === true || valor === 1 || valor === '1' || valor === 'true' ? true : valor === false || valor === 0 || valor === '0' || valor === 'false' ? false : null);

function idDaUrl(req) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw invalido('Id inválido.');
    return id;
}

// Dados de um animal, nos valores que o banco usa (os mesmos do cadastro de pet do site)
function dadosAnimal(a) {
    return {
        nome: texto(a.nome, 'o nome do animal', 50, true),
        especie: opcao(a.especie, 'a espécie', ['Canino', 'Felino'], true),
        porte: opcao(a.porte, 'o porte', ['Pequeno', 'Médio', 'Grande']),
        idade: opcao(a.idade, 'a idade', ['Filhote', 'Adulto', 'Sênior']),
        sexo: opcao(a.sexo, 'o sexo', ['M', 'F']),
        castrado: simNao(a.castrado),
        vacinado: simNao(a.vacinado),
        microchip: texto(a.microchip, 'o microchip', 19),
        sinPatinhas: texto(a.sinPatinhas, 'o SinPatinhas', 15),
    };
}

// ---------------------------------------------------------------------------
// Transação: grava tudo ou nada (ex.: Usuario + Fisico + animais)
// ---------------------------------------------------------------------------

async function emTransacao(acao) {
    const cn = await conectar();
    const transacao = new sql.Transaction(cn);
    await transacao.begin();
    try {
        const resultado = await acao(() => new sql.Request(transacao));
        await transacao.commit();
        return resultado;
    } catch (error) {
        await transacao.rollback().catch(() => {});
        throw error;
    }
}

// A tabela Foto (do cadastro de pet do site) pode ainda não existir em quem rodou um script antigo
const SE_TEM_FOTO = "IF OBJECT_ID('Foto') IS NOT NULL";

async function inserirAnimal(request, idCpf, a) {
    const r = await request()
        .input('nome', sql.VarChar(50), a.nome)
        .input('idade', sql.VarChar(7), a.idade)
        .input('porte', sql.VarChar(10), a.porte)
        .input('especie', sql.VarChar(10), a.especie)
        .input('sexo', sql.Char(1), a.sexo)
        .input('castrado', sql.Bit, a.castrado)
        .input('vacinado', sql.Bit, a.vacinado)
        .input('microchip', sql.VarChar(19), a.microchip)
        .input('sinPatinhas', sql.VarChar(15), a.sinPatinhas)
        .input('cpf', sql.VarChar(14), idCpf)
        .query(`
            INSERT INTO Animal (Nome, Idade, Porte, Especie, Sexo, Castrado, Vacinado, Microchip, SinPatinhas, CPF)
            OUTPUT INSERTED.Id_animal
            VALUES (@nome, @idade, @porte, @especie, @sexo, @castrado, @vacinado, @microchip, @sinPatinhas, @cpf)
        `);
    return numero(r.recordset[0].Id_animal);
}

// Quantos agendamentos a pessoa tem (com agendamento, não pode excluir)
async function contarAgendamentos(request, idUsuario) {
    const r = await request()
        .input('id', sql.Int, idUsuario)
        .query('SELECT COUNT(*) AS Qtd FROM Agendamento WHERE Id_usuario = @id');
    return numero(r.recordset[0].Qtd);
}

// ---------------------------------------------------------------------------
// Consultas de leitura (usadas no GET e para devolver o registro depois de gravar)
// ---------------------------------------------------------------------------

const animalDoBanco = a => ({
    Id_animal: numero(a.Id_animal), Nome: a.Nome, Especie: a.Especie, Porte: a.Porte, Idade: a.Idade,
    Sexo: a.Sexo, Castrado: a.Castrado, Vacinado: a.Vacinado, Microchip: a.Microchip, SinPatinhas: a.SinPatinhas,
});

async function buscarDonatarios(cn, idUsuario = null) {
    const pessoas = await cn.request()
        .input('id', sql.Int, idUsuario)
        .query(`
            SELECT u.Id_usuario, u.Nome, u.Email, u.Telefone, u.CEP, f.CPF, f.Cad_unico, f.Data_nasc
            FROM Usuario u
            INNER JOIN Fisico f ON f.Id_usuario = u.Id_usuario
            WHERE f.Cad_unico IS NOT NULL AND f.Cad_unico <> ''
              AND (@id IS NULL OR u.Id_usuario = @id)
            ORDER BY u.Nome
        `);

    const animais = await cn.request().query(`
        SELECT Id_animal, Nome, Especie, Porte, Idade, Sexo, Castrado, Vacinado, Microchip, SinPatinhas, CPF
        FROM Animal
        ORDER BY Nome
    `);

    return pessoas.recordset.map(p => ({
        Id_usuario: numero(p.Id_usuario),
        Nome: p.Nome,
        Email: p.Email,
        Telefone: p.Telefone,
        CEP: p.CEP,
        CPF: p.CPF,
        Cad_unico: p.Cad_unico,
        Data_nasc: p.Data_nasc,
        Animais: animais.recordset.filter(a => a.CPF === p.CPF).map(animalDoBanco),
    }));
}

async function buscarDoadores(cn, idUsuario = null) {
    // Doador = pessoa jurídica, pessoa física sem CadÚnico,
    // ou qualquer pessoa que já tenha agendamento de doação
    const pessoas = await cn.request()
        .input('id', sql.Int, idUsuario)
        .query(`
            SELECT u.Id_usuario, u.Nome, u.Email, u.Telefone, u.CEP, f.CPF, j.CNPJ
            FROM Usuario u
            LEFT JOIN Fisico f ON f.Id_usuario = u.Id_usuario
            LEFT JOIN Juridico j ON j.Id_usuario = u.Id_usuario
            WHERE (j.CNPJ IS NOT NULL
                   OR (f.CPF IS NOT NULL AND (f.Cad_unico IS NULL OR f.Cad_unico = ''))
                   OR u.Id_usuario IN (SELECT Id_usuario FROM Agendamento WHERE Tipo = 'Doacao'))
              AND (@id IS NULL OR u.Id_usuario = @id)
            ORDER BY u.Nome
        `);

    // Histórico: itens das movimentações do tipo Doacao
    const doacoes = await cn.request().query(`
        SELECT a.Id_usuario, a.Id_agendamento, a.Data_agendada,
               p.Nome AS Produto, p.Peso, p.Categoria,
               lp.Lote, lm.Id_lote_produto, lm.Quantidade
        FROM Agendamento a
        INNER JOIN Movimentacao m ON m.Id_agendamento = a.Id_agendamento AND m.Tipo = 'Doacao'
        INNER JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao
        INNER JOIN Lote_produto lp ON lp.Id_lote_produto = lm.Id_lote_produto
        INNER JOIN Produto p ON p.Id_produto = lp.Id_produto
        ORDER BY a.Data_agendada DESC
    `);

    return pessoas.recordset.map(p => ({
        Id_usuario: numero(p.Id_usuario),
        Nome: p.Nome,
        Email: p.Email,
        Telefone: p.Telefone,
        CEP: p.CEP,
        CPF: p.CPF,
        CNPJ: p.CNPJ,
        Doacoes: doacoes.recordset
            .filter(d => numero(d.Id_usuario) === numero(p.Id_usuario))
            .map(d => ({
                Id_agendamento: numero(d.Id_agendamento),
                Id_lote_produto: numero(d.Id_lote_produto),
                Data_agendada: d.Data_agendada,
                Produto: d.Produto,
                Peso: d.Peso,
                Categoria: d.Categoria,
                Lote: d.Lote,
                Quantidade: numero(d.Quantidade),
            })),
    }));
}

// Dados da pessoa (Usuario) que valem para donatário e doador
function dadosPessoa(body) {
    return {
        nome: texto(body.nome, 'o nome', 100, true),
        email: texto(body.email, 'o e-mail', 50),
        telefone: texto(body.telefone, 'o telefone', 15),
        cep: cep(body.cep),
    };
}

async function inserirUsuario(request, p) {
    const r = await request()
        .input('nome', sql.VarChar(100), p.nome)
        .input('email', sql.VarChar(50), p.email)
        .input('telefone', sql.VarChar(15), p.telefone)
        .input('cep', sql.VarChar(9), p.cep)
        .query(`
            INSERT INTO Usuario (Nome, Email, Telefone, CEP)
            OUTPUT INSERTED.Id_usuario
            VALUES (@nome, @email, @telefone, @cep)
        `);
    return numero(r.recordset[0].Id_usuario);
}

async function atualizarUsuario(request, id, p) {
    const r = await request()
        .input('id', sql.Int, id)
        .input('nome', sql.VarChar(100), p.nome)
        .input('email', sql.VarChar(50), p.email)
        .input('telefone', sql.VarChar(15), p.telefone)
        .input('cep', sql.VarChar(9), p.cep)
        .query(`
            UPDATE Usuario SET Nome = @nome, Email = @email, Telefone = @telefone, CEP = @cep
            WHERE Id_usuario = @id
        `);
    return r.rowsAffected[0];
}

async function cpfExiste(request, valor) {
    const r = await request().input('cpf', sql.VarChar(14), valor).query('SELECT 1 AS Existe FROM Fisico WHERE CPF = @cpf');
    return r.recordset.length > 0;
}

async function cnpjExiste(request, valor) {
    const r = await request().input('cnpj', sql.VarChar(18), valor).query('SELECT 1 AS Existe FROM Juridico WHERE CNPJ = @cnpj');
    return r.recordset.length > 0;
}

// ===========================================================================
// DONATÁRIOS
// Donatário = pessoa física com CadÚnico preenchido. Os animais ficam ligados pelo CPF.
// ===========================================================================

router.get('/donatarios', async (req, resp) => {
    try {
        const cn = await conectar();
        resp.json(await buscarDonatarios(cn));
    } catch (error) {
        responderErro(resp, 'carregar os donatários', error);
    }
});

router.post('/donatarios', async (req, resp) => {
    try {
        const pessoa = dadosPessoa(req.body);
        const doc = cpf(req.body.cpf);
        const nis = cadUnico(req.body.cadUnico);
        const nascimento = data(req.body.dataNascimento, 'Data de nascimento');
        const animais = (Array.isArray(req.body.animais) ? req.body.animais : []).map(dadosAnimal);

        const id = await emTransacao(async request => {
            if (await cpfExiste(request, doc)) throw conflito(`Já existe uma pessoa com o CPF ${doc}.`);
            const idUsuario = await inserirUsuario(request, pessoa);
            await request()
                .input('cpf', sql.VarChar(14), doc)
                .input('nasc', sql.Date, nascimento)
                .input('nis', sql.VarChar(20), nis)
                .input('id', sql.Int, idUsuario)
                .query('INSERT INTO Fisico (CPF, Data_nasc, Cad_unico, Id_usuario) VALUES (@cpf, @nasc, @nis, @id)');
            for (const a of animais) await inserirAnimal(request, doc, a);
            return idUsuario;
        });

        const [criado] = await buscarDonatarios(await conectar(), id);
        resp.status(201).json(criado);
    } catch (error) {
        responderErro(resp, 'cadastrar o donatário', error);
    }
});

router.put('/donatarios/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const pessoa = dadosPessoa(req.body);
        const nis = cadUnico(req.body.cadUnico);
        const nascimento = data(req.body.dataNascimento, 'Data de nascimento');

        await emTransacao(async request => {
            if (!(await atualizarUsuario(request, id, pessoa))) throw naoEncontrado('Donatário não encontrado.');
            // O CPF não muda: os animais estão ligados a ele
            await request()
                .input('id', sql.Int, id)
                .input('nasc', sql.Date, nascimento)
                .input('nis', sql.VarChar(20), nis)
                .query('UPDATE Fisico SET Data_nasc = @nasc, Cad_unico = @nis WHERE Id_usuario = @id');
        });

        const [atualizado] = await buscarDonatarios(await conectar(), id);
        resp.json(atualizado);
    } catch (error) {
        responderErro(resp, 'alterar o donatário', error);
    }
});

router.delete('/donatarios/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const resumo = await emTransacao(async request => {
            const f = await request().input('id', sql.Int, id).query('SELECT CPF FROM Fisico WHERE Id_usuario = @id');
            if (f.recordset.length === 0) throw naoEncontrado('Donatário não encontrado.');
            const doc = f.recordset[0].CPF;

            const qtd = await contarAgendamentos(request, id);
            if (qtd > 0) throw conflito(`Não é possível excluir: o donatário tem ${qtd} agendamento(s) no histórico.`);

            // Ordem das chaves estrangeiras: Foto -> Animal -> Fisico -> Usuario
            await request().input('cpf', sql.VarChar(14), doc)
                .query(`${SE_TEM_FOTO} DELETE FROM Foto WHERE Id_animal IN (SELECT Id_animal FROM Animal WHERE CPF = @cpf)`);
            const animais = await request().input('cpf', sql.VarChar(14), doc).query('DELETE FROM Animal WHERE CPF = @cpf');
            await request().input('id', sql.Int, id).query('DELETE FROM Fisico WHERE Id_usuario = @id');
            await request().input('id', sql.Int, id).query('DELETE FROM Usuario WHERE Id_usuario = @id');
            return { animaisExcluidos: animais.rowsAffected?.[0] ?? 0 };
        });
        resp.json({ excluido: true, ...resumo });
    } catch (error) {
        responderErro(resp, 'excluir o donatário', error);
    }
});

// ---- Animais do donatário ----

router.post('/donatarios/:id/animais', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const animal = dadosAnimal(req.body);
        const idAnimal = await emTransacao(async request => {
            const f = await request().input('id', sql.Int, id).query('SELECT CPF FROM Fisico WHERE Id_usuario = @id');
            if (f.recordset.length === 0) throw naoEncontrado('Donatário não encontrado.');
            return inserirAnimal(request, f.recordset[0].CPF, animal);
        });
        resp.status(201).json({ Id_animal: idAnimal });
    } catch (error) {
        responderErro(resp, 'cadastrar o animal', error);
    }
});

router.put('/animais/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const a = dadosAnimal(req.body);
        const cn = await conectar();
        const r = await cn.request()
            .input('id', sql.Int, id)
            .input('nome', sql.VarChar(50), a.nome)
            .input('idade', sql.VarChar(7), a.idade)
            .input('porte', sql.VarChar(10), a.porte)
            .input('especie', sql.VarChar(10), a.especie)
            .input('sexo', sql.Char(1), a.sexo)
            .input('castrado', sql.Bit, a.castrado)
            .input('vacinado', sql.Bit, a.vacinado)
            .input('microchip', sql.VarChar(19), a.microchip)
            .input('sinPatinhas', sql.VarChar(15), a.sinPatinhas)
            .query(`
                UPDATE Animal SET Nome = @nome, Idade = @idade, Porte = @porte, Especie = @especie, Sexo = @sexo,
                       Castrado = @castrado, Vacinado = @vacinado, Microchip = @microchip, SinPatinhas = @sinPatinhas
                WHERE Id_animal = @id
            `);
        if (!r.rowsAffected[0]) throw naoEncontrado('Animal não encontrado.');
        resp.json({ Id_animal: id });
    } catch (error) {
        responderErro(resp, 'alterar o animal', error);
    }
});

router.delete('/animais/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            await request().input('id', sql.Int, id).query(`${SE_TEM_FOTO} DELETE FROM Foto WHERE Id_animal = @id`);
            const r = await request().input('id', sql.Int, id).query('DELETE FROM Animal WHERE Id_animal = @id');
            if (!r.rowsAffected[0]) throw naoEncontrado('Animal não encontrado.');
        });
        resp.json({ excluido: true });
    } catch (error) {
        responderErro(resp, 'excluir o animal', error);
    }
});

// ===========================================================================
// DOADORES
// Pessoa física (CPF, sem CadÚnico) ou jurídica (CNPJ).
// ===========================================================================

router.get('/doadores', async (req, resp) => {
    try {
        const cn = await conectar();
        resp.json(await buscarDoadores(cn));
    } catch (error) {
        responderErro(resp, 'carregar os doadores', error);
    }
});

router.post('/doadores', async (req, resp) => {
    try {
        const pessoa = dadosPessoa(req.body);
        const tipo = opcao(req.body.tipoPessoa, 'o tipo de pessoa', ['PF', 'PJ'], true);
        const doc = tipo === 'PJ' ? cnpj(req.body.documento) : cpf(req.body.documento);

        const id = await emTransacao(async request => {
            if (tipo === 'PJ' ? await cnpjExiste(request, doc) : await cpfExiste(request, doc)) {
                throw conflito(`Já existe uma pessoa com o ${tipo === 'PJ' ? 'CNPJ' : 'CPF'} ${doc}.`);
            }
            const idUsuario = await inserirUsuario(request, pessoa);
            if (tipo === 'PJ') {
                await request().input('cnpj', sql.VarChar(18), doc).input('id', sql.Int, idUsuario)
                    .query('INSERT INTO Juridico (CNPJ, Id_usuario) VALUES (@cnpj, @id)');
            } else {
                await request().input('cpf', sql.VarChar(14), doc).input('id', sql.Int, idUsuario)
                    .query('INSERT INTO Fisico (CPF, Id_usuario) VALUES (@cpf, @id)');
            }
            return idUsuario;
        });

        const [criado] = await buscarDoadores(await conectar(), id);
        resp.status(201).json(criado);
    } catch (error) {
        responderErro(resp, 'cadastrar o doador', error);
    }
});

router.put('/doadores/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const pessoa = dadosPessoa(req.body);
        // O CPF/CNPJ não muda: só os dados de contato
        await emTransacao(async request => {
            if (!(await atualizarUsuario(request, id, pessoa))) throw naoEncontrado('Doador não encontrado.');
        });
        const [atualizado] = await buscarDoadores(await conectar(), id);
        resp.json(atualizado);
    } catch (error) {
        responderErro(resp, 'alterar o doador', error);
    }
});

router.delete('/doadores/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const u = await request().input('id', sql.Int, id).query('SELECT 1 AS Existe FROM Usuario WHERE Id_usuario = @id');
            if (u.recordset.length === 0) throw naoEncontrado('Doador não encontrado.');

            const qtd = await contarAgendamentos(request, id);
            if (qtd > 0) throw conflito(`Não é possível excluir: o doador tem ${qtd} agendamento(s) no histórico.`);

            // Pessoa física com animais é donatário: não se exclui por aqui
            const animais = await request().input('id', sql.Int, id).query(`
                SELECT COUNT(*) AS Qtd FROM Animal a INNER JOIN Fisico f ON f.CPF = a.CPF WHERE f.Id_usuario = @id
            `);
            if (numero(animais.recordset[0].Qtd) > 0) throw conflito('Não é possível excluir: esta pessoa tem animais cadastrados.');

            await request().input('id', sql.Int, id).query('DELETE FROM Juridico WHERE Id_usuario = @id');
            await request().input('id', sql.Int, id).query('DELETE FROM Fisico WHERE Id_usuario = @id');
            await request().input('id', sql.Int, id).query('DELETE FROM Usuario WHERE Id_usuario = @id');
        });
        resp.json({ excluido: true });
    } catch (error) {
        responderErro(resp, 'excluir o doador', error);
    }
});

module.exports = router;
