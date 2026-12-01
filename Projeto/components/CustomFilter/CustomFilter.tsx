'use client';

import { useState } from "react";
import styles from "./CustomFilter.module.css";
import { getTodayDate } from "@/utils/dateUtils";
import { IHistoryFilter } from "@/interfaces/historyFilter.interface";
import { contarFiltrosAtivos, filtroVazio } from "@/utils/historicoUtils";

interface CustomFilterProps {
    categorias: string[];                          // opções do "Tipo produto"
    filtroAtual: IHistoryFilter;                   // filtro aplicado na tabela
    onAplicar: (filtro: IHistoryFilter) => void;   // chamado ao clicar em Aplicar ou Limpar
}

export const CustomFilter = (props: CustomFilterProps) => {
    const [filtro, setFiltro] = useState(false);
    // O que está sendo digitado no modal; só vai para a tabela ao clicar em "Aplicar"
    const [rascunho, setRascunho] = useState<IHistoryFilter>(props.filtroAtual);
    const today = getTodayDate();
    const ativos = contarFiltrosAtivos(props.filtroAtual);

    function abrir() {
        setRascunho(props.filtroAtual);
        setFiltro(true);
    }

    function alterar(campo: keyof IHistoryFilter, valor: string) {
        setRascunho((atual) => ({ ...atual, [campo]: valor }));
    }

    function aplicar() {
        props.onAplicar(rascunho);
        setFiltro(false);
    }

    function limpar() {
        setRascunho(filtroVazio);
        props.onAplicar(filtroVazio);
        setFiltro(false);
    }

    return(
        <>
            <div className={styles.filter_btn_container}>
                <button className={styles.filter_btn} onClick={abrir} aria-label="Abrir filtros">
                    <span className="material-symbols-rounded">filter_alt</span>
                    {ativos > 0 && <span className={styles.badge}>{ativos}</span>}
                </button>
            </div>

            {filtro && (
                <div className={styles.borrao} onClick={() => setFiltro(false)} >
                    <form
                        className={styles.container_filtro}
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => { e.preventDefault(); aplicar(); }}
                    >
                        <h4>Filtros</h4>
                        <div className={styles.campos}>
                            <div className={styles.side_fields}>
                                <label htmlFor="filtro_tipo">Tipo produto</label>
                                <select
                                    id="filtro_tipo"
                                    value={rascunho.categoria}
                                    onChange={(e) => alterar("categoria", e.target.value)}
                                >
                                    <option value="">Todos</option>
                                    {props.categorias.map((categoria) => (
                                        <option key={categoria} value={categoria}>{categoria}</option>
                                    ))}
                                </select>

                                <label htmlFor="filtro_data">Data</label>
                                <input
                                    id="filtro_data"
                                    type="date"
                                    max={today}
                                    value={rascunho.data}
                                    onChange={(e) => alterar("data", e.target.value)}
                                />

                                <label htmlFor="filtro_validade">Validade</label>
                                <input
                                    id="filtro_validade"
                                    type="date"
                                    value={rascunho.validade}
                                    onChange={(e) => alterar("validade", e.target.value)}
                                />
                            </div>
                            <div className={styles.side_fields}>
                                <label htmlFor="filtro_lote">Lote</label>
                                <input
                                    id="filtro_lote"
                                    type="text"
                                    placeholder="Lote"
                                    value={rascunho.lote}
                                    onChange={(e) => alterar("lote", e.target.value)}
                                />

                                <label htmlFor="filtro_quantidade">Quantidade</label>
                                <input
                                    id="filtro_quantidade"
                                    type="number"
                                    min="1"
                                    placeholder="Quantidade"
                                    value={rascunho.quantidade}
                                    onChange={(e) => alterar("quantidade", e.target.value)}
                                />
                            </div>
                        </div>
                        <div className={styles.btn_container}>
                            <button type="button" className={styles.limpar_btn} onClick={limpar}>Limpar</button>
                            <button type="submit" className={styles.aplicar_btn}>Aplicar</button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
}
