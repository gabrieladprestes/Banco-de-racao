import { IAdminCotaProduto } from "./adminAtendimento.interface";

export interface IAdminAgendaItem {
    codigoProduto: string;
    item: string;
    quantidade: number;
    unidade: string;
}

export interface IAdminAgenda {
    id: number;
    codigoAgendamento: string;
    donatario: string;
    cpf: string;
    telefone: string;
    itensSolicitados: IAdminAgendaItem[];
    dataSolicitacao: string;
    dataAgendada: string;
    status: 'pendente' | 'aprovado' | 'recusado';
    observacao?: string;
    cotas: IAdminCotaProduto[];
}
