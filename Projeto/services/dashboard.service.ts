import { carregarDados, dadosDoadorDe, donatarioDe, nomeProdutoDe } from "./dados";
import { dataRelativa, getTodayDate } from "../utils/dateUtils";
import { disponivelParaLiberar, statusValidade } from "../utils/estoqueUtils";

// Lê os mesmos dados das outras telas (banco ou mocks), então reflete o que foi feito.

export interface IAdminCompromisso {
    chave: string;
    data: string;
    tipo: "Retirada" | "Doação";
    codigo: string;
    nome: string;
    itens: string;
    href: string;
    atrasado: boolean;
}

export interface IAdminResumoDashboard {
    disponivelKg: number;
    disponivelUn: number;
    produtosComSaldo: number;
    lotesVencendo: number;
    lotesVencidosComSaldo: number;
    saldoVencido: number;
    retiradasPendentes: number;
    doacoesAReceber: number;
    agenda: IAdminCompromisso[];
}

export async function buscarResumoDashboard(): Promise<IAdminResumoDashboard> {
    const dados = await carregarDados();
    const nomeProduto = (codigo: string) => nomeProdutoDe(dados, codigo);
    const hoje = getTodayDate();
    const daquiSeteDias = dataRelativa(7);

    // Estoque disponível, separado por unidade de medida
    let disponivelKg = 0;
    let disponivelUn = 0;
    let produtosComSaldo = 0;
    for (const produto of dados.estoque) {
        const disponivel = disponivelParaLiberar(produto.lotes);
        if (produto.unidade === "kg") disponivelKg += disponivel;
        else if (produto.unidade === "g") disponivelKg += disponivel / 1000; // petiscos (em gramas) entram no total em kg
        else disponivelUn += disponivel;
        if (disponivel > 0) produtosComSaldo++;
    }
    disponivelKg = Math.round(disponivelKg * 10) / 10;

    // Validade dos lotes que ainda têm saldo
    const lotes = dados.estoque.flatMap(e => e.lotes).filter(l => l.saldoEstoque > 0);
    const vencidos = lotes.filter(l => statusValidade(l.validade) === "vencido");

    // Agenda: retiradas e doações aprovadas, atrasadas ou dos próximos 7 dias
    const retiradas: IAdminCompromisso[] = dados.solicitacoesRetirada
        .filter(s => s.status === "aprovado" && s.dataAgendada <= daquiSeteDias)
        .map(s => ({
            chave: `r-${s.id}`,
            data: s.dataAgendada,
            tipo: "Retirada",
            codigo: s.codigoAgendamento,
            nome: donatarioDe(dados, s.donatarioId).nome,
            itens: s.itens.map(i => `${nomeProduto(i.codigoProduto)} (${i.quantidade})`).join(", "),
            href: "/Admin/Atendimento?aba=retirada",
            atrasado: s.dataAgendada < hoje,
        }));
    const doacoes: IAdminCompromisso[] = dados.solicitacoesDoacao
        .filter(s => s.status === "aprovado" && s.dataProposta <= daquiSeteDias)
        .map(s => ({
            chave: `d-${s.id}`,
            data: s.dataProposta,
            tipo: "Doação",
            codigo: s.codigoAgendamento,
            nome: dadosDoadorDe(dados, s).nome,
            itens: `${nomeProduto(s.codigoProduto)} (${s.quantidade})`,
            href: "/Admin/Atendimento?aba=doacao",
            atrasado: s.dataProposta < hoje,
        }));

    return {
        disponivelKg,
        disponivelUn,
        produtosComSaldo,
        lotesVencendo: lotes.filter(l => statusValidade(l.validade) === "vencendo").length,
        lotesVencidosComSaldo: vencidos.length,
        saldoVencido: vencidos.reduce((acc, l) => acc + l.saldoEstoque, 0),
        retiradasPendentes: dados.solicitacoesRetirada.filter(s => s.status === "pendente").length,
        doacoesAReceber: dados.solicitacoesDoacao.filter(s => s.status === "aprovado").length,
        agenda: [...retiradas, ...doacoes].sort((a, b) => a.data.localeCompare(b.data)),
    };
}
