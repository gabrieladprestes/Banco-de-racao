require("./config/database");
const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const { exigirApiKey } = require("./middlewares/apiKey");
const { pastaUploads } = require("./middlewares/upload");
const documentacao = require("./docs/swagger");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/img", express.static(pastaUploads));
app.get("/api-docs.json", (req, resp) => resp.json(documentacao));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(documentacao, { customSiteTitle: "API Banco de Ração" }));
app.get("/", (req, resp) => resp.json({ api: "Banco de Ração", documentacao: "/api-docs" }));

app.use(exigirApiKey);
app.use("/", require("./routes/siteRoutes"));
app.use("/admin", require("./routes/adminRoutes"));

app.use((req, resp) => resp.status(404).json({ erro: `Rota não encontrada: ${req.method} ${req.path}` }));

// eslint-disable-next-line no-unused-vars
app.use((error, req, resp, next) => {
    const status = error.status || error.statusCode || 500;
    if (status >= 500) console.error("Erro não tratado:", error.message);
    resp.status(status).json({ erro: status === 400 ? "Requisição inválida." : "Erro interno no servidor.", detalhe: error.message });
});

module.exports = app;
