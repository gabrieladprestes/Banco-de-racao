// Model da leitura geral do Admin: produtos, lotes, agendamentos, itens e movimentações (com os lotes)
async function carregarTudo(request) {
    const [produtos, lotes, agendamentos, itens, movimentos] = await Promise.all([
        request().query(`SELECT Id_produto, Codigo, Nome, Tipo, Unidade, Descricao, Ativo, Peso, Categoria FROM Produto`),
        request().query(`
            SELECT Id_lote_produto, Id_produto, Lote, Quantidade,
                   CONVERT(VARCHAR(10), Validade, 23) AS Validade,
                   CONVERT(VARCHAR(10), Descartado_em, 23) AS Descartado_em
            FROM Lote_produto`),
        request().query(`
            SELECT a.Id_agendamento, a.Tipo, a.Status, a.Id_usuario, a.Observacao, a.Sem_agendamento,
                   CONVERT(VARCHAR(10), a.Data_agendada, 23) AS Data_agendada,
                   CONVERT(VARCHAR(10), a.Data_solicitacao, 23) AS Data_solicitacao,
                   a.Doador_nome, a.Doador_documento, a.Doador_telefone,
                   u.Nome, u.Telefone,
                   (SELECT TOP 1 f.CPF FROM Fisico f WHERE f.Id_usuario = a.Id_usuario) AS CPF,
                   (SELECT TOP 1 j.CNPJ FROM Juridico j WHERE j.Id_usuario = a.Id_usuario) AS CNPJ
            FROM Agendamento a
            LEFT JOIN Usuario u ON u.Id_usuario = a.Id_usuario`),
        request().query(`SELECT Id_agendamento, Id_produto, Quantidade FROM Agendamento_item`),
        request().query(`
            SELECT m.Id_movimentacao, m.Tipo, m.Id_agendamento, m.Responsavel,
                   CONVERT(VARCHAR(10), m.Data, 23) AS Data,
                   lm.Id_lote_produto, lm.Quantidade
            FROM Movimentacao m
            JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao`),
    ]);
    return {
        produtos: produtos.recordset,
        lotes: lotes.recordset,
        agendamentos: agendamentos.recordset,
        itens: itens.recordset,
        movimentos: movimentos.recordset,
    };
}

module.exports = { carregarTudo };
