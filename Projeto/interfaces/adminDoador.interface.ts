export interface IAdminDoadorDoacao {
    id: number;
    tipo: string;
    quantidade: number;
    data: string;
}

export type TipoPessoa = "PF" | "PJ";

export interface IAdminDoador {
    id: number;
    nome: string;
    tipoPessoa: TipoPessoa;
    cpfCnpj: string;
    telefone: string;
    endereco: string;
    email?: string;
    cep?: string;
    foto?: string;
    historicoDoacoes: IAdminDoadorDoacao[];
}

export interface IAdminDoadorForm {
    tipoPessoa: TipoPessoa;
    documento: string;
    nome: string;
    telefone: string;
    email: string;
    cep: string;
}
