import styles from "./Recibo.module.css";
import { IReciboItem } from "@/interfaces/recibo.interface";

// Campos que o banco ainda não guarda podem ficar vazios ("")
type ReciboProps = {
  tipodoacao: string;
  numero: string;
  nome: string;
  documento: string;
  orgao?: string;
  rua?: string;
  cidade?: string;
  numeroEndereco?: string;
  cnpj?: string;
  itens: IReciboItem[];
  data: string;
  hora?: string;
};

export default function Recibo({
  tipodoacao,
  numero,
  nome,
  documento,
  orgao = "",
  rua = "",
  cidade = "",
  numeroEndereco = "",
  cnpj = "",
  itens,
  data,
  hora = "",
}: ReciboProps) {
  const dadosPessoa = [
    { rotulo: "Nome", valor: nome },
    { rotulo: "CPF/CNPJ", valor: documento },
    { rotulo: "Órgão emissor", valor: orgao },
    { rotulo: "Rua", valor: rua },
    { rotulo: "Nº", valor: numeroEndereco },
    { rotulo: "Cidade", valor: cidade },
    { rotulo: "CNPJ", valor: cnpj },
  ];

  return (
    <section className={styles.content}>
      <div className={styles.bloco_recibo}>
        <div className={styles.cabecalho_rec}>
          <h1>Recibo de {tipodoacao}</h1>
          <h6>Nº {numero}</h6>
        </div>

        <dl className={styles.dados_pessoa}>
          {dadosPessoa.map((campo) => (
            <div key={campo.rotulo} className={styles.campo}>
              <dt>{campo.rotulo}:</dt>
              <dd>{campo.valor}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.tabela_scroll}>
          <table className={styles.recibo_tbl}>
            <thead>
              <tr>
                <th>Código item</th>
                <th>Quantidade</th>
                <th>Descrição</th>
                <th>Lote</th>
                <th>Data</th>
                <th>Hora</th>
              </tr>
            </thead>

            <tbody>
              {itens.map((item, index) => (
                <tr key={`${item.codigoItem}-${item.lote}-${index}`}>
                  <td>{item.codigoItem}</td>
                  <td>{item.quantidade}</td>
                  <td>{item.descricao}</td>
                  <td>{item.lote}</td>
                  <td>{data}</td>
                  <td>{hora}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.linha_botaorec}>
          <button className={styles.button_recibo}>
            Imprimir
          </button>

          <button className={styles.button_recibo}>
            Exportar
          </button>
        </div>
      </div>
    </section>
  );
}
