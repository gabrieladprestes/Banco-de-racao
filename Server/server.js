require("./config/database");
const app = require("./app");

const port = process.env.PORT || 3010;

if (!process.env.API_KEY) {
    console.warn("Aviso: variável API_KEY não definida, as rotas estão SEM proteção por chave.");
}

app.listen(port, () => {
    console.log(`Servidor http://localhost:${port}  |  Documentação: http://localhost:${port}/api-docs`);
});
