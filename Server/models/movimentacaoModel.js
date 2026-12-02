// Model de Movimentacao e Lote_movimentacao (entrada/saída/descarte de estoque)
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

async function criar(request, tipo, idAgendamento, responsavel) {
    const r = await request()
        .input("tipo", sql.VarChar(10), tipo)
        .input("id", sql.Int, idAgendamento)
        .input("resp", sql.VarChar(50), responsavel)
        .query(`INSERT INTO Movimentacao (Tipo, Id_agendamento, Responsavel)
                OUTPUT INSERTED.Id_movimentacao VALUES (@tipo, @id, @resp)`);
    return numero(r.recordset[0].Id_movimentacao);
}

async function registrarLote(request, idMov, idLote, quantidade) {
    await request()
        .input("mov", sql.Int, idMov)
        .input("lote", sql.Int, idLote)
        .input("qtd", sql.Int, quantidade)
        .query("INSERT INTO Lote_movimentacao (Id_movimentacao, Id_lote_produto, Quantidade) VALUES (@mov, @lote, @qtd)");
}

module.exports = { criar, registrarLote };
