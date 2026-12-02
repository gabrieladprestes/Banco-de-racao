// Controller do recibo do site: GET /recibo/:id?tipo=Doacao|Retirada
const { semTransacao } = require("../config/database");
const reciboModel = require("../models/reciboModel");

async function buscar(req, resp) {
    try {
        const tipo = req.query.tipo === "Retirada" ? "Retirada" : "Doacao";
        const id = Number(req.params.id);

        if (!Number.isInteger(id)) {
            return resp.status(400).json({ erro: "Código do recibo inválido." });
        }

        const request = await semTransacao();
        const linhas = await reciboModel.buscarItens(request, id, tipo);
        if (linhas.length === 0) {
            return resp.status(404).json({ erro: "Recibo não encontrado." });
        }

        const primeira = linhas[0];
        const pessoa = primeira.Nome === null
            ? await reciboModel.buscarDoadorSemCadastro(request, id)
            : { Nome: primeira.Nome, Documento: primeira.CPF ?? primeira.CNPJ ?? null };

        resp.json({
            Id_agendamento: Number(primeira.Id_agendamento),
            Tipo: primeira.Tipo,
            Data_agendada: primeira.Data_agendada,
            Nome: pessoa.Nome,
            Documento: pessoa.Documento,
            Itens: linhas.map(l => ({
                Id_produto: Number(l.Id_produto),
                Produto: l.Produto,
                Peso: l.Peso,
                Categoria: l.Categoria,
                Lote: l.Lote,
                Quantidade: l.Quantidade === null ? null : Number(l.Quantidade),
            })),
        });
    } catch (error) {
        console.error("Erro ao carregar recibo: ", error.message);
        resp.status(500).json({ erro: "Não foi possível carregar o recibo.", detalhe: error.message });
    }
}

module.exports = { buscar };
