"use client";

import { CustomPaddingContainer } from "@/components/CustomPaddingContainer/CustomPaddingContainer";
import { CustomFilter } from "@/components/CustomFilter/CustomFilter";
import { CustomHistoryTable } from "@/components/CustomHistoryTable/CustomHistoryTable";
import { IHistoryTableTitle } from "@/interfaces/historyTableTitle.interface";
import { IHistoryTableData } from "@/interfaces/historyTableData.interface";
import { IHistoryFilter } from "@/interfaces/historyFilter.interface";
import { SITE_API_URL } from "@/services/api";
import { buscarHistorico, categoriasDoHistorico, contarFiltrosAtivos, filtrarHistorico, filtroVazio } from "@/utils/historicoUtils";
import { useState, useEffect } from "react";

export default function HistoricoDoacoes() {
    const [dadosTabela, setDadosTabela] = useState<IHistoryTableData[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [filtro, setFiltro] = useState<IHistoryFilter>(filtroVazio);
    const url: string = SITE_API_URL;

    useEffect(() => {
        let ativo = true; // evita atualizar a tela se o usuário já saiu da página

        buscarHistorico(url + "/doacao", "Não foi possível carregar o histórico de doações.")
            .then((resultado) => {
                if (!ativo) return;
                setDadosTabela(resultado.dados);
                setErro(resultado.erro);
                setCarregando(false);
            });

        return () => { ativo = false; };
    }, [url]);

    const titulosTabela: IHistoryTableTitle[] = [
        {
            id: 1,
            column1: "Tipo de Produto",
            column2: "Data da Doação",
            column3: "Validade",
            column4: "Lote",
            column5: "Quantidade",
            column6: "Observações"
        }]

    const dadosFiltrados = filtrarHistorico(dadosTabela, filtro);

    let mensagemVazia = "Nenhuma doação encontrada.";
    if (carregando) mensagemVazia = "Carregando...";
    else if (erro) mensagemVazia = erro;
    else if (contarFiltrosAtivos(filtro) > 0) mensagemVazia = "Nenhuma doação encontrada com esses filtros.";

    return (
        <CustomPaddingContainer>
            <CustomFilter
                categorias={categoriasDoHistorico(dadosTabela)}
                filtroAtual={filtro}
                onAplicar={setFiltro}
            />
            <CustomHistoryTable
                tableTitle="Doações Realizadas"
                columnsTitle={titulosTabela}
                columnsData={dadosFiltrados}
                reciboLink="../ReciboDoacao"
                mensagemVazia={mensagemVazia}
            />
        </CustomPaddingContainer>
    )
}
