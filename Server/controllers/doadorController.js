// Controller de doadores (Admin): pessoa física (CPF, sem CadÚnico) ou jurídica (CNPJ)
const { emTransacao, semTransacao } = require("../config/database");
const doadorModel = require("../models/doadorModel");
const pessoaModel = require("../models/pessoaModel");
const animalModel = require("../models/animalModel");
const agendamentoModel = require("../models/agendamentoModel");
const { naoEncontrado, conflito, responderErro } = require("../utils/erros");
const { idDaUrl, cpf, cnpj, opcao } = require("../utils/validacao");
const { dadosPessoa } = require("../utils/regras");

async function buscarUm(id) {
    const [doador] = await doadorModel.listar(await semTransacao(), id);
    return doador;
}

async function listar(req, resp) {
    try {
        resp.json(await doadorModel.listar(await semTransacao()));
    } catch (error) {
        responderErro(resp, "carregar os doadores", error);
    }
}

async function criar(req, resp) {
    try {
        const pessoa = dadosPessoa(req.body);
        const tipo = opcao(req.body.tipoPessoa, "o tipo de pessoa", ["PF", "PJ"], true);
        const doc = tipo === "PJ" ? cnpj(req.body.documento) : cpf(req.body.documento);

        const id = await emTransacao(async request => {
            const existe = tipo === "PJ" ? await pessoaModel.cnpjExiste(request, doc) : await pessoaModel.cpfExiste(request, doc);
            if (existe) throw conflito(`Já existe uma pessoa com o ${tipo === "PJ" ? "CNPJ" : "CPF"} ${doc}.`);
            const idUsuario = await pessoaModel.inserirUsuario(request, pessoa);
            if (tipo === "PJ") {
                await pessoaModel.inserirJuridico(request, doc, idUsuario);
            } else {
                await pessoaModel.inserirFisico(request, { cpf: doc, idUsuario });
            }
            return idUsuario;
        });

        resp.status(201).json(await buscarUm(id));
    } catch (error) {
        responderErro(resp, "cadastrar o doador", error);
    }
}

async function atualizar(req, resp) {
    try {
        const id = idDaUrl(req);
        const pessoa = dadosPessoa(req.body);
        // O CPF/CNPJ não muda: só os dados de contato
        await emTransacao(async request => {
            if (!(await pessoaModel.atualizarUsuario(request, id, pessoa))) throw naoEncontrado("Doador não encontrado.");
        });
        resp.json(await buscarUm(id));
    } catch (error) {
        responderErro(resp, "alterar o doador", error);
    }
}

async function excluir(req, resp) {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            if (!(await pessoaModel.usuarioExiste(request, id))) throw naoEncontrado("Doador não encontrado.");

            const qtd = await agendamentoModel.contarDoUsuario(request, id);
            if (qtd > 0) throw conflito(`Não é possível excluir: o doador tem ${qtd} agendamento(s) no histórico.`);

            // Pessoa física com animais é donatário: não se exclui por aqui
            if ((await animalModel.contarDoUsuario(request, id)) > 0) throw conflito("Não é possível excluir: esta pessoa tem animais cadastrados.");

            await pessoaModel.excluirJuridico(request, id);
            await pessoaModel.excluirFisico(request, id);
            await pessoaModel.excluirUsuario(request, id);
        });
        resp.json({ excluido: true });
    } catch (error) {
        responderErro(resp, "excluir o doador", error);
    }
}

module.exports = { listar, criar, atualizar, excluir };
