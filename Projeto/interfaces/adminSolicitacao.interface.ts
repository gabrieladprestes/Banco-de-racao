export interface IAdminSolicitacaoItem {
    codigoProduto: string;
    quantidade: number;
}

export interface IAdminSolicitacaoRetirada {
    id: number;
    codigoAgendamento: string;
    donatarioId: number;
    itens: IAdminSolicitacaoItem[];
    dataSolicitacao: string;
    dataAgendada: string;
    status: 'pendente' | 'aprovado' | 'recusado' | 'entregue' | 'cancelado';
    observacao?: string;
}

export interface IAdminDoadorNaoCadastrado {
    nome: string;
    documento: string;
    telefone?: string;
}

export interface IAdminSolicitacaoDoacao {
    id: number;
    codigoAgendamento: string;
    doadorId?: number;
    doadorNaoCadastrado?: IAdminDoadorNaoCadastrado;
    semAgendamento?: boolean;
    codigoProduto: string;
    quantidade: number;
    dataProposta: string;
    status: 'pendente' | 'aprovado' | 'recusado' | 'recebido';
    observacao?: string;
}

export interface IAdminItemRecebido {
    codigoProduto: string;
    loteFabricante: string;
    validade: string;
    quantidade: number;
}

export interface IAdminLoteEntregue {
    lote: string;
    quantidade: number;
}

export interface IAdminItemEntregue {
    codigoProduto: string;
    lotes: IAdminLoteEntregue[];
}

export interface IAdminDoadorCadastro {
    id: number;
    nome: string;
    cpfCnpj: string;
    telefone: string;
    endereco: string;
    email?: string;
    cep?: string;
}
