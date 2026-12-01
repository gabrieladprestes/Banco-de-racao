// Rotas do Admin para produtos, estoque, agendamentos, recebimento e entrega.
// Registradas no index_Sql.js com: app.use('/admin', require('./rotas/adminOperacoes.js'))
// Precisa das colunas de estrutura_banco/Alteracoes_admin.sql.
//
//   GET  /admin/dados                         produtos, lotes, agendamentos (com itens e movimentações)
//   POST /admin/produtos                      cadastra produto
//   PUT  /admin/produtos/:id                  altera produto (o código não muda)
//   PUT  /admin/produtos/:id/situacao         ativa/desativa
//   POST /admin/lotes/:id/descarte            descarta lote vencido (saldo vai a zero, fica no histórico)
//   PUT  /admin/agendamentos/:id/aprovar      aprova (retirada: com itens, reserva o estoque)
//   PUT  /admin/agendamentos/:id/recusar      recusa (com motivo)
//   PUT  /admin/agendamentos/:id/reabrir      volta para pendente
//   PUT  /admin/agendamentos/:id/cancelar     retirada aprovada que não vai ser entregue
//   POST /admin/agendamentos/:id/receber      recebe doação: entrada nos lotes
//   POST /admin/agendamentos/:id/entregar     entrega retirada: baixa nos lotes
//   POST /admin/doacoes/balcao                doação sem agendamento (já recebida)
//
// Estoque: Lote_produto.Quantidade é o saldo do lote. A reserva não é gravada:
// é a soma dos itens das retiradas aprovadas (Agendamento_item), calculada na hora.

const express = require('express');
const { sql, conectar } = require('../database.js');

const router = express.Router();

// ---------------------------------------------------------------------------
// Erros e validação
// ---------------------------------------------------------------------------

class ErroRequisicao extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}
const invalido = mensagem => new ErroRequisicao(400, mensagem);
const naoEncontrado = mensagem => new ErroRequisicao(404, mensagem);
const conflito = mensagem => new ErroRequisicao(409, mensagem);

function responderErro(resp, contexto, error) {
    if (error instanceof ErroRequisicao) {
        return resp.status(error.status).json({ erro: error.message });
    }
    console.error(`Erro em ${contexto}:`, error.message);
    resp.status(500).json({ erro: `Não foi possível ${contexto}.`, detalhe: error.message });
}

const numero = valor => (valor === null || valor === undefined ? null : Number(valor));
const somenteDigitos = valor => String(valor ?? '').replace(/\D/g, '');

function texto(valor, campo, max, obrigatorio = false) {
    const t = String(valor ?? '').trim();
    if (obrigatorio && !t) throw invalido(`Informe ${campo}.`);
    if (t.length > max) throw invalido(`Campo ${campo.replace(/^(o|a) /, '')}: no máximo ${max} caracteres.`);
    return t || null;
}

function data(valor, campo, obrigatorio = false) {
    const t = String(valor ?? '').trim();
    if (!t) {
        if (obrigatorio) throw invalido(`Informe ${campo}.`);
        return null;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || isNaN(Date.parse(t))) throw invalido(`${campo} inválida.`);
    return t;
}

function quantidadePositiva(valor, campo) {
    const n = Number(valor);
    if (!Number.isInteger(n) || n <= 0) throw invalido(`A quantidade de ${campo} deve ser um número inteiro maior que zero.`);
    return n;
}

function idDaUrl(req) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw invalido('Id inválido.');
    return id;
}

// Data de hoje no fuso do computador (AAAA-MM-DD)
const hoje = () => new Date().toLocaleDateString('sv-SE');

const responsavel = valor => texto(valor, 'o responsável', 50) ?? 'Administrador';

// ---------------------------------------------------------------------------
// Transação: grava tudo ou nada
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

// ---------------------------------------------------------------------------
// Regras comuns
// ---------------------------------------------------------------------------

const TIPOS_PRODUTO = ['Ração', 'Medicamento', 'Petisco', 'Outros'];
const UNIDADES = ['kg', 'un'];
const RETIRADA = "a.Tipo IN ('Retirada', 'Retirar')";

// Lote interno mostrado nas telas: prefixo pelo tipo do produto + id do lote (L001, M004...)
const PREFIXO_LOTE = { 'Ração': 'L', 'Medicamento': 'M', 'Petisco': 'P' };
const loteInterno = (tipo, idLote) => `${PREFIXO_LOTE[tipo] ?? 'O'}${String(idLote).padStart(3, '0')}`;
const idDoLoteInterno = codigo => Number(somenteDigitos(codigo)) || 0;

// Código do agendamento mostrado nas telas: AG-2026-007
const codigoAgendamento = (id, dataRef) => `AG-${String(dataRef || hoje()).slice(0, 4)}-${String(id).padStart(3, '0')}`;

async function produtoPorCodigo(request, codigo) {
    const r = await request()
        .input('codigo', sql.VarChar(12), String(codigo ?? '').trim().toUpperCase())
        .query('SELECT Id_produto, Codigo, Nome, Tipo, Unidade, Ativo FROM Produto WHERE Codigo = @codigo');
    const p = r.recordset[0];
    if (!p) throw invalido(`Produto ${codigo || '(vazio)'} não está cadastrado.`);
    return p;
}

// Saldo dentro da validade e quanto está reservado por retiradas aprovadas (menos a excluída)
async function disponibilidade(request, idProduto, excluirAgendamento = 0) {
    const r = await request()
        .input('id', sql.Int, idProduto)
        .input('hoje', sql.Date, hoje())
        .input('excluir', sql.Int, excluirAgendamento)
        .query(`
            SELECT
                (SELECT ISNULL(SUM(Quantidade), 0) FROM Lote_produto
                 WHERE Id_produto = @id AND (Validade IS NULL OR Validade >= @hoje)) AS Valido,
                (SELECT ISNULL(SUM(i.Quantidade), 0) FROM Agendamento_item i
                 JOIN Agendamento a ON a.Id_agendamento = i.Id_agendamento
                 WHERE i.Id_produto = @id AND a.Status = 'aprovado' AND ${RETIRADA}
                   AND a.Id_agendamento <> @excluir) AS Reservado
        `);
    const { Valido, Reservado } = r.recordset[0];
    return Math.max(numero(Valido) - numero(Reservado), 0);
}

async function buscarAgendamento(request, id) {
    const r = await request()
        .input('id', sql.Int, id)
        .query(`SELECT Id_agendamento, Tipo, Status, CONVERT(VARCHAR(10), Data_agendada, 23) AS Data_agendada
                FROM Agendamento WHERE Id_agendamento = @id`);
    const a = r.recordset[0];
    if (!a) throw naoEncontrado('Agendamento não encontrado. Atualize a página.');
    a.retirada = a.Tipo === 'Retirada' || a.Tipo === 'Retirar';
    return a;
}

function exigirStatus(a, permitidos, mensagem) {
    if (!permitidos.includes(a.Status)) throw conflito(mensagem ?? 'Este agendamento foi alterado. Atualize a página.');
}

async function mudarStatus(request, id, status, observacao) {
    await request()
        .input('id', sql.Int, id)
        .input('status', sql.VarChar(10), status)
        .input('obs', sql.VarChar(200), observacao)
        .query('UPDATE Agendamento SET Status = @status, Observacao = @obs WHERE Id_agendamento = @id');
}

async function novaMovimentacao(request, tipo, idAgendamento, quem) {
    const r = await request()
        .input('tipo', sql.VarChar(10), tipo)
        .input('id', sql.Int, idAgendamento)
        .input('resp', sql.VarChar(50), quem)
        .query(`INSERT INTO Movimentacao (Tipo, Id_agendamento, Responsavel)
                OUTPUT INSERTED.Id_movimentacao VALUES (@tipo, @id, @resp)`);
    return numero(r.recordset[0].Id_movimentacao);
}

async function registrarLoteMovimentado(request, idMov, idLote, quantidade) {
    await request()
        .input('mov', sql.Int, idMov)
        .input('lote', sql.Int, idLote)
        .input('qtd', sql.Int, quantidade)
        .query('INSERT INTO Lote_movimentacao (Id_movimentacao, Id_lote_produto, Quantidade) VALUES (@mov, @lote, @qtd)');
}

// Itens recebidos (doação): confere tudo antes de gravar
async function conferirItensRecebidos(request, itens) {
    if (!Array.isArray(itens) || itens.length === 0) throw invalido('Inclua ao menos um item no recebimento.');
    const conferidos = [];
    for (const item of itens) {
        if (!item.codigoProduto) throw invalido('Escolha o produto de todos os itens.');
        const produto = await produtoPorCodigo(request, item.codigoProduto);
        conferidos.push({
            produto,
            loteFabricante: texto(item.loteFabricante, 'o lote do fabricante', 20)?.toUpperCase() ?? null,
            validade: data(item.validade, `A validade de ${produto.Nome}`, true),
            quantidade: quantidadePositiva(item.quantidade, produto.Nome),
        });
    }
    return conferidos;
}

// Entrada nos lotes: mesmo lote do fabricante + mesma validade soma no lote existente;
// sem lote do fabricante (ou lote diferente) cria um lote novo
async function darEntrada(request, idMov, conferidos) {
    const usados = [];
    for (const item of conferidos) {
        let idLote = null;
        let novo = true;
        if (item.loteFabricante) {
            const r = await request()
                .input('prod', sql.Int, item.produto.Id_produto)
                .input('lote', sql.VarChar(20), item.loteFabricante)
                .input('val', sql.Date, item.validade)
                .query(`SELECT TOP 1 Id_lote_produto FROM Lote_produto
                        WHERE Id_produto = @prod AND UPPER(Lote) = @lote AND Validade = @val AND Descartado_em IS NULL`);
            idLote = numero(r.recordset[0]?.Id_lote_produto);
        }
        if (idLote) {
            novo = false;
            await request()
                .input('id', sql.Int, idLote)
                .input('qtd', sql.Int, item.quantidade)
                .query('UPDATE Lote_produto SET Quantidade = ISNULL(Quantidade, 0) + @qtd WHERE Id_lote_produto = @id');
        } else {
            const r = await request()
                .input('prod', sql.Int, item.produto.Id_produto)
                .input('lote', sql.VarChar(20), item.loteFabricante)
                .input('val', sql.Date, item.validade)
                .input('qtd', sql.Int, item.quantidade)
                .query(`INSERT INTO Lote_produto (Lote, Quantidade, Validade, Id_produto)
                        OUTPUT INSERTED.Id_lote_produto VALUES (@lote, @qtd, @val, @prod)`);
            idLote = numero(r.recordset[0].Id_lote_produto);
        }
        await registrarLoteMovimentado(request, idMov, idLote, item.quantidade);
        usados.push({ nome: item.produto.Nome, lote: loteInterno(item.produto.Tipo, idLote), novo });
    }
    return usados;
}

// ---------------------------------------------------------------------------
// Leitura: tudo o que as telas do Admin usam (exceto donatários e doadores, em admin.js)
// ---------------------------------------------------------------------------

router.get('/dados', async (req, resp) => {
    try {
        const cn = await conectar();
        const [produtos, lotes, agendamentos, itens, movimentos] = await Promise.all([
            cn.request().query(`SELECT Id_produto, Codigo, Nome, Tipo, Unidade, Descricao, Ativo, Peso, Categoria FROM Produto`),
            cn.request().query(`
                SELECT Id_lote_produto, Id_produto, Lote, Quantidade,
                       CONVERT(VARCHAR(10), Validade, 23) AS Validade,
                       CONVERT(VARCHAR(10), Descartado_em, 23) AS Descartado_em
                FROM Lote_produto`),
            cn.request().query(`
                SELECT a.Id_agendamento, a.Tipo, a.Status, a.Id_usuario, a.Observacao, a.Sem_agendamento,
                       CONVERT(VARCHAR(10), a.Data_agendada, 23) AS Data_agendada,
                       CONVERT(VARCHAR(10), a.Data_solicitacao, 23) AS Data_solicitacao,
                       a.Doador_nome, a.Doador_documento, a.Doador_telefone,
                       u.Nome, u.Telefone,
                       (SELECT TOP 1 f.CPF FROM Fisico f WHERE f.Id_usuario = a.Id_usuario) AS CPF,
                       (SELECT TOP 1 j.CNPJ FROM Juridico j WHERE j.Id_usuario = a.Id_usuario) AS CNPJ
                FROM Agendamento a
                LEFT JOIN Usuario u ON u.Id_usuario = a.Id_usuario`),
            cn.request().query(`SELECT Id_agendamento, Id_produto, Quantidade FROM Agendamento_item`),
            cn.request().query(`
                SELECT m.Id_movimentacao, m.Tipo, m.Id_agendamento, m.Responsavel,
                       CONVERT(VARCHAR(10), m.Data, 23) AS Data,
                       lm.Id_lote_produto, lm.Quantidade
                FROM Movimentacao m
                JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao`),
        ]);

        const itensPor = new Map();
        itens.recordset.forEach(i => {
            const id = numero(i.Id_agendamento);
            if (!itensPor.has(id)) itensPor.set(id, []);
            itensPor.get(id).push({ Id_produto: numero(i.Id_produto), Quantidade: numero(i.Quantidade) });
        });

        // Movimentações agrupadas (uma por recebimento/entrega/descarte, com os lotes)
        const movPor = new Map();
        movimentos.recordset.forEach(m => {
            const id = numero(m.Id_movimentacao);
            if (!movPor.has(id)) {
                movPor.set(id, {
                    Id_movimentacao: id, Tipo: m.Tipo, Id_agendamento: numero(m.Id_agendamento),
                    Data: m.Data, Responsavel: m.Responsavel, Lotes: [],
                });
            }
            movPor.get(id).Lotes.push({ Id_lote_produto: numero(m.Id_lote_produto), Quantidade: numero(m.Quantidade) });
        });
        const movs = [...movPor.values()];

        resp.json({
            hoje: hoje(),
            produtos: produtos.recordset.map(p => ({ ...p, Id_produto: numero(p.Id_produto), Ativo: p.Ativo !== false && p.Ativo !== 0 })),
            lotes: lotes.recordset.map(l => ({ ...l, Id_lote_produto: numero(l.Id_lote_produto), Id_produto: numero(l.Id_produto), Quantidade: numero(l.Quantidade) ?? 0 })),
            agendamentos: agendamentos.recordset.map(a => {
                const id = numero(a.Id_agendamento);
                return {
                    ...a,
                    Id_agendamento: id,
                    Id_usuario: numero(a.Id_usuario),
                    Sem_agendamento: !!a.Sem_agendamento,
                    Codigo: codigoAgendamento(id, a.Data_solicitacao || a.Data_agendada),
                    Itens: itensPor.get(id) ?? [],
                    Movimentacoes: movs.filter(m => m.Id_agendamento === id),
                };
            }),
            descartes: movs.filter(m => m.Tipo === 'Descarte'),
        });
    } catch (error) {
        responderErro(resp, 'carregar os dados do Admin', error);
    }
});

// ---------------------------------------------------------------------------
// Produtos
// ---------------------------------------------------------------------------

function dadosProduto(body) {
    const nome = texto(body.nome, 'o nome', 50, true);
    const tipo = String(body.tipo ?? '').trim();
    if (!TIPOS_PRODUTO.includes(tipo)) throw invalido(`Escolha o tipo: ${TIPOS_PRODUTO.join(', ')}.`);
    const unidade = String(body.unidade ?? '').trim();
    if (!UNIDADES.includes(unidade)) throw invalido('A unidade deve ser kg ou un.');
    return { nome, tipo, unidade, descricao: texto(body.descricao, 'a descrição', 200) };
}

async function nomeRepetido(request, nome, tipo, idAtual = 0) {
    const r = await request()
        .input('nome', sql.VarChar(50), nome)
        .input('tipo', sql.VarChar(20), tipo)
        .input('id', sql.Int, idAtual)
        .query(`SELECT 1 AS x FROM Produto WHERE LOWER(LTRIM(RTRIM(Nome))) = LOWER(@nome) AND Tipo = @tipo AND Id_produto <> @id`);
    if (r.recordset.length) throw conflito(`Já existe "${nome}" no tipo ${tipo}.`);
}

router.post('/produtos', async (req, resp) => {
    try {
        const codigo = String(req.body.codigo ?? '').trim().toUpperCase();
        if (!codigo) throw invalido('Preencha o código.');
        if (!/^[A-Z0-9-]{2,12}$/.test(codigo)) throw invalido('O código deve ter de 2 a 12 letras ou números (ex.: R001).');
        const p = dadosProduto(req.body);

        const id = await emTransacao(async request => {
            const existe = await request().input('codigo', sql.VarChar(12), codigo).query('SELECT 1 AS x FROM Produto WHERE Codigo = @codigo');
            if (existe.recordset.length) throw conflito(`Já existe um produto com o código ${codigo}.`);
            await nomeRepetido(request, p.nome, p.tipo);
            const r = await request()
                .input('codigo', sql.VarChar(12), codigo)
                .input('nome', sql.VarChar(50), p.nome)
                .input('tipo', sql.VarChar(20), p.tipo)
                .input('unidade', sql.VarChar(2), p.unidade)
                .input('descricao', sql.VarChar(200), p.descricao)
                .input('categoria', sql.VarChar(25), p.tipo)
                .query(`INSERT INTO Produto (Codigo, Nome, Tipo, Unidade, Descricao, Categoria, Ativo)
                        OUTPUT INSERTED.Id_produto VALUES (@codigo, @nome, @tipo, @unidade, @descricao, @categoria, 1)`);
            return numero(r.recordset[0].Id_produto);
        });
        resp.status(201).json({ Id_produto: id, Codigo: codigo, ...p, Ativo: true });
    } catch (error) {
        responderErro(resp, 'cadastrar o produto', error);
    }
});

router.put('/produtos/:id', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const p = dadosProduto(req.body);
        await emTransacao(async request => {
            const r = await request().input('id', sql.Int, id).query(`
                SELECT p.Nome, p.Unidade, (SELECT ISNULL(SUM(Quantidade), 0) FROM Lote_produto WHERE Id_produto = p.Id_produto) AS Saldo
                FROM Produto p WHERE p.Id_produto = @id`);
            const atual = r.recordset[0];
            if (!atual) throw naoEncontrado('Produto não encontrado. Atualize a página.');
            if (atual.Unidade && atual.Unidade !== p.unidade && numero(atual.Saldo) > 0) {
                throw conflito(`${atual.Nome} tem saldo em estoque: a unidade não pode mudar.`);
            }
            await nomeRepetido(request, p.nome, p.tipo, id);
            await request()
                .input('id', sql.Int, id)
                .input('nome', sql.VarChar(50), p.nome)
                .input('tipo', sql.VarChar(20), p.tipo)
                .input('unidade', sql.VarChar(2), p.unidade)
                .input('descricao', sql.VarChar(200), p.descricao)
                .query('UPDATE Produto SET Nome = @nome, Tipo = @tipo, Unidade = @unidade, Descricao = @descricao WHERE Id_produto = @id');
        });
        resp.json({ Id_produto: id, ...p });
    } catch (error) {
        responderErro(resp, 'alterar o produto', error);
    }
});

router.put('/produtos/:id/situacao', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const ativo = req.body.ativo === true;
        const cn = await conectar();
        const r = await cn.request()
            .input('id', sql.Int, id)
            .input('ativo', sql.Bit, ativo)
            .query('UPDATE Produto SET Ativo = @ativo WHERE Id_produto = @id');
        if (!r.rowsAffected?.[0]) throw naoEncontrado('Produto não encontrado. Atualize a página.');
        resp.json({ Id_produto: id, Ativo: ativo });
    } catch (error) {
        responderErro(resp, 'alterar a situação do produto', error);
    }
});

// ---------------------------------------------------------------------------
// Estoque: descarte de lote vencido
// ---------------------------------------------------------------------------

router.post('/lotes/:id/descarte', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const quantidade = await emTransacao(async request => {
            const r = await request().input('id', sql.Int, id).query(`
                SELECT Quantidade, CONVERT(VARCHAR(10), Validade, 23) AS Validade FROM Lote_produto WHERE Id_lote_produto = @id`);
            const lote = r.recordset[0];
            if (!lote) throw naoEncontrado('Lote não encontrado. Atualize a página.');
            if (!lote.Validade || lote.Validade >= hoje()) throw conflito('Este lote ainda está dentro da validade.');
            const qtd = numero(lote.Quantidade) ?? 0;
            if (qtd <= 0) throw conflito('Este lote já está sem saldo.');

            const idMov = await novaMovimentacao(request, 'Descarte', null, responsavel(req.body.responsavel));
            await registrarLoteMovimentado(request, idMov, id, qtd);
            await request()
                .input('id', sql.Int, id)
                .input('hoje', sql.Date, hoje())
                .query('UPDATE Lote_produto SET Quantidade = 0, Descartado_em = @hoje WHERE Id_lote_produto = @id');
            return qtd;
        });
        resp.json({ quantidade });
    } catch (error) {
        responderErro(resp, 'descartar o lote', error);
    }
});

// ---------------------------------------------------------------------------
// Agendamentos: aprovar, recusar, reabrir, cancelar
// ---------------------------------------------------------------------------

router.put('/agendamentos/:id/aprovar', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, ['pendente']);
            const quando = data(req.body.data, a.retirada ? 'A data de retirada' : 'A data de entrega', true);
            if (quando < hoje()) throw invalido(`A data de ${a.retirada ? 'retirada' : 'entrega'} não pode estar no passado.`);
            const observacao = texto(req.body.observacao, 'a observação', 200);

            if (a.retirada) {
                const itens = Array.isArray(req.body.itens) ? req.body.itens : [];
                if (itens.some(i => !(Number(i.quantidade) >= 0))) throw invalido('As quantidades não podem ser negativas.');
                const aprovados = itens.filter(i => Number(i.quantidade) > 0);
                if (aprovados.length === 0) throw invalido('Nenhuma quantidade para aprovar. Para não atender o pedido, use Recusar.');

                const conferidos = [];
                for (const i of aprovados) {
                    const produto = await produtoPorCodigo(request, i.codigoProduto);
                    const quantidade = quantidadePositiva(i.quantidade, produto.Nome);
                    const disponivel = await disponibilidade(request, produto.Id_produto, id);
                    if (quantidade > disponivel) throw conflito(`${produto.Nome}: estoque disponível insuficiente (disponível ${disponivel}).`);
                    conferidos.push({ produto, quantidade });
                }
                await request().input('id', sql.Int, id).query('DELETE FROM Agendamento_item WHERE Id_agendamento = @id');
                for (const c of conferidos) {
                    await request()
                        .input('id', sql.Int, id)
                        .input('prod', sql.Int, c.produto.Id_produto)
                        .input('qtd', sql.Int, c.quantidade)
                        .query('INSERT INTO Agendamento_item (Id_agendamento, Id_produto, Quantidade) VALUES (@id, @prod, @qtd)');
                }
            }

            await request()
                .input('id', sql.Int, id)
                .input('data', sql.Date, quando)
                .input('obs', sql.VarChar(200), observacao)
                .query("UPDATE Agendamento SET Status = 'aprovado', Data_agendada = @data, Observacao = @obs WHERE Id_agendamento = @id");
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, 'aprovar o agendamento', error);
    }
});

// Recusa exige motivo. Pendente (Gerenciar Agendas) ou doação aprovada recusada no recebimento.
router.put('/agendamentos/:id/recusar', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const motivo = texto(req.body.motivo, 'o motivo da recusa', 200, true);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, a.retirada ? ['pendente'] : ['pendente', 'aprovado']);
            await mudarStatus(request, id, 'recusado', motivo);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, 'recusar o agendamento', error);
    }
});

// Volta para pendente (aprovado ou recusado). Retirada aprovada devolve a reserva sozinha,
// porque a reserva é calculada só das retiradas com situação "aprovado".
router.put('/agendamentos/:id/reabrir', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, ['aprovado', 'recusado']);
            await mudarStatus(request, id, 'pendente', null);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, 'reabrir o agendamento', error);
    }
});

router.put('/agendamentos/:id/cancelar', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const motivo = texto(req.body.motivo, 'o motivo do cancelamento', 200, true);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (!a.retirada) throw invalido('Só retiradas podem ser canceladas.');
            exigirStatus(a, ['aprovado'], 'Esta retirada não está mais aguardando entrega.');
            await mudarStatus(request, id, 'cancelado', motivo);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, 'cancelar a retirada', error);
    }
});

// ---------------------------------------------------------------------------
// Recebimento de doação
// ---------------------------------------------------------------------------

router.post('/agendamentos/:id/receber', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        const lotes = await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (a.retirada) throw invalido('Este agendamento é de retirada.');
            exigirStatus(a, ['aprovado'], 'Esta doação não está mais aguardando recebimento.');
            const conferidos = await conferirItensRecebidos(request, req.body.itens);

            const idMov = await novaMovimentacao(request, 'Doacao', id, responsavel(req.body.responsavel));
            const usados = await darEntrada(request, idMov, conferidos);
            await mudarStatus(request, id, 'recebido', texto(req.body.observacao, 'a observação', 200));
            return usados;
        });
        resp.json({ lotes });
    } catch (error) {
        responderErro(resp, 'registrar o recebimento', error);
    }
});

// Doação sem agendamento (no balcão): cria o agendamento já recebido
router.post('/doacoes/balcao', async (req, resp) => {
    try {
        const resultado = await emTransacao(async request => {
            let idUsuario = null;
            let naoCadastrado = { nome: null, documento: null, telefone: null };
            if (req.body.doadorId) {
                idUsuario = Number(req.body.doadorId);
                const r = await request().input('id', sql.Int, idUsuario).query('SELECT 1 AS x FROM Usuario WHERE Id_usuario = @id');
                if (!r.recordset.length) throw naoEncontrado('Doador não encontrado. Atualize a página.');
            } else {
                const d = req.body.naoCadastrado ?? {};
                const doc = somenteDigitos(d.documento);
                if (doc.length !== 11 && doc.length !== 14) throw invalido('Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.');
                naoCadastrado = {
                    nome: texto(d.nome, 'o nome de quem está doando', 100, true),
                    documento: doc.length === 11
                        ? doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
                        : doc.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5'),
                    telefone: texto(d.telefone, 'o telefone', 15),
                };
            }
            const conferidos = await conferirItensRecebidos(request, req.body.itens);

            const r = await request()
                .input('data', sql.Date, hoje())
                .input('usuario', sql.Int, idUsuario)
                .input('obs', sql.VarChar(200), texto(req.body.observacao, 'a observação', 200))
                .input('nome', sql.VarChar(100), naoCadastrado.nome)
                .input('doc', sql.VarChar(18), naoCadastrado.documento)
                .input('tel', sql.VarChar(15), naoCadastrado.telefone)
                .query(`INSERT INTO Agendamento (Data_agendada, Data_solicitacao, Tipo, Id_usuario, Status, Observacao,
                                                 Sem_agendamento, Doador_nome, Doador_documento, Doador_telefone)
                        OUTPUT INSERTED.Id_agendamento
                        VALUES (@data, @data, 'Doacao', @usuario, 'recebido', @obs, 1, @nome, @doc, @tel)`);
            const id = numero(r.recordset[0].Id_agendamento);

            // Itens oferecidos = o que foi recebido (somando o mesmo produto)
            const porProduto = new Map();
            conferidos.forEach(c => porProduto.set(c.produto.Id_produto, (porProduto.get(c.produto.Id_produto) ?? 0) + c.quantidade));
            for (const [idProduto, qtd] of porProduto) {
                await request()
                    .input('id', sql.Int, id)
                    .input('prod', sql.Int, idProduto)
                    .input('qtd', sql.Int, qtd)
                    .query('INSERT INTO Agendamento_item (Id_agendamento, Id_produto, Quantidade) VALUES (@id, @prod, @qtd)');
            }

            const idMov = await novaMovimentacao(request, 'Doacao', id, responsavel(req.body.responsavel));
            const lotes = await darEntrada(request, idMov, conferidos);
            return { codigoAgendamento: codigoAgendamento(id, hoje()), lotes };
        });
        resp.status(201).json(resultado);
    } catch (error) {
        responderErro(resp, 'registrar a doação', error);
    }
});

// ---------------------------------------------------------------------------
// Entrega de retirada
// ---------------------------------------------------------------------------

router.post('/agendamentos/:id/entregar', async (req, resp) => {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (!a.retirada) throw invalido('Este agendamento é de doação.');
            exigirStatus(a, ['aprovado'], 'Esta retirada não está mais aguardando entrega.');

            const r = await request().input('id', sql.Int, id).query(`
                SELECT i.Id_produto, i.Quantidade, p.Codigo, p.Nome, p.Tipo
                FROM Agendamento_item i JOIN Produto p ON p.Id_produto = i.Id_produto
                WHERE i.Id_agendamento = @id`);
            const solicitados = r.recordset;

            const itens = Array.isArray(req.body.itens) ? req.body.itens : [];
            const baixas = [];
            for (const item of itens) {
                const pedido = solicitados.find(s => s.Codigo === String(item.codigoProduto ?? '').toUpperCase());
                if (!pedido) throw invalido(`O produto ${item.codigoProduto} não faz parte desta retirada.`);
                const lotes = Array.isArray(item.lotes) ? item.lotes : [];
                if (lotes.length === 0) continue;

                const vistos = new Set();
                let total = 0;
                for (const escolhido of lotes) {
                    const idLote = idDoLoteInterno(escolhido.lote);
                    const l = await request()
                        .input('id', sql.Int, idLote)
                        .input('prod', sql.Int, numero(pedido.Id_produto))
                        .query(`SELECT Quantidade, CONVERT(VARCHAR(10), Validade, 23) AS Validade
                                FROM Lote_produto WHERE Id_lote_produto = @id AND Id_produto = @prod`);
                    const lote = l.recordset[0];
                    if (!lote) throw invalido(`${pedido.Nome}: escolha um lote válido.`);
                    if (vistos.has(idLote)) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} foi escolhido mais de uma vez.`);
                    vistos.add(idLote);
                    if (lote.Validade && lote.Validade < hoje()) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} está vencido.`);
                    const qtd = quantidadePositiva(escolhido.quantidade, `${pedido.Nome} (lote ${escolhido.lote})`);
                    if (qtd > numero(lote.Quantidade)) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} só tem ${numero(lote.Quantidade)} em estoque.`);
                    total += qtd;
                    baixas.push({ idLote, qtd });
                }
                const solicitado = numero(pedido.Quantidade);
                if (total > solicitado) throw invalido(`${pedido.Nome}: não é possível entregar mais que o solicitado (${solicitado}).`);
                // Não pode usar a reserva de outras retiradas aprovadas
                const limite = await disponibilidade(request, numero(pedido.Id_produto), id);
                if (total > limite) throw invalido(`${pedido.Nome}: só ${limite} podem sair; o restante está reservado para outras retiradas.`);
            }
            if (baixas.length === 0) throw invalido('Nenhuma quantidade para entregar. Para não entregar nada, use Cancelar Entrega.');

            const idMov = await novaMovimentacao(request, 'Retirada', id, responsavel(req.body.responsavel));
            for (const b of baixas) {
                await request()
                    .input('id', sql.Int, b.idLote)
                    .input('qtd', sql.Int, b.qtd)
                    .query('UPDATE Lote_produto SET Quantidade = Quantidade - @qtd WHERE Id_lote_produto = @id');
                await registrarLoteMovimentado(request, idMov, b.idLote, b.qtd);
            }
            await mudarStatus(request, id, 'entregue', texto(req.body.observacao, 'a observação', 200));
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, 'registrar a entrega', error);
    }
});

module.exports = router;
