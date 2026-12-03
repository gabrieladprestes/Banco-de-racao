const express = require("express");
const dadosAdminController = require("../controllers/dadosAdminController");
const donatarioController = require("../controllers/donatarioController");
const doadorController = require("../controllers/doadorController");
const animalController = require("../controllers/animalController");
const produtoController = require("../controllers/produtoController");
const estoqueController = require("../controllers/estoqueController");
const gestaoAgendamentoController = require("../controllers/gestaoAgendamentoController");
const atendimentoController = require("../controllers/atendimentoController");

const router = express.Router();

router.get("/dados", dadosAdminController.carregar);

router.get("/donatarios", donatarioController.listar);
router.post("/donatarios", donatarioController.criar);
router.put("/donatarios/:id", donatarioController.atualizar);
router.delete("/donatarios/:id", donatarioController.excluir);
router.post("/donatarios/:id/animais", animalController.criarDoDonatario);
router.put("/animais/:id", animalController.atualizar);
router.delete("/animais/:id", animalController.excluir);

router.get("/doadores", doadorController.listar);
router.post("/doadores", doadorController.criar);
router.put("/doadores/:id", doadorController.atualizar);
router.delete("/doadores/:id", doadorController.excluir);

router.post("/produtos", produtoController.criar);
router.put("/produtos/:id", produtoController.atualizar);
router.put("/produtos/:id/situacao", produtoController.alterarSituacao);
router.post("/lotes/:id/descarte", estoqueController.descartarLote);

router.put("/agendamentos/:id/aprovar", gestaoAgendamentoController.aprovar);
router.put("/agendamentos/:id/recusar", gestaoAgendamentoController.recusar);
router.put("/agendamentos/:id/reabrir", gestaoAgendamentoController.reabrir);
router.put("/agendamentos/:id/cancelar", gestaoAgendamentoController.cancelar);

router.post("/agendamentos/:id/receber", atendimentoController.receber);
router.post("/agendamentos/:id/entregar", atendimentoController.entregar);
router.post("/doacoes/balcao", atendimentoController.doacaoBalcao);

module.exports = router;
