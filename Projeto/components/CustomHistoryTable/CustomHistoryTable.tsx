import styles from "./CustomHistoryTable.module.css";
import { IHistoryTableTitle } from "@/interfaces/historyTableTitle.interface";
import { IHistoryTableData } from "@/interfaces/historyTableData.interface";
import { formatarData } from "@/utils/dateUtils";
import { dataDoBanco } from "@/services/api";

interface CustomHistoryTableProps {
    tableTitle: string;
    columnsTitle: IHistoryTableTitle[];
    columnsData: IHistoryTableData[];
    reciboLink: string;      // página do recibo (ex.: "../ReciboDoacao"); recebe ?id=<agendamento>
    mensagemVazia: string;   // texto mostrado quando não há linhas (carregando, erro, sem resultados...)
}

// "2026-11-15T00:00:00.000Z" -> "15/11/2026"; vazio quando não há data
const exibirData = (data: string | null) => (data ? formatarData(dataDoBanco(data)) : "");

export const CustomHistoryTable = (props: CustomHistoryTableProps) => {
    return(
        <>
            <h5 className={styles.table_title} >{props.tableTitle}</h5>
            <div className={styles.table_container} >
                <div className={styles.table_scroll} >
                    <table className={styles.table} >
                        <thead>
                            {props.columnsTitle.map((title) => {
                                return(
                                    <tr key={title.id} >
                                        <th>{title.column1}</th>
                                        <th>{title.column2}</th>
                                        <th>{title.column3}</th>
                                        <th>{title.column4}</th>
                                        <th>{title.column5}</th>
                                        <th>{title.column6}</th>
                                        <th>&nbsp;</th>
                                    </tr>
                                )
                            })}
                        </thead>
                        <tbody>
                            <tr className={styles.spacing_row} >
                                <td colSpan={7} ></td>
                            </tr>
                            {props.columnsData.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className={styles.empty_row} >{props.mensagemVazia}</td>
                                </tr>
                            ) : (
                                props.columnsData.map((data, index) => (
                                    // Um agendamento pode ter mais de um lote, então a chave junta os dois
                                    <tr key={`${data.Id_agendamento}-${data.Id_lote_produto ?? index}`} >
                                        <td>{data.Categoria ?? ""}</td>
                                        <td>{exibirData(data.Data_agendada)}</td>
                                        <td>{exibirData(data.Validade)}</td>
                                        <td>{data.Lote ?? ""}</td>
                                        <td>{data.Quantidade ?? ""}</td>
                                        <td>Nenhuma</td>
                                        <td><a href={`${props.reciboLink}?id=${data.Id_agendamento}`} className={styles.table_btn} >Ver Recibo</a></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    )
}
