// Proteção das rotas por chave de API.
// Toda chamada precisa do cabeçalho  x-api-key: <a mesma chave da variável API_KEY do servidor>.
// Sem a variável API_KEY (ex.: no PC de quem está desenvolvendo) a proteção fica desligada.
const crypto = require("crypto");

const CABECALHO = "x-api-key";

// Compara em tempo constante (não dá pistas da chave pelo tempo de resposta)
function chavesIguais(recebida, esperada) {
    const a = Buffer.from(String(recebida ?? ""));
    const b = Buffer.from(String(esperada));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function exigirApiKey(req, resp, next) {
    const esperada = process.env.API_KEY;
    if (!esperada) return next();
    if (chavesIguais(req.get(CABECALHO), esperada)) return next();
    return resp.status(401).json({ erro: `Acesso negado: envie a chave da API no cabeçalho ${CABECALHO}.` });
}

module.exports = { exigirApiKey, chavesIguais, CABECALHO };
