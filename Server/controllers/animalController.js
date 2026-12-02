// Controller de animais
//   Site:  POST /cadastrarPet (com foto)
//   Admin: POST /admin/donatarios/:id/animais, PUT /admin/animais/:id, DELETE /admin/animais/:id
const { emTransacao, semTransacao } = require("../config/database");
const animalModel = require("../models/animalModel");
const pessoaModel = require("../models/pessoaModel");
const { naoEncontrado, responderErro } = require("../utils/erros");
const { idDaUrl } = require("../utils/validacao");
const { dadosAnimal, castradoDoFormulario, CPF_FIXO } = require("../utils/regras");

async function cadastrarDoSite(req, res) {
    try {
        const { nome, idade, porte, especie, sexo, castrado, microchip } = req.body;

        const request = await semTransacao();
        const idAnimal = await animalModel.inserirDoSite(request, {
            nome, idade, porte, especie,
            sexo: sexo || null,
            castrado: castradoDoFormulario(castrado),
            microchip: microchip || null,
        }, CPF_FIXO);

        if (req.file) {
            await animalModel.inserirFoto(request, idAnimal, `/img/${req.file.filename}`);
        }

        res.status(201).json({ mensagem: "Animal cadastrado com sucesso!" });
    } catch (error) {
        console.error("Erro ao cadastrar pet: ", error);
        res.status(500).json({ erro: error.message });
    }
}

async function criarDoDonatario(req, resp) {
    try {
        const id = idDaUrl(req);
        const animal = dadosAnimal(req.body);
        const idAnimal = await emTransacao(async request => {
            const cpf = await pessoaModel.buscarCpf(request, id);
            if (cpf === undefined) throw naoEncontrado("Donatário não encontrado.");
            return animalModel.inserir(request, cpf, animal);
        });
        resp.status(201).json({ Id_animal: idAnimal });
    } catch (error) {
        responderErro(resp, "cadastrar o animal", error);
    }
}

async function atualizar(req, resp) {
    try {
        const id = idDaUrl(req);
        const a = dadosAnimal(req.body);
        const request = await semTransacao();
        if (!(await animalModel.atualizar(request, id, a))) throw naoEncontrado("Animal não encontrado.");
        resp.json({ Id_animal: id });
    } catch (error) {
        responderErro(resp, "alterar o animal", error);
    }
}

async function excluir(req, resp) {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            if (!(await animalModel.excluir(request, id))) throw naoEncontrado("Animal não encontrado.");
        });
        resp.json({ excluido: true });
    } catch (error) {
        responderErro(resp, "excluir o animal", error);
    }
}

module.exports = { cadastrarDoSite, criarDoDonatario, atualizar, excluir };
