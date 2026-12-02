// Controller dos agendamentos feitos pelo site: POST /agendarDoacao e POST /agendarRetirada
// O agendamento nasce "pendente"; o produto escolhido no site vai para Agendamento_item,
// que é o que a tela Gerenciar Agendas do Admin mostra.
const { emTransacao } = require("../config/database");
const agendamentoModel = require("../models/agendamentoModel");
const { invalido, responderErro } = require("../utils/erros");
const { data, hoje } = require("../utils/validacao");
const {
    ID_DONATARIO_FIXO, ID_DOADOR_FIXO, PRODUTOS_DOACAO, UNIDADES_DOACAO, PRODUTOS_RETIRADA, QUANTIDADE_INICIAL_PETISCO,
} = require("../utils/regras");
const { produtoPorCodigo } = require("./ajudantes");

function dataNoFuturo(valor) {
    const quando = data(valor, "a data", true);
    if (quando < hoje()) throw invalido("A data não pode estar no passado.");
    return quando;
}

function opcaoDoSite(tipo, produtos) {
    const t = String(tipo ?? "").trim();
    if (!Object.hasOwn(produtos, t)) throw invalido("Selecione o tipo de produto.");
    return t;
}

const NOME_UNIDADE = { kg: "quilos", g: "gramas" };

// Quantidade inteira maior que zero, na unidade do produto (kg para ração, g para petisco)
function quantidadeNaUnidade(valor, unidade) {
    const n = Number(valor);
    if (String(valor ?? "").trim() === "" || !Number.isInteger(n) || n <= 0) {
        throw invalido(`Informe a quantidade em ${NOME_UNIDADE[unidade]} (número inteiro maior que zero).`);
    }
    return n;
}

// Cria o agendamento e, se houver, o item (produto + quantidade) numa transação só
async function criar(dataAgendada, tipo, idUsuario, codigoProduto, quantidade) {
    return emTransacao(async request => {
        const produto = codigoProduto ? await produtoPorCodigo(request, codigoProduto) : null;
        const id = await agendamentoModel.criar(request, dataAgendada, tipo, idUsuario);
        if (produto) await agendamentoModel.inserirItem(request, id, produto.Id_produto, quantidade);
        return id;
    });
}

// Doação: produto (ração de cachorro, ração de gato ou petisco) e quantidade (ração em kg, petisco em g)
async function agendarDoacao(req, resp) {
    try {
        const tipo = opcaoDoSite(req.body.tipo, PRODUTOS_DOACAO);
        const quantidade = quantidadeNaUnidade(req.body.quantidade, UNIDADES_DOACAO[tipo]);
        const quando = dataNoFuturo(req.body.dataAgendada);

        const id = await criar(quando, "Doacao", ID_DOADOR_FIXO, PRODUTOS_DOACAO[tipo], quantidade);
        resp.status(201).json({ "MS": "OK", Id_agendamento: id });
    } catch (error) {
        responderErro(resp, "realizar o agendamento", error);
    }
}

// Retirada: ração (cota calculada no Admin pelos pets) ou petisco
async function agendarRetirada(req, resp) {
    try {
        const tipo = opcaoDoSite(req.body.tipo, PRODUTOS_RETIRADA);
        const quando = dataNoFuturo(req.body.dataAgendada);

        const id = await criar(quando, "Retirada", ID_DONATARIO_FIXO, PRODUTOS_RETIRADA[tipo], QUANTIDADE_INICIAL_PETISCO);
        resp.status(201).json({ "MS": "OK", Id_agendamento: id });
    } catch (error) {
        responderErro(resp, "realizar o agendamento", error);
    }
}

module.exports = { agendarDoacao, agendarRetirada };
