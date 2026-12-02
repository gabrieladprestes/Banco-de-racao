// Controller dos agendamentos feitos pelo site: POST /agendarDoacao e POST /agendarRetirada
const { semTransacao } = require("../config/database");
const agendamentoModel = require("../models/agendamentoModel");
const { ID_USUARIO_FIXO } = require("../utils/regras");

function agendar(tipo) {
    return async (req, resp) => {
        try {
            const { dataAgendada } = req.body;
            const request = await semTransacao();
            const idAgendamento = await agendamentoModel.criar(request, dataAgendada, tipo, ID_USUARIO_FIXO);
            resp.status(201).json({ "MS": "OK", Id_agendamento: idAgendamento });
        } catch (e) {
            console.error("Erro ao realizar agendamento: ", e.message);
            resp.status(500).json({ error: e.message });
        }
    };
}

module.exports = {
    agendarDoacao: agendar("Doacao"),
    agendarRetirada: agendar("Retirada"),
};
