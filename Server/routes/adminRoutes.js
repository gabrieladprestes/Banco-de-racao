// Rotas da área Admin (Projeto/app/(private)/Admin), todas com o prefixo /admin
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

// Leitura geral: produtos, lotes, agendamentos (com itens e movimentações)
router.get("/dados", dadosAdminController.carregar);

// Donatários e animais
router.get("/donatarios", donatarioController.listar);
router.post("/donatarios", donatarioController.criar);
router.put("/donatarios/:id", donatarioController.atualizar);
router.delete("/donatarios/:id", donatarioController.excluir);
router.post("/donatarios/:id/animais", animalController.criarDoDonatario);
router.put("/animais/:id", animalController.atualizar);
router.delete("/animais/:id", animalController.excluir);

// Doadores
router.get("/doadores", doadorController.listar);
router.post("/doadores", doadorController.criar);
router.put("/doadores/:id", doadorController.atualizar);
router.delete("/doadores/:id", doadorController.excluir);

// Produtos e estoque
router.post("/produtos", produtoController.criar);
router.put("/produtos/:id", produtoController.atualizar);
router.put("/produtos/:id/situacao", produtoController.alterarSituacao);
router.post("/lotes/:id/descarte", estoqueController.descartarLote);

// Gerenciar Agendas
router.put("/agendamentos/:id/aprovar", gestaoAgendamentoController.aprovar);
router.put("/agendamentos/:id/recusar", gestaoAgendamentoController.recusar);
router.put("/agendamentos/:id/reabrir", gestaoAgendamentoController.reabrir);
router.put("/agendamentos/:id/cancelar", gestaoAgendamentoController.cancelar);

// Atendimento
router.post("/agendamentos/:id/receber", atendimentoController.receber);
router.post("/agendamentos/:id/entregar", atendimentoController.entregar);
router.post("/doacoes/balcao", atendimentoController.doacaoBalcao);

module.exports = router;
