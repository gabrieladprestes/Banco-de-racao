// Controller do estoque (Admin): descarte de lote vencido (saldo vai a zero e fica no histórico)
const { emTransacao } = require("../config/database");
const loteModel = require("../models/loteModel");
const movimentacaoModel = require("../models/movimentacaoModel");
const { naoEncontrado, conflito, responderErro } = require("../utils/erros");
const { idDaUrl, numero, hoje } = require("../utils/validacao");
const { responsavel } = require("../utils/regras");

async function descartarLote(req, resp) {
    try {
        const id = idDaUrl(req);
        const quantidade = await emTransacao(async request => {
            const lote = await loteModel.buscarPorId(request, id);
            if (!lote) throw naoEncontrado("Lote não encontrado. Atualize a página.");
            if (!lote.Validade || lote.Validade >= hoje()) throw conflito("Este lote ainda está dentro da validade.");
            const qtd = numero(lote.Quantidade) ?? 0;
            if (qtd <= 0) throw conflito("Este lote já está sem saldo.");

            const idMov = await movimentacaoModel.criar(request, "Descarte", null, responsavel(req.body.responsavel));
            await movimentacaoModel.registrarLote(request, idMov, id, qtd);
            await loteModel.zerarDescartado(request, id);
            return qtd;
        });
        resp.json({ quantidade });
    } catch (error) {
        responderErro(resp, "descartar o lote", error);
    }
}

module.exports = { descartarLote };
