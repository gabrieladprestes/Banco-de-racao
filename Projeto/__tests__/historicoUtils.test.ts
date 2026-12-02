// Testes do filtro e da busca do histórico (utils/historicoUtils.ts)
import {
    buscarHistorico, categoriasDoHistorico, contarFiltrosAtivos, filtrarHistorico, filtroVazio,
} from "@/utils/historicoUtils";
import { IHistoryTableData } from "@/interfaces/historyTableData.interface";

const dados: IHistoryTableData[] = [
    { Id_agendamento: 1, Id_lote_produto: 10, Categoria: "Ração seca", Data_agendada: "2026-03-15T00:00:00.000Z", Validade: "2027-01-10T00:00:00.000Z", Lote: "PD2409A", Quantidade: 2 },
    { Id_agendamento: 2, Id_lote_produto: 11, Categoria: "Ração úmida", Data_agendada: "2026-04-01T00:00:00.000Z", Validade: "2026-12-31T00:00:00.000Z", Lote: "WH2410B", Quantidade: 5 },
    { Id_agendamento: 3, Id_lote_produto: null, Categoria: null, Data_agendada: null, Validade: null, Lote: null, Quantidade: null },
];

describe("contarFiltrosAtivos", () => {
    test("filtro vazio tem zero campos ativos", () => {
        expect(contarFiltrosAtivos(filtroVazio)).toBe(0);
    });
    test("conta só os campos preenchidos (espaços não contam)", () => {
        expect(contarFiltrosAtivos({ ...filtroVazio, lote: "pd", quantidade: "  ", categoria: "Ração seca" })).toBe(2);
    });
});

describe("categoriasDoHistorico", () => {
    test("devolve as categorias sem repetir, em ordem e sem vazias", () => {
        expect(categoriasDoHistorico([...dados, dados[0]])).toEqual(["Ração seca", "Ração úmida"]);
    });
});

describe("filtrarHistorico", () => {
    test("filtro vazio devolve tudo", () => {
        expect(filtrarHistorico(dados, filtroVazio)).toHaveLength(3);
    });
    test("por categoria exata", () => {
        expect(filtrarHistorico(dados, { ...filtroVazio, categoria: "Ração úmida" }).map(d => d.Id_agendamento)).toEqual([2]);
    });
    test("por data e validade, comparando só AAAA-MM-DD", () => {
        expect(filtrarHistorico(dados, { ...filtroVazio, data: "2026-03-15" }).map(d => d.Id_agendamento)).toEqual([1]);
        expect(filtrarHistorico(dados, { ...filtroVazio, validade: "2026-12-31" }).map(d => d.Id_agendamento)).toEqual([2]);
    });
    test("por lote: parte do texto, sem diferenciar maiúsculas", () => {
        expect(filtrarHistorico(dados, { ...filtroVazio, lote: " wh24 " }).map(d => d.Id_agendamento)).toEqual([2]);
    });
    test("por quantidade", () => {
        expect(filtrarHistorico(dados, { ...filtroVazio, quantidade: "2" }).map(d => d.Id_agendamento)).toEqual([1]);
    });
    test("vários campos: todos precisam bater", () => {
        expect(filtrarHistorico(dados, { ...filtroVazio, categoria: "Ração seca", quantidade: "5" })).toEqual([]);
    });
});

describe("buscarHistorico", () => {
    const fetchOriginal = global.fetch;
    afterEach(() => {
        global.fetch = fetchOriginal;
        jest.restoreAllMocks();
    });

    const responder = (ok: boolean, corpo: unknown) =>
        jest.fn().mockResolvedValue({ ok, json: () => Promise.resolve(corpo) }) as unknown as typeof fetch;

    test("resposta certa: devolve os dados sem erro", async () => {
        global.fetch = responder(true, dados);
        expect(await buscarHistorico("/retirada", "Erro")).toEqual({ dados, erro: null });
    });
    test("servidor responde erro: lista vazia e a mensagem do servidor", async () => {
        global.fetch = responder(false, { erro: "Banco fora do ar" });
        expect(await buscarHistorico("/retirada", "Erro padrão")).toEqual({ dados: [], erro: "Banco fora do ar" });
    });
    test("resposta que não é lista: usa a mensagem padrão", async () => {
        global.fetch = responder(true, { qualquer: 1 });
        expect(await buscarHistorico("/retirada", "Erro padrão")).toEqual({ dados: [], erro: "Erro padrão" });
    });
    test("servidor desligado: não lança erro", async () => {
        global.fetch = jest.fn().mockRejectedValue(new TypeError("fetch failed")) as unknown as typeof fetch;
        jest.spyOn(console, "log").mockImplementation(() => {});
        const r = await buscarHistorico("/retirada", "Erro");
        expect(r.dados).toEqual([]);
        expect(r.erro).toMatch(/conectar ao servidor/);
    });
});
