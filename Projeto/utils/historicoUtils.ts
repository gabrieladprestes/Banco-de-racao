import { IHistoryTableData } from "@/interfaces/historyTableData.interface";
import { IHistoryFilter } from "@/interfaces/historyFilter.interface";
import { cabecalhosApi, dataDoBanco } from "@/services/api";

export const filtroVazio: IHistoryFilter = {
    categoria: "",
    data: "",
    validade: "",
    lote: "",
    quantidade: "",
};

export const contarFiltrosAtivos = (filtro: IHistoryFilter) =>
    Object.values(filtro).filter((valor) => valor.trim() !== "").length;

export const categoriasDoHistorico = (dados: IHistoryTableData[]) =>
    [...new Set(dados.map((item) => item.Categoria).filter((c): c is string => !!c))].sort();

export async function buscarHistorico(caminho: string, mensagemErro: string) {
    try {
        const resp = await fetch(caminho, { cache: "no-store", headers: cabecalhosApi() });
        const data = await resp.json().catch(() => null);

        if (!resp.ok || !Array.isArray(data)) {
            return { dados: [] as IHistoryTableData[], erro: (data?.erro as string | undefined) ?? mensagemErro };
        }
        return { dados: data as IHistoryTableData[], erro: null };
    } catch (e) {
        console.log(`erro:${e}`);
        return { dados: [] as IHistoryTableData[], erro: "Não foi possível conectar ao servidor. Verifique se ele está rodando." };
    }
}

export function filtrarHistorico(dados: IHistoryTableData[], filtro: IHistoryFilter) {
    const lote = filtro.lote.trim().toLowerCase();
    const quantidade = filtro.quantidade.trim();

    return dados.filter((item) => {
        if (filtro.categoria && item.Categoria !== filtro.categoria) return false;
        if (filtro.data && dataDoBanco(item.Data_agendada) !== filtro.data) return false;
        if (filtro.validade && dataDoBanco(item.Validade) !== filtro.validade) return false;
        if (lote && !(item.Lote ?? "").toLowerCase().includes(lote)) return false;
        if (quantidade && Number(item.Quantidade) !== Number(quantidade)) return false;
        return true;
    });
}
