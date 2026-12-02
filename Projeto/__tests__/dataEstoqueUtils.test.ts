// Testes das datas (utils/dateUtils.ts) e das regras de estoque (utils/estoqueUtils.ts).
// O relógio é fixado em 02/12/2026 para os resultados não dependerem do dia em que o teste roda.
import { diasAte, formatarData, getTodayDate, paraISO, parseDataLocal } from "@/utils/dateUtils";
import {
    distribuirReserva, disponivelParaLiberar, loteCorrespondente, prefixoLote, statusValidade, sugerirLotesSaida, textoPrazo,
} from "@/utils/estoqueUtils";
import { IAdminEstoqueLote } from "@/interfaces/adminEstoque.interface";

beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 2, 10, 0, 0)); // 02/12/2026 10h, horário local
});
afterAll(() => jest.useRealTimers());

describe("datas", () => {
    test("paraISO e parseDataLocal usam o horário local", () => {
        expect(paraISO(new Date(2026, 0, 5))).toBe("2026-01-05");
        expect(parseDataLocal("2026-01-05").getDate()).toBe(5);
    });
    test("hoje no formato AAAA-MM-DD", () => {
        expect(getTodayDate()).toBe("2026-12-02");
    });
    test("formatarData não volta um dia por causa do fuso", () => {
        expect(formatarData("2026-03-01")).toBe("01/03/2026");
    });
    test("diasAte conta dias inteiros (negativo = passou)", () => {
        expect(diasAte("2026-12-02")).toBe(0);
        expect(diasAte("2026-12-12")).toBe(10);
        expect(diasAte("2026-11-30")).toBe(-2);
    });
});

const lote = (codigo: string, validade: string, saldo: number, fabricante?: string): IAdminEstoqueLote =>
    ({ lote: codigo, validade, saldoEstoque: saldo, saldoReservado: 0, loteFabricante: fabricante });

describe("validade dos lotes", () => {
    test("vencido, vencendo (até 30 dias) e bom", () => {
        expect(statusValidade("2026-12-01")).toBe("vencido");
        expect(statusValidade("2027-01-01")).toBe("vencendo");
        expect(statusValidade("2027-01-02")).toBe("bom");
    });
    test("texto do prazo", () => {
        expect(textoPrazo("2026-12-02")).toBe("vence hoje");
        expect(textoPrazo("2026-12-03")).toBe("vence em 1 dia");
        expect(textoPrazo("2026-11-29")).toBe("venceu há 3 dias");
    });
});

describe("saída de estoque", () => {
    const lotes = [
        lote("L003", "2027-05-01", 10),
        lote("L001", "2026-11-01", 50),   // vencido: nunca sai
        lote("L002", "2026-12-20", 4),    // vence primeiro
    ];

    test("sugere começar pelo lote que vence primeiro, pulando vencidos", () => {
        expect(sugerirLotesSaida(lotes, 6)).toEqual([{ lote: "L002", quantidade: 4 }, { lote: "L003", quantidade: 2 }]);
    });
    test("não sugere mais do que existe", () => {
        expect(sugerirLotesSaida(lotes, 100)).toEqual([{ lote: "L002", quantidade: 4 }, { lote: "L003", quantidade: 10 }]);
    });
    test("disponível para liberar desconta a reserva e ignora vencidos", () => {
        const copia = lotes.map(l => ({ ...l }));
        distribuirReserva(copia, 5);
        expect(copia.find(l => l.lote === "L002")!.saldoReservado).toBe(4);
        expect(copia.find(l => l.lote === "L003")!.saldoReservado).toBe(1);
        expect(copia.find(l => l.lote === "L001")!.saldoReservado).toBe(0);
        expect(disponivelParaLiberar(copia)).toBe(9);
    });
});

describe("entrada de estoque", () => {
    const lotes = [lote("L001", "2027-01-10", 5, "PD2409A")];
    test("mesmo lote do fabricante + mesma validade = mesmo lote interno", () => {
        expect(loteCorrespondente(lotes, " pd2409a ", "2027-01-10")?.lote).toBe("L001");
    });
    test("validade diferente ou sem lote do fabricante = lote novo", () => {
        expect(loteCorrespondente(lotes, "PD2409A", "2027-02-10")).toBeUndefined();
        expect(loteCorrespondente(lotes, "", "2027-01-10")).toBeUndefined();
    });
    test("prefixo do lote pelo tipo do produto", () => {
        expect(prefixoLote("Ração")).toBe("L");
        expect(prefixoLote("Medicamento")).toBe("M");
        expect(prefixoLote("Petisco")).toBe("P");
        expect(prefixoLote("Outros")).toBe("O");
    });
});
