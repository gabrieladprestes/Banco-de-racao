// Controller da tela Gerenciar Agendas (Admin): aprovar, recusar, reabrir e cancelar agendamentos
//
// Situação (Status) do agendamento:
//   pendente -> aprovado -> entregue (retirada) / recebido (doação)
//   pendente -> recusado      aprovado -> cancelado (retirada não entregue)
const { emTransacao } = require("../config/database");
const agendamentoModel = require("../models/agendamentoModel");
const loteModel = require("../models/loteModel");
const { invalido, conflito, responderErro } = require("../utils/erros");
const { idDaUrl, data, texto, quantidadePositiva, hoje } = require("../utils/validacao");
const { produtoPorCodigo, buscarAgendamento, exigirStatus } = require("./ajudantes");

// Aprova com a data. Retirada: com os itens, que passam a reservar o estoque.
async function aprovar(req, resp) {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, ["pendente"]);
            const quando = data(req.body.data, a.retirada ? "A data de retirada" : "A data de entrega", true);
            if (quando < hoje()) throw invalido(`A data de ${a.retirada ? "retirada" : "entrega"} não pode estar no passado.`);
            const observacao = texto(req.body.observacao, "a observação", 200);

            if (a.retirada) {
                const itens = Array.isArray(req.body.itens) ? req.body.itens : [];
                if (itens.some(i => !(Number(i.quantidade) >= 0))) throw invalido("As quantidades não podem ser negativas.");
                const aprovados = itens.filter(i => Number(i.quantidade) > 0);
                if (aprovados.length === 0) throw invalido("Nenhuma quantidade para aprovar. Para não atender o pedido, use Recusar.");

                const conferidos = [];
                for (const i of aprovados) {
                    const produto = await produtoPorCodigo(request, i.codigoProduto);
                    const quantidade = quantidadePositiva(i.quantidade, produto.Nome);
                    const disponivel = await loteModel.disponivel(request, produto.Id_produto, id);
                    if (quantidade > disponivel) throw conflito(`${produto.Nome}: estoque disponível insuficiente (disponível ${disponivel}).`);
                    conferidos.push({ produto, quantidade });
                }
                await agendamentoModel.excluirItens(request, id);
                for (const c of conferidos) {
                    await agendamentoModel.inserirItem(request, id, c.produto.Id_produto, c.quantidade);
                }
            }

            await agendamentoModel.aprovar(request, id, quando, observacao);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, "aprovar o agendamento", error);
    }
}

// Recusa exige motivo. Pendente (Gerenciar Agendas) ou doação aprovada recusada no recebimento.
async function recusar(req, resp) {
    try {
        const id = idDaUrl(req);
        const motivo = texto(req.body.motivo, "o motivo da recusa", 200, true);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, a.retirada ? ["pendente"] : ["pendente", "aprovado"]);
            await agendamentoModel.mudarStatus(request, id, "recusado", motivo);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, "recusar o agendamento", error);
    }
}

// Volta para pendente (aprovado ou recusado). Retirada aprovada devolve a reserva sozinha,
// porque a reserva é calculada só das retiradas com situação "aprovado".
async function reabrir(req, resp) {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            exigirStatus(a, ["aprovado", "recusado"]);
            await agendamentoModel.mudarStatus(request, id, "pendente", null);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, "reabrir o agendamento", error);
    }
}

// Retirada aprovada que não vai ser entregue
async function cancelar(req, resp) {
    try {
        const id = idDaUrl(req);
        const motivo = texto(req.body.motivo, "o motivo do cancelamento", 200, true);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (!a.retirada) throw invalido("Só retiradas podem ser canceladas.");
            exigirStatus(a, ["aprovado"], "Esta retirada não está mais aguardando entrega.");
            await agendamentoModel.mudarStatus(request, id, "cancelado", motivo);
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, "cancelar a retirada", error);
    }
}

module.exports = { aprovar, recusar, reabrir, cancelar };
