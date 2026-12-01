// Campos do filtro dos históricos. Vazio ("") = campo não usado no filtro.
export interface IHistoryFilter {
    categoria: string;
    data: string;       // "AAAA-MM-DD"
    validade: string;   // "AAAA-MM-DD"
    lote: string;
    quantidade: string;
}
