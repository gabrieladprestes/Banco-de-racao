// Model de Produto
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

async function buscarPorCodigo(request, codigo) {
    const r = await request()
        .input("codigo", sql.VarChar(12), String(codigo ?? "").trim().toUpperCase())
        .query("SELECT Id_produto, Codigo, Nome, Tipo, Unidade, Ativo FROM Produto WHERE Codigo = @codigo");
    return r.recordset[0];
}

async function codigoExiste(request, codigo) {
    const r = await request().input("codigo", sql.VarChar(12), codigo).query("SELECT 1 AS x FROM Produto WHERE Codigo = @codigo");
    return r.recordset.length > 0;
}

// Outro produto (id diferente) com o mesmo nome no mesmo tipo
async function nomeRepetido(request, nome, tipo, idAtual = 0) {
    const r = await request()
        .input("nome", sql.VarChar(50), nome)
        .input("tipo", sql.VarChar(20), tipo)
        .input("id", sql.Int, idAtual)
        .query("SELECT 1 AS x FROM Produto WHERE LOWER(LTRIM(RTRIM(Nome))) = LOWER(@nome) AND Tipo = @tipo AND Id_produto <> @id");
    return r.recordset.length > 0;
}

async function inserir(request, codigo, p) {
    const r = await request()
        .input("codigo", sql.VarChar(12), codigo)
        .input("nome", sql.VarChar(50), p.nome)
        .input("tipo", sql.VarChar(20), p.tipo)
        .input("unidade", sql.VarChar(2), p.unidade)
        .input("descricao", sql.VarChar(200), p.descricao)
        .input("categoria", sql.VarChar(25), p.tipo)
        .query(`INSERT INTO Produto (Codigo, Nome, Tipo, Unidade, Descricao, Categoria, Ativo)
                OUTPUT INSERTED.Id_produto VALUES (@codigo, @nome, @tipo, @unidade, @descricao, @categoria, 1)`);
    return numero(r.recordset[0].Id_produto);
}

// Nome, unidade e saldo total (soma dos lotes)
async function buscarComSaldo(request, id) {
    const r = await request().input("id", sql.Int, id).query(`
        SELECT p.Nome, p.Unidade, (SELECT ISNULL(SUM(Quantidade), 0) FROM Lote_produto WHERE Id_produto = p.Id_produto) AS Saldo
        FROM Produto p WHERE p.Id_produto = @id`);
    return r.recordset[0];
}

async function atualizar(request, id, p) {
    await request()
        .input("id", sql.Int, id)
        .input("nome", sql.VarChar(50), p.nome)
        .input("tipo", sql.VarChar(20), p.tipo)
        .input("unidade", sql.VarChar(2), p.unidade)
        .input("descricao", sql.VarChar(200), p.descricao)
        .query("UPDATE Produto SET Nome = @nome, Tipo = @tipo, Unidade = @unidade, Descricao = @descricao WHERE Id_produto = @id");
}

// Devolve quantas linhas mudaram (0 = produto não existe)
async function alterarSituacao(request, id, ativo) {
    const r = await request()
        .input("id", sql.Int, id)
        .input("ativo", sql.Bit, ativo)
        .query("UPDATE Produto SET Ativo = @ativo WHERE Id_produto = @id");
    return r.rowsAffected?.[0] ?? 0;
}

module.exports = { buscarPorCodigo, codigoExiste, nomeRepetido, inserir, buscarComSaldo, atualizar, alterarSituacao };
