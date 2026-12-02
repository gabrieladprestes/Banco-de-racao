// Controller da tela Atendimento (Admin): receber doação, entregar retirada e doação no balcão
const { emTransacao } = require("../config/database");
const agendamentoModel = require("../models/agendamentoModel");
const loteModel = require("../models/loteModel");
const movimentacaoModel = require("../models/movimentacaoModel");
const pessoaModel = require("../models/pessoaModel");
const { invalido, naoEncontrado, responderErro } = require("../utils/erros");
const { idDaUrl, data, texto, quantidadePositiva, somenteDigitos, numero, hoje, formatarCpf, formatarCnpj } = require("../utils/validacao");
const { loteInterno, idDoLoteInterno, codigoAgendamento, responsavel } = require("../utils/regras");
const { produtoPorCodigo, buscarAgendamento, exigirStatus } = require("./ajudantes");

// Itens recebidos (doação): confere tudo antes de gravar
async function conferirItensRecebidos(request, itens) {
    if (!Array.isArray(itens) || itens.length === 0) throw invalido("Inclua ao menos um item no recebimento.");
    const conferidos = [];
    for (const item of itens) {
        if (!item.codigoProduto) throw invalido("Escolha o produto de todos os itens.");
        const produto = await produtoPorCodigo(request, item.codigoProduto);
        conferidos.push({
            produto,
            loteFabricante: texto(item.loteFabricante, "o lote do fabricante", 20)?.toUpperCase() ?? null,
            validade: data(item.validade, `A validade de ${produto.Nome}`, true),
            quantidade: quantidadePositiva(item.quantidade, produto.Nome),
        });
    }
    return conferidos;
}

// Entrada nos lotes: mesmo lote do fabricante + mesma validade soma no lote existente;
// sem lote do fabricante (ou lote diferente) cria um lote novo
async function darEntrada(request, idMov, conferidos) {
    const usados = [];
    for (const item of conferidos) {
        let idLote = null;
        let novo = true;
        if (item.loteFabricante) {
            idLote = await loteModel.buscarIgual(request, item.produto.Id_produto, item.loteFabricante, item.validade);
        }
        if (idLote) {
            novo = false;
            await loteModel.somarQuantidade(request, idLote, item.quantidade);
        } else {
            idLote = await loteModel.inserir(request, {
                idProduto: item.produto.Id_produto, loteFabricante: item.loteFabricante,
                validade: item.validade, quantidade: item.quantidade,
            });
        }
        await movimentacaoModel.registrarLote(request, idMov, idLote, item.quantidade);
        usados.push({ nome: item.produto.Nome, lote: loteInterno(item.produto.Tipo, idLote), novo });
    }
    return usados;
}

async function receber(req, resp) {
    try {
        const id = idDaUrl(req);
        const lotes = await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (a.retirada) throw invalido("Este agendamento é de retirada.");
            exigirStatus(a, ["aprovado"], "Esta doação não está mais aguardando recebimento.");
            const conferidos = await conferirItensRecebidos(request, req.body.itens);

            const idMov = await movimentacaoModel.criar(request, "Doacao", id, responsavel(req.body.responsavel));
            const usados = await darEntrada(request, idMov, conferidos);
            await agendamentoModel.mudarStatus(request, id, "recebido", texto(req.body.observacao, "a observação", 200));
            return usados;
        });
        resp.json({ lotes });
    } catch (error) {
        responderErro(resp, "registrar o recebimento", error);
    }
}

// Doação sem agendamento (no balcão): cria o agendamento já recebido
async function doacaoBalcao(req, resp) {
    try {
        const resultado = await emTransacao(async request => {
            let idUsuario = null;
            let naoCadastrado = { nome: null, documento: null, telefone: null };
            if (req.body.doadorId) {
                idUsuario = Number(req.body.doadorId);
                if (!(await pessoaModel.usuarioExiste(request, idUsuario))) throw naoEncontrado("Doador não encontrado. Atualize a página.");
            } else {
                const d = req.body.naoCadastrado ?? {};
                const doc = somenteDigitos(d.documento);
                if (doc.length !== 11 && doc.length !== 14) throw invalido("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.");
                naoCadastrado = {
                    nome: texto(d.nome, "o nome de quem está doando", 100, true),
                    documento: doc.length === 11 ? formatarCpf(doc) : formatarCnpj(doc),
                    telefone: texto(d.telefone, "o telefone", 15),
                };
            }
            const conferidos = await conferirItensRecebidos(request, req.body.itens);

            const id = await agendamentoModel.inserirBalcao(request, {
                data: hoje(),
                idUsuario,
                observacao: texto(req.body.observacao, "a observação", 200),
                ...naoCadastrado,
            });

            // Itens oferecidos = o que foi recebido (somando o mesmo produto)
            const porProduto = new Map();
            conferidos.forEach(c => porProduto.set(c.produto.Id_produto, (porProduto.get(c.produto.Id_produto) ?? 0) + c.quantidade));
            for (const [idProduto, qtd] of porProduto) {
                await agendamentoModel.inserirItem(request, id, idProduto, qtd);
            }

            const idMov = await movimentacaoModel.criar(request, "Doacao", id, responsavel(req.body.responsavel));
            const lotes = await darEntrada(request, idMov, conferidos);
            return { codigoAgendamento: codigoAgendamento(id, hoje()), lotes };
        });
        resp.status(201).json(resultado);
    } catch (error) {
        responderErro(resp, "registrar a doação", error);
    }
}

// Entrega de retirada: baixa nos lotes escolhidos pelo atendente
async function entregar(req, resp) {
    try {
        const id = idDaUrl(req);
        await emTransacao(async request => {
            const a = await buscarAgendamento(request, id);
            if (!a.retirada) throw invalido("Este agendamento é de doação.");
            exigirStatus(a, ["aprovado"], "Esta retirada não está mais aguardando entrega.");

            const solicitados = await agendamentoModel.itensComProduto(request, id);

            const itens = Array.isArray(req.body.itens) ? req.body.itens : [];
            const baixas = [];
            for (const item of itens) {
                const pedido = solicitados.find(s => s.Codigo === String(item.codigoProduto ?? "").toUpperCase());
                if (!pedido) throw invalido(`O produto ${item.codigoProduto} não faz parte desta retirada.`);
                const lotes = Array.isArray(item.lotes) ? item.lotes : [];
                if (lotes.length === 0) continue;

                const vistos = new Set();
                let total = 0;
                for (const escolhido of lotes) {
                    const idLote = idDoLoteInterno(escolhido.lote);
                    const lote = await loteModel.buscarDoProduto(request, idLote, numero(pedido.Id_produto));
                    if (!lote) throw invalido(`${pedido.Nome}: escolha um lote válido.`);
                    if (vistos.has(idLote)) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} foi escolhido mais de uma vez.`);
                    vistos.add(idLote);
                    if (lote.Validade && lote.Validade < hoje()) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} está vencido.`);
                    const qtd = quantidadePositiva(escolhido.quantidade, `${pedido.Nome} (lote ${escolhido.lote})`);
                    if (qtd > numero(lote.Quantidade)) throw invalido(`${pedido.Nome}: o lote ${escolhido.lote} só tem ${numero(lote.Quantidade)} em estoque.`);
                    total += qtd;
                    baixas.push({ idLote, qtd });
                }
                const solicitado = numero(pedido.Quantidade);
                if (total > solicitado) throw invalido(`${pedido.Nome}: não é possível entregar mais que o solicitado (${solicitado}).`);
                // Não pode usar a reserva de outras retiradas aprovadas
                const limite = await loteModel.disponivel(request, numero(pedido.Id_produto), id);
                if (total > limite) throw invalido(`${pedido.Nome}: só ${limite} podem sair; o restante está reservado para outras retiradas.`);
            }
            if (baixas.length === 0) throw invalido("Nenhuma quantidade para entregar. Para não entregar nada, use Cancelar Entrega.");

            const idMov = await movimentacaoModel.criar(request, "Retirada", id, responsavel(req.body.responsavel));
            for (const b of baixas) {
                await loteModel.baixar(request, b.idLote, b.qtd);
                await movimentacaoModel.registrarLote(request, idMov, b.idLote, b.qtd);
            }
            await agendamentoModel.mudarStatus(request, id, "entregue", texto(req.body.observacao, "a observação", 200));
        });
        resp.json({ ok: true });
    } catch (error) {
        responderErro(resp, "registrar a entrega", error);
    }
}

module.exports = { receber, doacaoBalcao, entregar, conferirItensRecebidos };
