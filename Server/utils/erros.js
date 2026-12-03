class ErroRequisicao extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}

const invalido = mensagem => new ErroRequisicao(400, mensagem);
const naoEncontrado = mensagem => new ErroRequisicao(404, mensagem);
const conflito = mensagem => new ErroRequisicao(409, mensagem);

function responderErro(resp, contexto, error) {
    if (error instanceof ErroRequisicao) {
        return resp.status(error.status).json({ erro: error.message });
    }
    console.error(`Erro em ${contexto}:`, error.message);
    resp.status(500).json({ erro: `Não foi possível ${contexto}.`, detalhe: error.message });
}

module.exports = { ErroRequisicao, invalido, naoEncontrado, conflito, responderErro };
