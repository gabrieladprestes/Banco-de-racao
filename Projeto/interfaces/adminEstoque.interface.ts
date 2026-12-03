export interface IAdminEstoqueLote {
    lote: string;
    loteFabricante?: string;
    saldoEstoque: number;
    saldoReservado: number;
    validade: string;
    descartadoEm?: string;
}

export interface IAdminEstoque {
    id: number;
    codigo: string;
    nome: string;
    tipo: string;
    unidade: string;
    lotes: IAdminEstoqueLote[];
}
