// Controller do histórico do site: GET /retirada e GET /doacao
const { semTransacao } = require("../config/database");
const historicoModel = require("../models/historicoModel");

function listar(tipo, plural) {
    return async (req, resp) => {
        try {
            const request = await semTransacao();
            resp.json(await historicoModel.listarPorTipo(request, tipo));
        } catch (error) {
            console.error(`Erro ao listar ${plural}: `, error.message);
            resp.status(500).json({ erro: `Não foi possível carregar as ${plural}.`, detalhe: error.message });
        }
    };
}

module.exports = {
    listarRetiradas: listar("Retirada", "retiradas"),
    listarDoacoes: listar("Doacao", "doações"),
};
