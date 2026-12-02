// Model de donatários: pessoa física com CadÚnico preenchido. Os animais ficam ligados pelo CPF.
const { sql } = require("../config/database");
const { numero } = require("../utils/validacao");
const animalModel = require("./animalModel");

const animalDoBanco = a => ({
    Id_animal: numero(a.Id_animal), Nome: a.Nome, Especie: a.Especie, Porte: a.Porte, Idade: a.Idade,
    Sexo: a.Sexo, Castrado: a.Castrado, Vacinado: a.Vacinado, Microchip: a.Microchip, SinPatinhas: a.SinPatinhas,
});

// Lista (ou só um, se idUsuario vier), já com os animais de cada um
async function listar(request, idUsuario = null) {
    const pessoas = await request()
        .input("id", sql.Int, idUsuario)
        .query(`
            SELECT u.Id_usuario, u.Nome, u.Email, u.Telefone, u.CEP, f.CPF, f.Cad_unico, f.Data_nasc
            FROM Usuario u
            INNER JOIN Fisico f ON f.Id_usuario = u.Id_usuario
            WHERE f.Cad_unico IS NOT NULL AND f.Cad_unico <> ''
              AND (@id IS NULL OR u.Id_usuario = @id)
            ORDER BY u.Nome
        `);

    const animais = await animalModel.listarTodos(request);

    return pessoas.recordset.map(p => ({
        Id_usuario: numero(p.Id_usuario),
        Nome: p.Nome,
        Email: p.Email,
        Telefone: p.Telefone,
        CEP: p.CEP,
        CPF: p.CPF,
        Cad_unico: p.Cad_unico,
        Data_nasc: p.Data_nasc,
        Animais: animais.filter(a => a.CPF === p.CPF).map(animalDoBanco),
    }));
}

module.exports = { listar };
