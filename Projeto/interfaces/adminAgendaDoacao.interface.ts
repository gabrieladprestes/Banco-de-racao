export interface IAdminAgendaDoacao {
    id: number;
    doador: string;
    cpfCnpj: string;
    telefone: string;
    item: string;
    quantidade: number;
    unidade: string;
    dataProposta: string;
    status: 'pendente' | 'aprovado' | 'recusado';
    codigoAgendamento?: string;
    observacao?: string;
}
