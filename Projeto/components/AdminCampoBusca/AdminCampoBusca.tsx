"use client";
import { CSSProperties, useEffect, useId, useRef, useState } from "react";
import styles from "./AdminCampoBusca.module.css";
import { ChevronDown } from "lucide-react";

export interface IOpcaoBusca {
    valor: string;
    rotulo: string;
    detalhe?: string;
}

interface Props {
    value: string;
    opcoes: IOpcaoBusca[];
    onChange: (valor: string) => void;
    onSelecionar?: (opcao: IOpcaoBusca) => void;
    textoLivre?: boolean;
    placeholder?: string;
    ariaLabel: string;
    vazio?: string;
}

export function AdminCampoBusca({
    value, opcoes, onChange, onSelecionar, textoLivre = false, placeholder, ariaLabel, vazio = "Nenhuma opção encontrada",
}: Props) {
    const [aberto, setAberto] = useState(false);
    const [focado, setFocado] = useState(false);
    const [busca, setBusca] = useState("");
    const [destaque, setDestaque] = useState(0);
    const [posicao, setPosicao] = useState<CSSProperties>({});
    const inputRef = useRef<HTMLInputElement>(null);
    const listaRef = useRef<HTMLUListElement>(null);
    const listaId = useId();

    const rotuloAtual = opcoes.find(o => o.valor === value)?.rotulo ?? value;
    const exibido = textoLivre ? value : (focado ? busca : rotuloAtual);
    const termo = (textoLivre ? value : busca).trim().toLowerCase();
    const filtradas = opcoes.filter(o =>
        !termo || o.rotulo.toLowerCase().includes(termo) || (o.detalhe ?? "").toLowerCase().includes(termo)
    );

    useEffect(() => {
        if (!aberto) return;
        const fechar = (e: Event) => {
            if (listaRef.current && e.target instanceof Node && listaRef.current.contains(e.target)) return;
            setAberto(false);
        };
        window.addEventListener("scroll", fechar, true);
        window.addEventListener("resize", fechar);
        return () => {
            window.removeEventListener("scroll", fechar, true);
            window.removeEventListener("resize", fechar);
        };
    }, [aberto]);

    function abrir() {
        const r = inputRef.current?.getBoundingClientRect();
        if (r) setPosicao({ top: r.bottom + 2, left: r.left, minWidth: r.width });
        setDestaque(0);
        setAberto(true);
    }

    function escolher(opcao: IOpcaoBusca) {
        onChange(opcao.valor);
        onSelecionar?.(opcao);
        setBusca("");
        setAberto(false);
        inputRef.current?.blur();
    }

    function teclado(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!aberto) abrir();
            else setDestaque(d => Math.min(d + 1, filtradas.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setDestaque(d => Math.max(d - 1, 0));
        } else if (e.key === "Enter" && aberto && filtradas[destaque]) {
            e.preventDefault();
            escolher(filtradas[destaque]);
        } else if (e.key === "Escape") {
            setAberto(false);
        }
    }

    return (
        <div className={styles.campo}>
            <input
                ref={inputRef}
                role="combobox"
                aria-label={ariaLabel}
                aria-expanded={aberto}
                aria-controls={listaId}
                aria-autocomplete="list"
                className={styles.input}
                placeholder={textoLivre ? placeholder : (rotuloAtual || placeholder)}
                value={exibido}
                onFocus={() => { setFocado(true); setBusca(""); abrir(); }}
                onBlur={() => { setFocado(false); setAberto(false); }}
                onChange={e => {
                    if (textoLivre) onChange(e.target.value.toUpperCase());
                    else setBusca(e.target.value);
                    if (!aberto) abrir();
                    setDestaque(0);
                }}
                onKeyDown={teclado}
            />
            {!textoLivre && <span className={styles.seta} aria-hidden><ChevronDown size={16} /></span>}

            {aberto && (filtradas.length > 0 || !textoLivre) && (
                <ul
                    ref={listaRef}
                    id={listaId}
                    role="listbox"
                    className={styles.lista}
                    style={posicao}
                    onMouseDown={e => e.preventDefault()}
                >
                    {filtradas.map((o, i) => (
                        <li
                            key={o.valor}
                            role="option"
                            aria-selected={o.valor === value}
                            className={`${styles.opcao} ${i === destaque ? styles.opcaoDestaque : ""}`}
                            onMouseDown={e => { e.preventDefault(); escolher(o); }}
                            onMouseEnter={() => setDestaque(i)}
                        >
                            <span className={styles.rotulo}>{o.rotulo}</span>
                            {o.detalhe && <span className={styles.detalhe}>{o.detalhe}</span>}
                        </li>
                    ))}
                    {filtradas.length === 0 && <li className={styles.vazio}>{vazio}</li>}
                </ul>
            )}
        </div>
    );
}
