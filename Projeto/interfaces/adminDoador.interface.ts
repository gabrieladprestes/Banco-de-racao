// Doação resumida mostrada na ficha do doador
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
    tipoPessoa: TipoPessoa;     // PF = CPF, PJ = CNPJ
    cpfCnpj: string;
    telefone: string;
    endereco: string;
    email?: string;
    cep?: string;
    foto?: string;
    historicoDoacoes: IAdminDoadorDoacao[];
}

// Formulário do cadastro (Consulta de Doadores)
export interface IAdminDoadorForm {
    tipoPessoa: TipoPessoa;
    documento: string;          // CPF ou CNPJ, conforme o tipo
    nome: string;
    telefone: string;
    email: string;
    cep: string;
}
