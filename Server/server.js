// Inicia a API. Na hospedagem (Azure) a porta vem da variável PORT; no PC é 3010.
require("./config/database"); // carrega o .env antes de tudo
const app = require("./app");

const port = process.env.PORT || 3010;

if (!process.env.API_KEY) {
    console.warn("Aviso: variável API_KEY não definida, as rotas estão SEM proteção por chave.");
}

app.listen(port, () => {
    console.log(`Servidor http://localhost:${port}  |  Documentação: http://localhost:${port}/api-docs`);
});
