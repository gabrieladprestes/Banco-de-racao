// Model do recibo (site): pessoa + itens de um agendamento
const { sql } = require("../config/database");

// Uma linha por item (lote) do agendamento.
// CPF/CNPJ por subconsulta (TOP 1): se o usuário tiver mais de um documento
// cadastrado, um JOIN repetiria cada item do recibo uma vez por documento.
// LEFT JOIN no Usuario: doação no balcão de quem não tem cadastro fica sem usuário
async function buscarItens(request, id, tipo) {
    const resultado = await request()
        .input("id", sql.Int, id)
        .input("tipo", sql.VarChar(10), tipo)
        .query(`
            SELECT a.Id_agendamento, a.Data_agendada, m.Tipo,
                   u.Nome,
                   (SELECT TOP 1 f.CPF FROM Fisico f WHERE f.Id_usuario = u.Id_usuario ORDER BY f.CPF) AS CPF,
                   (SELECT TOP 1 j.CNPJ FROM Juridico j WHERE j.Id_usuario = u.Id_usuario ORDER BY j.CNPJ) AS CNPJ,
                   p.Id_produto, p.Nome AS Produto, p.Peso, p.Categoria,
                   lp.Lote, lm.Quantidade
            FROM Agendamento a
            LEFT JOIN Usuario u ON u.Id_usuario = a.Id_usuario
            INNER JOIN Movimentacao m ON m.Id_agendamento = a.Id_agendamento AND m.Tipo = @tipo
            INNER JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao
            INNER JOIN Lote_produto lp ON lp.Id_lote_produto = lm.Id_lote_produto
            INNER JOIN Produto p ON p.Id_produto = lp.Id_produto
            WHERE a.Id_agendamento = @id
        `);
    return resultado.recordset;
}

// Doação no balcão sem cadastro (feita no Admin): nome e documento ficam no próprio agendamento.
// Essas colunas vêm do Alteracoes_admin.sql; num banco sem elas, o recibo sai com os campos em branco.
async function buscarDoadorSemCadastro(request, idAgendamento) {
    try {
        const r = await request()
            .input("id", sql.Int, idAgendamento)
            .query("SELECT Doador_nome, Doador_documento FROM Agendamento WHERE Id_agendamento = @id");
        const a = r.recordset[0];
        return { Nome: a?.Doador_nome ?? null, Documento: a?.Doador_documento ?? null };
    } catch {
        return { Nome: null, Documento: null };
    }
}

module.exports = { buscarItens, buscarDoadorSemCadastro };
