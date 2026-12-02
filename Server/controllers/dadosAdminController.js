// Controller da leitura geral do Admin: GET /admin/dados
// (produtos, lotes, agendamentos com itens e movimentações, descartes)
const { semTransacao } = require("../config/database");
const dadosAdminModel = require("../models/dadosAdminModel");
const { responderErro } = require("../utils/erros");
const { numero, hoje } = require("../utils/validacao");
const { codigoAgendamento } = require("../utils/regras");

// Monta a resposta a partir das linhas do banco (separado para poder testar sem banco)
function montarDados({ produtos, lotes, agendamentos, itens, movimentos }) {
    const itensPor = new Map();
    itens.forEach(i => {
        const id = numero(i.Id_agendamento);
        if (!itensPor.has(id)) itensPor.set(id, []);
        itensPor.get(id).push({ Id_produto: numero(i.Id_produto), Quantidade: numero(i.Quantidade) });
    });

    // Movimentações agrupadas (uma por recebimento/entrega/descarte, com os lotes)
    const movPor = new Map();
    movimentos.forEach(m => {
        const id = numero(m.Id_movimentacao);
        if (!movPor.has(id)) {
            movPor.set(id, {
                Id_movimentacao: id, Tipo: m.Tipo, Id_agendamento: numero(m.Id_agendamento),
                Data: m.Data, Responsavel: m.Responsavel, Lotes: [],
            });
        }
        movPor.get(id).Lotes.push({ Id_lote_produto: numero(m.Id_lote_produto), Quantidade: numero(m.Quantidade) });
    });
    const movs = [...movPor.values()];

    return {
        hoje: hoje(),
        produtos: produtos.map(p => ({ ...p, Id_produto: numero(p.Id_produto), Ativo: p.Ativo !== false && p.Ativo !== 0 })),
        lotes: lotes.map(l => ({ ...l, Id_lote_produto: numero(l.Id_lote_produto), Id_produto: numero(l.Id_produto), Quantidade: numero(l.Quantidade) ?? 0 })),
        agendamentos: agendamentos.map(a => {
            const id = numero(a.Id_agendamento);
            return {
                ...a,
                Id_agendamento: id,
                Id_usuario: numero(a.Id_usuario),
                Sem_agendamento: !!a.Sem_agendamento,
                Codigo: codigoAgendamento(id, a.Data_solicitacao || a.Data_agendada),
                Itens: itensPor.get(id) ?? [],
                Movimentacoes: movs.filter(m => m.Id_agendamento === id),
            };
        }),
        descartes: movs.filter(m => m.Tipo === "Descarte"),
    };
}

async function carregar(req, resp) {
    try {
        const linhas = await dadosAdminModel.carregarTudo(await semTransacao());
        resp.json(montarDados(linhas));
    } catch (error) {
        responderErro(resp, "carregar os dados do Admin", error);
    }
}

module.exports = { carregar, montarDados };
