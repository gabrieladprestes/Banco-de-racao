// Controller de donatários (Admin): pessoa física com CadÚnico, com os animais ligados pelo CPF
const { emTransacao, semTransacao } = require("../config/database");
const donatarioModel = require("../models/donatarioModel");
const pessoaModel = require("../models/pessoaModel");
const animalModel = require("../models/animalModel");
const agendamentoModel = require("../models/agendamentoModel");
const { naoEncontrado, conflito, responderErro } = require("../utils/erros");
const { idDaUrl, cpf, cadUnico, data } = require("../utils/validacao");
const { dadosPessoa, dadosAnimal } = require("../utils/regras");

async function buscarUm(id) {
    const [donatario] = await donatarioModel.listar(await semTransacao(), id);
    return donatario;
}

async function listar(req, resp) {
    try {
        resp.json(await donatarioModel.listar(await semTransacao()));
    } catch (error) {
        responderErro(resp, "carregar os donatários", error);
    }
}

async function criar(req, resp) {
    try {
        const pessoa = dadosPessoa(req.body);
        const doc = cpf(req.body.cpf);
        const nis = cadUnico(req.body.cadUnico);
        const nascimento = data(req.body.dataNascimento, "Data de nascimento");
        const animais = (Array.isArray(req.body.animais) ? req.body.animais : []).map(dadosAnimal);

        const id = await emTransacao(async request => {
            if (await pessoaModel.cpfExiste(request, doc)) throw conflito(`Já existe uma pessoa com o CPF ${doc}.`);
            const idUsuario = await pessoaModel.inserirUsuario(request, pessoa);
            await pessoaModel.inserirFisico(request, { cpf: doc, nascimento, cadUnico: nis, idUsuario });
            for (const a of animais) await animalModel.inserir(request, doc, a);
            return idUsuario;
        });

        resp.status(201).json(await buscarUm(id));
    } catch (error) {
        responderErro(resp, "cadastrar o donatário", error);
    }
}

async function atualizar(req, resp) {
    try {
        const id = idDaUrl(req);
        const pessoa = dadosPessoa(req.body);
        const nis = cadUnico(req.body.cadUnico);
        const nascimento = data(req.body.dataNascimento, "Data de nascimento");

        await emTransacao(async request => {
            if (!(await pessoaModel.atualizarUsuario(request, id, pessoa))) throw naoEncontrado("Donatário não encontrado.");
            // O CPF não muda: os animais estão ligados a ele
            await pessoaModel.atualizarFisico(request, id, nascimento, nis);
        });

        resp.json(await buscarUm(id));
    } catch (error) {
        responderErro(resp, "alterar o donatário", error);
    }
}

async function excluir(req, resp) {
    try {
        const id = idDaUrl(req);
        const resumo = await emTransacao(async request => {
            const doc = await pessoaModel.buscarCpf(request, id);
            if (doc === undefined) throw naoEncontrado("Donatário não encontrado.");

            const qtd = await agendamentoModel.contarDoUsuario(request, id);
            if (qtd > 0) throw conflito(`Não é possível excluir: o donatário tem ${qtd} agendamento(s) no histórico.`);

            // Ordem das chaves estrangeiras: Foto -> Animal -> Fisico -> Usuario
            const animaisExcluidos = await animalModel.excluirDoCpf(request, doc);
            await pessoaModel.excluirFisico(request, id);
            await pessoaModel.excluirUsuario(request, id);
            return { animaisExcluidos };
        });
        resp.json({ excluido: true, ...resumo });
    } catch (error) {
        responderErro(resp, "excluir o donatário", error);
    }
}

module.exports = { listar, criar, atualizar, excluir };
