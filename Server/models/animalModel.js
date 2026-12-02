// Model de Animal e Foto
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");

// A tabela Foto (do cadastro de pet do site) pode ainda não existir em quem rodou um script antigo
const SE_TEM_FOTO = "IF OBJECT_ID('Foto') IS NOT NULL";

// Cadastro de pet do site (sem vacinado/SinPatinhas; dono fixo pelo CPF)
async function inserirDoSite(request, a, cpfDono) {
    const result = await request()
        .input("nome", sql.VarChar(50), a.nome)
        .input("idade", sql.VarChar(7), a.idade)
        .input("porte", sql.VarChar(10), a.porte)
        .input("especie", sql.VarChar(10), a.especie)
        .input("sexo", sql.Char(1), a.sexo)
        .input("castrado", sql.Bit, a.castrado)
        .input("microchip", sql.VarChar(19), a.microchip)
        .input("cpf", sql.VarChar(14), cpfDono)
        .query(`
            INSERT INTO Animal (Nome, Idade, Porte, Especie, Sexo, Castrado, Microchip, CPF)
            OUTPUT INSERTED.*
            VALUES (@nome, @idade, @porte, @especie, @sexo, @castrado, @microchip, @cpf)
        `);
    return result.recordset[0].Id_animal;
}

async function inserirFoto(request, idAnimal, urlFoto) {
    await request()
        .input("id_animal", sql.Int, idAnimal)
        .input("url_foto", sql.VarChar(255), urlFoto)
        .query(`
            INSERT INTO Foto (Id_animal, Url_foto, Principal, Data_cadastro)
            VALUES (@id_animal, @url_foto, 1, GETDATE())
        `);
}

// Admin: animal completo de um donatário
async function inserir(request, cpfDono, a) {
    const r = await request()
        .input("nome", sql.VarChar(50), a.nome)
        .input("idade", sql.VarChar(7), a.idade)
        .input("porte", sql.VarChar(10), a.porte)
        .input("especie", sql.VarChar(10), a.especie)
        .input("sexo", sql.Char(1), a.sexo)
        .input("castrado", sql.Bit, a.castrado)
        .input("vacinado", sql.Bit, a.vacinado)
        .input("microchip", sql.VarChar(19), a.microchip)
        .input("sinPatinhas", sql.VarChar(15), a.sinPatinhas)
        .input("cpf", sql.VarChar(14), cpfDono)
        .query(`
            INSERT INTO Animal (Nome, Idade, Porte, Especie, Sexo, Castrado, Vacinado, Microchip, SinPatinhas, CPF)
            OUTPUT INSERTED.Id_animal
            VALUES (@nome, @idade, @porte, @especie, @sexo, @castrado, @vacinado, @microchip, @sinPatinhas, @cpf)
        `);
    return numero(r.recordset[0].Id_animal);
}

// Devolve quantas linhas mudaram (0 = não existe)
async function atualizar(request, id, a) {
    const r = await request()
        .input("id", sql.Int, id)
        .input("nome", sql.VarChar(50), a.nome)
        .input("idade", sql.VarChar(7), a.idade)
        .input("porte", sql.VarChar(10), a.porte)
        .input("especie", sql.VarChar(10), a.especie)
        .input("sexo", sql.Char(1), a.sexo)
        .input("castrado", sql.Bit, a.castrado)
        .input("vacinado", sql.Bit, a.vacinado)
        .input("microchip", sql.VarChar(19), a.microchip)
        .input("sinPatinhas", sql.VarChar(15), a.sinPatinhas)
        .query(`
            UPDATE Animal SET Nome = @nome, Idade = @idade, Porte = @porte, Especie = @especie, Sexo = @sexo,
                   Castrado = @castrado, Vacinado = @vacinado, Microchip = @microchip, SinPatinhas = @sinPatinhas
            WHERE Id_animal = @id
        `);
    return r.rowsAffected[0];
}

// Exclui o animal e as fotos dele. Devolve quantos animais foram excluídos.
async function excluir(request, id) {
    await request().input("id", sql.Int, id).query(`${SE_TEM_FOTO} DELETE FROM Foto WHERE Id_animal = @id`);
    const r = await request().input("id", sql.Int, id).query("DELETE FROM Animal WHERE Id_animal = @id");
    return r.rowsAffected[0];
}

// Exclui todos os animais (e fotos) de um CPF. Devolve quantos animais foram excluídos.
async function excluirDoCpf(request, cpfDono) {
    await request().input("cpf", sql.VarChar(14), cpfDono)
        .query(`${SE_TEM_FOTO} DELETE FROM Foto WHERE Id_animal IN (SELECT Id_animal FROM Animal WHERE CPF = @cpf)`);
    const r = await request().input("cpf", sql.VarChar(14), cpfDono).query("DELETE FROM Animal WHERE CPF = @cpf");
    return r.rowsAffected?.[0] ?? 0;
}

async function contarDoUsuario(request, idUsuario) {
    const r = await request().input("id", sql.Int, idUsuario).query(`
        SELECT COUNT(*) AS Qtd FROM Animal a INNER JOIN Fisico f ON f.CPF = a.CPF WHERE f.Id_usuario = @id
    `);
    return numero(r.recordset[0].Qtd);
}

async function listarTodos(request) {
    const r = await request().query(`
        SELECT Id_animal, Nome, Especie, Porte, Idade, Sexo, Castrado, Vacinado, Microchip, SinPatinhas, CPF
        FROM Animal
        ORDER BY Nome
    `);
    return r.recordset;
}

module.exports = { inserirDoSite, inserirFoto, inserir, atualizar, excluir, excluirDoCpf, contarDoUsuario, listarTodos };
