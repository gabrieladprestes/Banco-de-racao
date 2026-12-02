// Funções de apoio usadas por mais de um controller do Admin
const produtoModel = require("../models/produtoModel");
const agendamentoModel = require("../models/agendamentoModel");
const { invalido, naoEncontrado, conflito } = require("../utils/erros");
const { ehRetirada } = require("../utils/regras");

async function produtoPorCodigo(request, codigo) {
    const p = await produtoModel.buscarPorCodigo(request, codigo);
    if (!p) throw invalido(`Produto ${codigo || "(vazio)"} não está cadastrado.`);
    return p;
}

async function buscarAgendamento(request, id) {
    const a = await agendamentoModel.buscarPorId(request, id);
    if (!a) throw naoEncontrado("Agendamento não encontrado. Atualize a página.");
    a.retirada = ehRetirada(a.Tipo);
    return a;
}

function exigirStatus(a, permitidos, mensagem) {
    if (!permitidos.includes(a.Status)) throw conflito(mensagem ?? "Este agendamento foi alterado. Atualize a página.");
}

module.exports = { produtoPorCodigo, buscarAgendamento, exigirStatus };
