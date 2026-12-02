// Model de pessoas: Usuario, Fisico (CPF) e Juridico (CNPJ)
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

async function inserirUsuario(request, p) {
    const r = await request()
        .input("nome", sql.VarChar(100), p.nome)
        .input("email", sql.VarChar(50), p.email)
        .input("telefone", sql.VarChar(15), p.telefone)
        .input("cep", sql.VarChar(9), p.cep)
        .query(`
            INSERT INTO Usuario (Nome, Email, Telefone, CEP)
            OUTPUT INSERTED.Id_usuario
            VALUES (@nome, @email, @telefone, @cep)
        `);
    return numero(r.recordset[0].Id_usuario);
}

// Devolve quantas linhas mudaram (0 = não existe)
async function atualizarUsuario(request, id, p) {
    const r = await request()
        .input("id", sql.Int, id)
        .input("nome", sql.VarChar(100), p.nome)
        .input("email", sql.VarChar(50), p.email)
        .input("telefone", sql.VarChar(15), p.telefone)
        .input("cep", sql.VarChar(9), p.cep)
        .query(`
            UPDATE Usuario SET Nome = @nome, Email = @email, Telefone = @telefone, CEP = @cep
            WHERE Id_usuario = @id
        `);
    return r.rowsAffected[0];
}

async function usuarioExiste(request, id) {
    const r = await request().input("id", sql.Int, id).query("SELECT 1 AS Existe FROM Usuario WHERE Id_usuario = @id");
    return r.recordset.length > 0;
}

async function cpfExiste(request, cpf) {
    const r = await request().input("cpf", sql.VarChar(14), cpf).query("SELECT 1 AS Existe FROM Fisico WHERE CPF = @cpf");
    return r.recordset.length > 0;
}

async function cnpjExiste(request, cnpj) {
    const r = await request().input("cnpj", sql.VarChar(18), cnpj).query("SELECT 1 AS Existe FROM Juridico WHERE CNPJ = @cnpj");
    return r.recordset.length > 0;
}

// CPF da pessoa física (os animais ficam ligados a ele)
async function buscarCpf(request, idUsuario) {
    const r = await request().input("id", sql.Int, idUsuario).query("SELECT CPF FROM Fisico WHERE Id_usuario = @id");
    return r.recordset[0]?.CPF;
}

async function inserirFisico(request, { cpf, nascimento = null, cadUnico = null, idUsuario }) {
    await request()
        .input("cpf", sql.VarChar(14), cpf)
        .input("nasc", sql.Date, nascimento)
        .input("nis", sql.VarChar(20), cadUnico)
        .input("id", sql.Int, idUsuario)
        .query("INSERT INTO Fisico (CPF, Data_nasc, Cad_unico, Id_usuario) VALUES (@cpf, @nasc, @nis, @id)");
}

async function atualizarFisico(request, idUsuario, nascimento, cadUnico) {
    await request()
        .input("id", sql.Int, idUsuario)
        .input("nasc", sql.Date, nascimento)
        .input("nis", sql.VarChar(20), cadUnico)
        .query("UPDATE Fisico SET Data_nasc = @nasc, Cad_unico = @nis WHERE Id_usuario = @id");
}

async function inserirJuridico(request, cnpj, idUsuario) {
    await request().input("cnpj", sql.VarChar(18), cnpj).input("id", sql.Int, idUsuario)
        .query("INSERT INTO Juridico (CNPJ, Id_usuario) VALUES (@cnpj, @id)");
}

// Exclusões na ordem das chaves estrangeiras
async function excluirJuridico(request, idUsuario) {
    await request().input("id", sql.Int, idUsuario).query("DELETE FROM Juridico WHERE Id_usuario = @id");
}

async function excluirFisico(request, idUsuario) {
    await request().input("id", sql.Int, idUsuario).query("DELETE FROM Fisico WHERE Id_usuario = @id");
}

async function excluirUsuario(request, idUsuario) {
    await request().input("id", sql.Int, idUsuario).query("DELETE FROM Usuario WHERE Id_usuario = @id");
}

module.exports = {
    inserirUsuario, atualizarUsuario, usuarioExiste, cpfExiste, cnpjExiste, buscarCpf,
    inserirFisico, atualizarFisico, inserirJuridico, excluirJuridico, excluirFisico, excluirUsuario,
};
