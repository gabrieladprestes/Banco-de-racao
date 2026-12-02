// Model de doadores: pessoa jurídica, pessoa física sem CadÚnico,
// ou qualquer pessoa que já tenha agendamento de doação
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

// Lista (ou só um, se idUsuario vier), já com o histórico de doações de cada um
async function listar(request, idUsuario = null) {
    const pessoas = await request()
        .input("id", sql.Int, idUsuario)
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
    const doacoes = await request().query(`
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

module.exports = { listar };
