import Recibo from "./Recibo";
import styles from "./Recibo.module.css";
import { SITE_API_URL, cabecalhosApi, dataDoBanco } from "@/services/api";
import { formatarData } from "@/utils/dateUtils";
import { IReciboItem, IReciboServidor } from "@/interfaces/recibo.interface";

interface ReciboAgendamentoProps {
    id?: string;                     // Id_agendamento vindo do histórico (?id=)
    tipo: "Doacao" | "Retirada";
}

const TITULOS = { Doacao: "Doação", Retirada: "Produto Retirado" };
const HISTORICOS = { Doacao: "../HistoricoDoacoes", Retirada: "../HistoricoRetiradas" };

// Busca o recibo no servidor (GET /recibo/:id?tipo=...) e monta o componente Recibo.
// Roda no servidor do Next (Server Component), então não precisa de useEffect.
export default async function ReciboAgendamento({ id, tipo }: ReciboAgendamentoProps) {
    let recibo: IReciboServidor | null = null;
    let erro = "Nenhum recibo selecionado. Abra o recibo pelo histórico.";

    if (id) {
        try {
            const resp = await fetch(`${SITE_API_URL}/recibo/${encodeURIComponent(id)}?tipo=${tipo}`, { cache: "no-store", headers: cabecalhosApi() });
            const data = await resp.json().catch(() => null);

            if (resp.ok && data) {
                recibo = data;
            } else {
                erro = data?.erro ?? "Não foi possível carregar o recibo.";
            }
        } catch {
            erro = "Não foi possível conectar ao servidor. Verifique se ele está rodando.";
        }
    }

    if (!recibo) {
        return (
            <section className={styles.content}>
                <div className={styles.bloco_recibo}>
                    <p className={styles.mensagem}>
                        {erro}
                        <br />
                        <a href={HISTORICOS[tipo]}>Voltar para o histórico</a>
                    </p>
                </div>
            </section>
        );
    }

    const itens: IReciboItem[] = recibo.Itens.map((item) => {
        // O Alteracoes_admin.sql já junta o peso ao nome ("Ração Média 5kg"): só acrescenta se ainda não estiver lá
        const nome = item.Produto ?? "";
        const pesoNoNome = item.Peso && nome.toLowerCase().includes(item.Peso.toLowerCase());
        const produto = [nome, pesoNoNome ? null : item.Peso].filter(Boolean).join(" ");
        return {
            codigoItem: String(item.Id_produto),
            quantidade: item.Quantidade === null ? "" : String(item.Quantidade),
            descricao: item.Categoria ? `${produto} (${item.Categoria})` : produto,
            lote: item.Lote ?? "",
        };
    });

    return (
        <Recibo
            tipodoacao={TITULOS[tipo]}
            numero={String(recibo.Id_agendamento).padStart(3, "0")}
            nome={recibo.Nome ?? ""}
            documento={recibo.Documento ?? ""}
            itens={itens}
            data={recibo.Data_agendada ? formatarData(dataDoBanco(recibo.Data_agendada)) : ""}
        />
    );
}
