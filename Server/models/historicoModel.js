// Model do histórico do site (doações e retiradas)
const { sql } = require("../config/database");

// Só aparecem os itens que já saíram/entraram no estoque (o atendente escolheu o lote no Admin)
async function listarPorTipo(request, tipo) {
    const resultado = await request()
        .input("tipo", sql.VarChar(10), tipo)
        .query(`
            SELECT a.Id_agendamento, lm.Id_lote_produto, p.Categoria, a.Data_agendada, lp.Validade, lp.Lote, lm.Quantidade FROM Agendamento a
            INNER JOIN Movimentacao m ON a.Id_agendamento = m.Id_agendamento AND m.Tipo = @tipo
            INNER JOIN Lote_movimentacao lm ON m.Id_movimentacao = lm.Id_movimentacao
            INNER JOIN Lote_produto lp ON lm.Id_lote_produto = lp.Id_lote_produto
            INNER JOIN Produto p ON p.Id_produto = lp.Id_produto
            ORDER BY a.Data_agendada DESC;
        `);
    return resultado.recordset;
}

module.exports = { listarPorTipo };
