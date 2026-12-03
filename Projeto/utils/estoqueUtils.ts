import { IAdminEstoqueLote } from "../interfaces/adminEstoque.interface";
import { diasAte } from "./dateUtils";

export type StatusValidade = "vencido" | "vencendo" | "bom";

export function statusValidade(validade: string): StatusValidade {
    const diffDias = diasAte(validade);
    if (diffDias < 0) return "vencido";
    if (diffDias <= 30) return "vencendo";
    return "bom";
}

export function statusGeral(lotes: IAdminEstoqueLote[]): StatusValidade {
    const statuses = lotes.map(l => statusValidade(l.validade));
    if (statuses.includes("vencido")) return "vencido";
    if (statuses.includes("vencendo")) return "vencendo";
    return "bom";
}

export function totalEstoque(lotes: IAdminEstoqueLote[]) {
    return lotes.reduce((acc, l) => acc + l.saldoEstoque, 0);
}

export function totalReservado(lotes: IAdminEstoqueLote[]) {
    return lotes.reduce((acc, l) => acc + l.saldoReservado, 0);
}

export function saldoValido(lotes: IAdminEstoqueLote[]) {
    return lotes
        .filter(l => statusValidade(l.validade) !== "vencido")
        .reduce((acc, l) => acc + l.saldoEstoque, 0);
}

export function disponivelParaLiberar(lotes: IAdminEstoqueLote[]) {
    return lotes
        .filter(l => statusValidade(l.validade) !== "vencido")
        .reduce((acc, l) => acc + Math.max(l.saldoEstoque - l.saldoReservado, 0), 0);
}


export type FiltroSituacao = "ok" | "vencendo" | "vencido" | "sem-estoque";

export interface ISituacaoEstoque {
    semEstoque: boolean;
    lotesVencidos: number;
    saldoVencido: number;
    lotesVencendo: number;
}

export function situacaoEstoque(lotes: IAdminEstoqueLote[]): ISituacaoEstoque {
    const comSaldo = lotes.filter(l => l.saldoEstoque > 0);
    const vencidos = comSaldo.filter(l => statusValidade(l.validade) === "vencido");
    return {
        semEstoque: saldoValido(lotes) === 0,
        lotesVencidos: vencidos.length,
        saldoVencido: vencidos.reduce((acc, l) => acc + l.saldoEstoque, 0),
        lotesVencendo: comSaldo.filter(l => statusValidade(l.validade) === "vencendo").length,
    };
}

export function temSituacao(s: ISituacaoEstoque, filtro: FiltroSituacao) {
    if (filtro === "vencido") return s.lotesVencidos > 0;
    if (filtro === "vencendo") return s.lotesVencendo > 0;
    if (filtro === "sem-estoque") return s.semEstoque;
    return !s.semEstoque && s.lotesVencidos === 0 && s.lotesVencendo === 0;
}

export function textoPrazo(validade: string) {
    const dias = diasAte(validade);
    const d = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
    if (dias < 0) return `venceu há ${d(-dias)}`;
    if (dias === 0) return "vence hoje";
    return `vence em ${d(dias)}`;
}


export const textoLoteFabricante = (lote?: string) => lote?.trim() || "Não informado";

export function lotesParaSaida(lotes: IAdminEstoqueLote[]) {
    return lotes
        .filter(l => statusValidade(l.validade) !== "vencido" && l.saldoEstoque > 0)
        .sort((a, b) => a.validade.localeCompare(b.validade));
}

export function sugerirLotesSaida(lotes: IAdminEstoqueLote[], quantidade: number) {
    const sugestao: { lote: string; quantidade: number }[] = [];
    let falta = quantidade;
    for (const l of lotesParaSaida(lotes)) {
        if (falta <= 0) break;
        const tirar = Math.min(l.saldoEstoque, falta);
        sugestao.push({ lote: l.lote, quantidade: tirar });
        falta -= tirar;
    }
    return sugestao;
}

export function loteCorrespondente(lotes: IAdminEstoqueLote[], loteFabricante: string, validade: string) {
    const fabricante = loteFabricante.trim().toUpperCase();
    if (!fabricante || !validade) return undefined;
    return lotes.find(l => (l.loteFabricante ?? "").toUpperCase() === fabricante && l.validade === validade);
}

const PREFIXO_POR_TIPO: Record<string, string> = { "Ração": "L", "Medicamento": "M", "Petisco": "P" };
export const prefixoLote = (tipo: string) => PREFIXO_POR_TIPO[tipo] ?? "O";

export function distribuirReserva(lotes: IAdminEstoqueLote[], total: number) {
    let falta = total;
    const ordem = [...lotes].sort((a, b) => a.validade.localeCompare(b.validade));
    for (const lote of ordem) {
        const pode = statusValidade(lote.validade) === "vencido" ? 0 : Math.min(lote.saldoEstoque, falta);
        lote.saldoReservado = pode;
        falta -= pode;
    }
}
