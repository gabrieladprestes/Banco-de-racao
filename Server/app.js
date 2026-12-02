// Monta a API (Express): middlewares, documentação e rotas.
// Fica separado do server.js para os testes poderem usar o app sem abrir uma porta.
//
// Arquitetura MVC:
//   routes/       -> qual URL chama qual controller
//   controllers/  -> valida o que chegou, aplica as regras e monta a resposta (a "View" da API é o JSON)
//   models/       -> todo o SQL (acesso ao banco)
//   middlewares/  -> API Key e upload de fotos
//   utils/        -> validações, regras e erros (funções puras, com testes)
require("./config/database"); // carrega o .env (UPLOAD_DIR, API_KEY...) antes dos middlewares
const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const { exigirApiKey } = require("./middlewares/apiKey");
const { pastaUploads } = require("./middlewares/upload");
const documentacao = require("./docs/swagger");

const app = express();
app.use(cors());
app.use(express.json());

// Públicos (sem chave): fotos dos pets, documentação e página inicial
app.use("/img", express.static(pastaUploads));
app.get("/api-docs.json", (req, resp) => resp.json(documentacao));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(documentacao, { customSiteTitle: "API Banco de Ração" }));
app.get("/", (req, resp) => resp.json({ api: "Banco de Ração", documentacao: "/api-docs" }));

// Daqui para baixo, todas as rotas exigem a chave (x-api-key)
app.use(exigirApiKey);
app.use("/", require("./routes/siteRoutes"));
app.use("/admin", require("./routes/adminRoutes"));

// Rota que não existe
app.use((req, resp) => resp.status(404).json({ erro: `Rota não encontrada: ${req.method} ${req.path}` }));

// Erro não tratado (ex.: JSON malformado no corpo da requisição)
// eslint-disable-next-line no-unused-vars
app.use((error, req, resp, next) => {
    const status = error.status || error.statusCode || 500;
    if (status >= 500) console.error("Erro não tratado:", error.message);
    resp.status(status).json({ erro: status === 400 ? "Requisição inválida." : "Erro interno no servidor.", detalhe: error.message });
});

module.exports = app;
