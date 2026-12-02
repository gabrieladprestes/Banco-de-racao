// Model de Agendamento e Agendamento_item
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

// Site: cria só o agendamento, que nasce "pendente" (valor padrão da coluna Status, do Alteracoes_admin.sql).
// O resto é feito pelo atendente no Admin (aprovar -> itens; entregar/receber -> movimentação e lotes).
async function criar(request, dataAgendada, tipo, idUsuario) {
    const resultado = await request()
        .input("dataAgendada", sql.Date, dataAgendada)
        .input("tipo", sql.VarChar(10), tipo)
        .input("idUsuario", sql.Int, idUsuario)
        .query(`
            INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario)
            OUTPUT INSERTED.Id_agendamento
            VALUES (@dataAgendada, @tipo, @idUsuario)
        `);
    return Number(resultado.recordset[0].Id_agendamento);
}

async function buscarPorId(request, id) {
    const r = await request()
        .input("id", sql.Int, id)
        .query(`SELECT Id_agendamento, Tipo, Status, CONVERT(VARCHAR(10), Data_agendada, 23) AS Data_agendada
                FROM Agendamento WHERE Id_agendamento = @id`);
    return r.recordset[0];
}

async function mudarStatus(request, id, status, observacao) {
    await request()
        .input("id", sql.Int, id)
        .input("status", sql.VarChar(10), status)
        .input("obs", sql.VarChar(200), observacao)
        .query("UPDATE Agendamento SET Status = @status, Observacao = @obs WHERE Id_agendamento = @id");
}

async function aprovar(request, id, data, observacao) {
    await request()
        .input("id", sql.Int, id)
        .input("data", sql.Date, data)
        .input("obs", sql.VarChar(200), observacao)
        .query("UPDATE Agendamento SET Status = 'aprovado', Data_agendada = @data, Observacao = @obs WHERE Id_agendamento = @id");
}

async function excluirItens(request, id) {
    await request().input("id", sql.Int, id).query("DELETE FROM Agendamento_item WHERE Id_agendamento = @id");
}

async function inserirItem(request, id, idProduto, quantidade) {
    await request()
        .input("id", sql.Int, id)
        .input("prod", sql.Int, idProduto)
        .input("qtd", sql.Int, quantidade)
        .query("INSERT INTO Agendamento_item (Id_agendamento, Id_produto, Quantidade) VALUES (@id, @prod, @qtd)");
}

// Itens pedidos/aprovados, com o código e o nome do produto
async function itensComProduto(request, id) {
    const r = await request().input("id", sql.Int, id).query(`
        SELECT i.Id_produto, i.Quantidade, p.Codigo, p.Nome, p.Tipo
        FROM Agendamento_item i JOIN Produto p ON p.Id_produto = i.Id_produto
        WHERE i.Id_agendamento = @id`);
    return r.recordset;
}

// Quantos agendamentos a pessoa tem (com agendamento, não pode excluir)
async function contarDoUsuario(request, idUsuario) {
    const r = await request()
        .input("id", sql.Int, idUsuario)
        .query("SELECT COUNT(*) AS Qtd FROM Agendamento WHERE Id_usuario = @id");
    return numero(r.recordset[0].Qtd);
}

// Doação no balcão: o agendamento já nasce recebido
async function inserirBalcao(request, { data, idUsuario, observacao, nome, documento, telefone }) {
    const r = await request()
        .input("data", sql.Date, data)
        .input("usuario", sql.Int, idUsuario)
        .input("obs", sql.VarChar(200), observacao)
        .input("nome", sql.VarChar(100), nome)
        .input("doc", sql.VarChar(18), documento)
        .input("tel", sql.VarChar(15), telefone)
        .query(`INSERT INTO Agendamento (Data_agendada, Data_solicitacao, Tipo, Id_usuario, Status, Observacao,
                                         Sem_agendamento, Doador_nome, Doador_documento, Doador_telefone)
                OUTPUT INSERTED.Id_agendamento
                VALUES (@data, @data, 'Doacao', @usuario, 'recebido', @obs, 1, @nome, @doc, @tel)`);
    return numero(r.recordset[0].Id_agendamento);
}

module.exports = { criar, buscarPorId, mudarStatus, aprovar, excluirItens, inserirItem, itensComProduto, contarDoUsuario, inserirBalcao };
