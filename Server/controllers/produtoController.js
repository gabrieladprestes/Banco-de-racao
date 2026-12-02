// Controller de produtos (Admin)
const { emTransacao, semTransacao } = require("../config/database");
const produtoModel = require("../models/produtoModel");
const { invalido, naoEncontrado, conflito, responderErro } = require("../utils/erros");
const { idDaUrl, numero } = require("../utils/validacao");
const { dadosProduto } = require("../utils/regras");

async function exigirNomeUnico(request, p, idAtual = 0) {
    if (await produtoModel.nomeRepetido(request, p.nome, p.tipo, idAtual)) throw conflito(`Já existe "${p.nome}" no tipo ${p.tipo}.`);
}

async function criar(req, resp) {
    try {
        const codigo = String(req.body.codigo ?? "").trim().toUpperCase();
        if (!codigo) throw invalido("Preencha o código.");
        if (!/^[A-Z0-9-]{2,12}$/.test(codigo)) throw invalido("O código deve ter de 2 a 12 letras ou números (ex.: R001).");
        const p = dadosProduto(req.body);

        const id = await emTransacao(async request => {
            if (await produtoModel.codigoExiste(request, codigo)) throw conflito(`Já existe um produto com o código ${codigo}.`);
            await exigirNomeUnico(request, p);
            return produtoModel.inserir(request, codigo, p);
        });
        resp.status(201).json({ Id_produto: id, Codigo: codigo, ...p, Ativo: true });
    } catch (error) {
        responderErro(resp, "cadastrar o produto", error);
    }
}

// O código não muda
async function atualizar(req, resp) {
    try {
        const id = idDaUrl(req);
        const p = dadosProduto(req.body);
        await emTransacao(async request => {
            const atual = await produtoModel.buscarComSaldo(request, id);
            if (!atual) throw naoEncontrado("Produto não encontrado. Atualize a página.");
            if (atual.Unidade && atual.Unidade !== p.unidade && numero(atual.Saldo) > 0) {
                throw conflito(`${atual.Nome} tem saldo em estoque: a unidade não pode mudar.`);
            }
            await exigirNomeUnico(request, p, id);
            await produtoModel.atualizar(request, id, p);
        });
        resp.json({ Id_produto: id, ...p });
    } catch (error) {
        responderErro(resp, "alterar o produto", error);
    }
}

// Ativa/desativa (não existe exclusão de produto)
async function alterarSituacao(req, resp) {
    try {
        const id = idDaUrl(req);
        const ativo = req.body.ativo === true;
        const request = await semTransacao();
        if (!(await produtoModel.alterarSituacao(request, id, ativo))) throw naoEncontrado("Produto não encontrado. Atualize a página.");
        resp.json({ Id_produto: id, Ativo: ativo });
    } catch (error) {
        responderErro(resp, "alterar a situação do produto", error);
    }
}

module.exports = { criar, atualizar, alterarSituacao };
