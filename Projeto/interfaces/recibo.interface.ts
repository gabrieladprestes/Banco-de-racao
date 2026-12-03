export interface IReciboItem {
    codigoItem: string;
    quantidade: string;
    descricao: string;
    lote: string;
}

export interface IReciboServidor {
    Id_agendamento: number;
    Tipo: string;
    Data_agendada: string | null;
    Nome: string | null;
    Documento: string | null;
    Itens: {
        Id_produto: number;
        Produto: string | null;
        Peso: string | null;
        Categoria: string | null;
        Lote: string | null;
        Quantidade: number | null;
    }[];
}
