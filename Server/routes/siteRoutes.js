// Rotas usadas pelas páginas públicas do site (Projeto/app/(site))
const express = require("express");
const { upload } = require("../middlewares/upload");
const historicoController = require("../controllers/historicoController");
const reciboController = require("../controllers/reciboController");
const agendamentoController = require("../controllers/agendamentoController");
const animalController = require("../controllers/animalController");

const router = express.Router();

router.get("/retirada", historicoController.listarRetiradas);
router.get("/doacao", historicoController.listarDoacoes);
router.get("/recibo/:id", reciboController.buscar);
router.post("/agendarDoacao", agendamentoController.agendarDoacao);
router.post("/agendarRetirada", agendamentoController.agendarRetirada);
router.post("/cadastrarPet", upload.single("foto"), animalController.cadastrarDoSite);

module.exports = router;
