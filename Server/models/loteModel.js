// Model de Lote_produto (estoque). Lote_produto.Quantidade é o saldo do lote.
const { sql } = require("../config/database");
const { numero, hoje } = require("../utils/validacao");

const RETIRADA = "a.Tipo IN ('Retirada', 'Retirar')";

// Saldo dentro da validade menos o que está reservado por retiradas aprovadas (menos a excluída).
// A reserva não é gravada: é a soma dos itens das retiradas aprovadas, calculada na hora.
async function disponivel(request, idProduto, excluirAgendamento = 0) {
    const r = await request()
        .input("id", sql.Int, idProduto)
        .input("hoje", sql.Date, hoje())
        .input("excluir", sql.Int, excluirAgendamento)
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

// Lote ativo com o mesmo lote do fabricante e a mesma validade (para somar a entrada)
async function buscarIgual(request, idProduto, loteFabricante, validade) {
    const r = await request()
        .input("prod", sql.Int, idProduto)
        .input("lote", sql.VarChar(20), loteFabricante)
        .input("val", sql.Date, validade)
        .query(`SELECT TOP 1 Id_lote_produto FROM Lote_produto
                WHERE Id_produto = @prod AND UPPER(Lote) = @lote AND Validade = @val AND Descartado_em IS NULL`);
    return numero(r.recordset[0]?.Id_lote_produto);
}

async function somarQuantidade(request, idLote, quantidade) {
    await request()
        .input("id", sql.Int, idLote)
        .input("qtd", sql.Int, quantidade)
        .query("UPDATE Lote_produto SET Quantidade = ISNULL(Quantidade, 0) + @qtd WHERE Id_lote_produto = @id");
}

async function inserir(request, { idProduto, loteFabricante, validade, quantidade }) {
    const r = await request()
        .input("prod", sql.Int, idProduto)
        .input("lote", sql.VarChar(20), loteFabricante)
        .input("val", sql.Date, validade)
        .input("qtd", sql.Int, quantidade)
        .query(`INSERT INTO Lote_produto (Lote, Quantidade, Validade, Id_produto)
                OUTPUT INSERTED.Id_lote_produto VALUES (@lote, @qtd, @val, @prod)`);
    return numero(r.recordset[0].Id_lote_produto);
}

async function buscarPorId(request, id) {
    const r = await request().input("id", sql.Int, id).query(`
        SELECT Quantidade, CONVERT(VARCHAR(10), Validade, 23) AS Validade FROM Lote_produto WHERE Id_lote_produto = @id`);
    return r.recordset[0];
}

// Lote de um produto específico (entrega de retirada)
async function buscarDoProduto(request, idLote, idProduto) {
    const r = await request()
        .input("id", sql.Int, idLote)
        .input("prod", sql.Int, idProduto)
        .query(`SELECT Quantidade, CONVERT(VARCHAR(10), Validade, 23) AS Validade
                FROM Lote_produto WHERE Id_lote_produto = @id AND Id_produto = @prod`);
    return r.recordset[0];
}

async function baixar(request, idLote, quantidade) {
    await request()
        .input("id", sql.Int, idLote)
        .input("qtd", sql.Int, quantidade)
        .query("UPDATE Lote_produto SET Quantidade = Quantidade - @qtd WHERE Id_lote_produto = @id");
}

// Descarte: o saldo vai a zero e a data fica guardada
async function zerarDescartado(request, idLote) {
    await request()
        .input("id", sql.Int, idLote)
        .input("hoje", sql.Date, hoje())
        .query("UPDATE Lote_produto SET Quantidade = 0, Descartado_em = @hoje WHERE Id_lote_produto = @id");
}

module.exports = { disponivel, buscarIgual, somarQuantidade, inserir, buscarPorId, buscarDoProduto, baixar, zerarDescartado };
