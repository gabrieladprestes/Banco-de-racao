export interface IAdminHistoricoItem {
    codigo: string;
    nome: string;
    tipo: string;
    lote: string;
    loteFabricante?: string;
    quantidade: number;
    unidade: string;
}

export interface IAdminHistoricoRetirada {
    id: number;
    codigoAgendamento: string;
    donatario: string;
    cpf: string;
    itens: IAdminHistoricoItem[];
    dataRetirada: string;
    responsavel: string;
}
