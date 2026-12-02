"use client";
import { useEffect, useState } from "react";
import styles from "./AdminConsultaDoador.module.css";
import { IAdminDoador, IAdminDoadorForm, TipoPessoa } from "../../interfaces/adminDoador.interface";
import {
    DOADOR_VAZIO,
    atualizarDoador,
    cadastrarDoador,
    doadorParaForm,
    excluirDoador,
    listarDoadores,
    validarDoador,
} from "../../services/doadores.service";
import { formatarData } from "../../utils/dateUtils";
import { mascaraCep, mascaraCnpj, mascaraCpf, mascaraTelefone, somenteDigitos } from "../../utils/textoUtils";
import { Building2, HandHeart, Pencil, Plus, Trash2, TriangleAlert, User, X } from "lucide-react";

interface IFiltro {
    busca: string;
    tipo: "" | TipoPessoa;
}
const FILTRO_INICIAL: IFiltro = { busca: "", tipo: "" };

// Nome, CPF/CNPJ (com ou sem pontuação) ou código
function filtrar(lista: IAdminDoador[], f: IFiltro) {
    const termo = f.busca.trim().toLowerCase();
    const digitos = somenteDigitos(f.busca);
    return lista.filter(d =>
        (!termo ||
            d.nome.toLowerCase().includes(termo) ||
            String(d.id) === termo ||
            (digitos.length > 0 && somenteDigitos(d.cpfCnpj).includes(digitos))) &&
        (!f.tipo || d.tipoPessoa === f.tipo)
    );
}

export function AdminConsultaDoador() {
    const [doadores, setDoadores] = useState<IAdminDoador[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregar, setErroCarregar] = useState("");
    const [mensagem, setMensagem] = useState("");

    const [campos, setCampos] = useState<IFiltro>(FILTRO_INICIAL);
    const [filtro, setFiltro] = useState<IFiltro>(FILTRO_INICIAL);

    // Histórico de doações de um doador
    const [historico, setHistorico] = useState<IAdminDoador | null>(null);

    // Modal de cadastro/edição (editando = null: doador novo)
    const [modalAberto, setModalAberto] = useState(false);
    const [editando, setEditando] = useState<IAdminDoador | null>(null);
    const [form, setForm] = useState<IAdminDoadorForm>(DOADOR_VAZIO);
    const [erro, setErro] = useState("");
    const [salvando, setSalvando] = useState(false);

    // Confirmação de excluir
    const [paraExcluir, setParaExcluir] = useState<IAdminDoador | null>(null);
    const [erroExcluir, setErroExcluir] = useState("");
    const [excluindo, setExcluindo] = useState(false);

    function recarregar() {
        return listarDoadores()
            .then(lista => {
                setDoadores(lista);
                setErroCarregar("");
            })
            .catch((e: Error) => setErroCarregar(e.message))
            .finally(() => setCarregando(false));
    }

    useEffect(() => {
        recarregar();
    }, []);

    function avisar(texto: string) {
        setMensagem(texto);
        setTimeout(() => setMensagem(""), 6000);
    }

    function limpar() {
        setCampos(FILTRO_INICIAL);
        setFiltro(FILTRO_INICIAL);
    }

    // ---- Modal ----
    function abrirNovo() {
        setEditando(null);
        setForm(DOADOR_VAZIO);
        setErro("");
        setModalAberto(true);
    }

    function abrirEdicao(d: IAdminDoador) {
        setEditando(d);
        setForm(doadorParaForm(d));
        setErro("");
        setModalAberto(true);
    }

    function fecharModal() {
        if (!salvando) setModalAberto(false);
    }

    function alterarForm(c: Partial<IAdminDoadorForm>) {
        setErro("");
        setForm(f => ({ ...f, ...c }));
    }

    // Trocar PF/PJ limpa o documento (CPF e CNPJ têm tamanhos diferentes)
    function trocarTipo(tipoPessoa: TipoPessoa) {
        if (tipoPessoa !== form.tipoPessoa) alterarForm({ tipoPessoa, documento: "" });
    }

    async function salvar(e: React.FormEvent) {
        e.preventDefault();
        try {
            validarDoador(form);
            setSalvando(true);
            if (editando) {
                await atualizarDoador(editando.id, form);
                avisar(`Doador ${form.nome.trim()} atualizado.`);
            } else {
                const novo = await cadastrarDoador(form);
                avisar(`Doador ${novo.nome} cadastrado (código ${novo.id}).`);
            }
            setModalAberto(false);
            await recarregar();
        } catch (e) {
            setErro((e as Error).message);
        } finally {
            setSalvando(false);
        }
    }

    // ---- Excluir ----
    function pedirExclusao(d: IAdminDoador) {
        setErroExcluir("");
        setParaExcluir(d);
    }

    async function confirmarExclusao() {
        if (!paraExcluir) return;
        setExcluindo(true);
        try {
            await excluirDoador(paraExcluir.id);
            avisar(`Doador ${paraExcluir.nome} excluído.`);
            setParaExcluir(null);
            await recarregar();
        } catch (e) {
            setErroExcluir((e as Error).message);
        } finally {
            setExcluindo(false);
        }
    }

    const lista = filtrar(doadores, filtro);
    const temFiltro = JSON.stringify(campos) !== JSON.stringify(FILTRO_INICIAL) || JSON.stringify(filtro) !== JSON.stringify(FILTRO_INICIAL);
    const pj = form.tipoPessoa === "PJ";

    return (
        <>
            {mensagem && <p className={styles.msgSucesso} role="status">{mensagem}</p>}

            <div className={styles.filtros}>
                <div className={styles.campoBusca}>
                    <label htmlFor="busca-doador">Nome, CPF/CNPJ ou código</label>
                    <input
                        id="busca-doador"
                        placeholder="Ex.: Ração Certa ou 12.345.678/0001-99"
                        value={campos.busca}
                        onChange={e => setCampos({ ...campos, busca: e.target.value })}
                        onKeyDown={e => e.key === "Enter" && setFiltro(campos)}
                    />
                </div>
                <div>
                    <label htmlFor="filtro-tipo">Tipo</label>
                    <select id="filtro-tipo" value={campos.tipo} onChange={e => setCampos({ ...campos, tipo: e.target.value as IFiltro["tipo"] })}>
                        <option value="">Todos</option>
                        <option value="PF">Pessoa física</option>
                        <option value="PJ">Pessoa jurídica</option>
                    </select>
                </div>
                <button type="button" className={styles.btnBuscar} onClick={() => setFiltro(campos)}>Buscar</button>
                {temFiltro && <button type="button" className={styles.btnLimpar} onClick={limpar}>Limpar</button>}
                <button type="button" className={styles.btnNovo} onClick={abrirNovo}>
                    <Plus size={16} aria-hidden /> Novo doador
                </button>
            </div>

            {!carregando && !erroCarregar && (
                <p className={styles.contador}>
                    {lista.length === doadores.length
                        ? `${doadores.length} doadores cadastrados`
                        : `Mostrando ${lista.length} de ${doadores.length} doadores`}
                </p>
            )}

            <div className={styles.tabelaWrapper}>
                <table className={styles.tabela}>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Nome</th>
                            <th>Tipo</th>
                            <th>CPF/CNPJ</th>
                            <th>Telefone</th>
                            <th>Doações</th>
                            <th><span className={styles.somenteLeitor}>Ações</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {lista.map(d => (
                            <tr key={d.id}>
                                <td><span className={styles.codPill}>{d.id}</span></td>
                                <td className={styles.colNome}>
                                    <span className={styles.nome}>{d.nome}</span>
                                    {d.email && <span className={styles.detalhe}>{d.email}</span>}
                                </td>
                                <td>
                                    <span className={`${styles.badge} ${d.tipoPessoa === "PJ" ? styles.badgePJ : styles.badgePF}`}>
                                        {d.tipoPessoa === "PJ" ? <Building2 size={12} aria-hidden /> : <User size={12} aria-hidden />}
                                        {d.tipoPessoa === "PJ" ? "Jurídica" : "Física"}
                                    </span>
                                </td>
                                <td className={styles.semQuebra}>{d.cpfCnpj}</td>
                                <td className={styles.semQuebra}>{d.telefone || "—"}</td>
                                <td>
                                    {d.historicoDoacoes.length === 0 ? (
                                        <span className={styles.detalhe}>Nenhuma</span>
                                    ) : (
                                        <button type="button" className={styles.btnHistorico} onClick={() => setHistorico(d)}>
                                            <HandHeart size={14} aria-hidden /> {d.historicoDoacoes.length} {d.historicoDoacoes.length === 1 ? "item" : "itens"}
                                        </button>
                                    )}
                                </td>
                                <td className={styles.acoes}>
                                    <button type="button" className={styles.btnAcao} onClick={() => abrirEdicao(d)}>
                                        <Pencil size={14} aria-hidden /> Editar
                                    </button>
                                    <button type="button" className={`${styles.btnAcao} ${styles.btnExcluir}`} onClick={() => pedirExclusao(d)}>
                                        <Trash2 size={14} aria-hidden /> Excluir
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {lista.length === 0 && (
                            <tr>
                                <td colSpan={7} className={erroCarregar ? styles.erroCarregar : styles.semResultados}>
                                    {carregando ? "Carregando…" : erroCarregar || "Nenhum doador encontrado com esses filtros."}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Histórico de doações */}
            {historico && (
                <div className={styles.backdrop} onClick={() => setHistorico(null)}>
                    <div className={styles.modal} onClick={e => e.stopPropagation()}>
                        <div className={styles.modalHeader}>
                            <h2>Doações de {historico.nome}</h2>
                            <button type="button" className={styles.btnFechar} onClick={() => setHistorico(null)} aria-label="Fechar"><X size={20} /></button>
                        </div>
                        <div className={styles.modalBody}>
                            <p className={styles.detalhe}>{historico.tipoPessoa === "PJ" ? "CNPJ" : "CPF"} {historico.cpfCnpj} · código {historico.id}</p>
                            <table className={styles.tabelaHistorico}>
                                <thead>
                                    <tr>
                                        <th>Data</th>
                                        <th>Produto</th>
                                        <th>Qtd</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {historico.historicoDoacoes.map(h => (
                                        <tr key={h.id}>
                                            <td className={styles.semQuebra}>{formatarData(h.data)}</td>
                                            <td>{h.tipo}</td>
                                            <td>{h.quantidade}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className={styles.modalFooter}>
                            <button type="button" className={styles.btnCancelar} onClick={() => setHistorico(null)}>Fechar</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de cadastro / edição */}
            {modalAberto && (
                <div className={styles.backdrop} onClick={fecharModal}>
                    <form className={styles.modal} onClick={e => e.stopPropagation()} onSubmit={salvar} noValidate>
                        <div className={styles.modalHeader}>
                            <h2>{editando ? `Editar doador ${editando.id}` : "Novo doador"}</h2>
                            <button type="button" className={styles.btnFechar} onClick={fecharModal} aria-label="Fechar">
                                <X size={20} />
                            </button>
                        </div>

                        <div className={styles.modalBody}>
                            <div className={styles.campo}>
                                <span className={styles.rotulo}>Tipo de pessoa *</span>
                                <div className={styles.tipoPessoa} role="radiogroup" aria-label="Tipo de pessoa">
                                    {(["PF", "PJ"] as TipoPessoa[]).map(t => (
                                        <button
                                            key={t}
                                            type="button"
                                            role="radio"
                                            aria-checked={form.tipoPessoa === t}
                                            disabled={!!editando}
                                            className={form.tipoPessoa === t ? styles.tipoAtivo : undefined}
                                            onClick={() => trocarTipo(t)}
                                        >
                                            {t === "PJ" ? <Building2 size={16} aria-hidden /> : <User size={16} aria-hidden />}
                                            {t === "PJ" ? "Pessoa jurídica (CNPJ)" : "Pessoa física (CPF)"}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className={styles.row2}>
                                <div className={styles.campo}>
                                    <label htmlFor="doador-doc">{pj ? "CNPJ" : "CPF"} *</label>
                                    <input
                                        id="doador-doc"
                                        inputMode="numeric"
                                        placeholder={pj ? "00.000.000/0000-00" : "000.000.000-00"}
                                        value={form.documento}
                                        disabled={!!editando}
                                        onChange={e => alterarForm({ documento: pj ? mascaraCnpj(e.target.value) : mascaraCpf(e.target.value) })}
                                    />
                                    {editando && <span className={styles.dica}>O {pj ? "CNPJ" : "CPF"} não muda depois de cadastrado</span>}
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="doador-nome">{pj ? "Razão social" : "Nome completo"} *</label>
                                    <input id="doador-nome" value={form.nome} maxLength={100} onChange={e => alterarForm({ nome: e.target.value })} />
                                </div>
                            </div>

                            <div className={styles.row3}>
                                <div className={styles.campo}>
                                    <label htmlFor="doador-tel">Telefone</label>
                                    <input
                                        id="doador-tel"
                                        inputMode="tel"
                                        placeholder="(15) 99999-0000"
                                        value={form.telefone}
                                        onChange={e => alterarForm({ telefone: mascaraTelefone(e.target.value) })}
                                    />
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="doador-email">E-mail</label>
                                    <input id="doador-email" type="email" maxLength={50} value={form.email} onChange={e => alterarForm({ email: e.target.value })} />
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="doador-cep">CEP</label>
                                    <input
                                        id="doador-cep"
                                        inputMode="numeric"
                                        placeholder="00000-000"
                                        value={form.cep}
                                        onChange={e => alterarForm({ cep: mascaraCep(e.target.value) })}
                                    />
                                </div>
                            </div>

                            {erro && <p className={styles.msgErro} role="alert">{erro}</p>}
                        </div>

                        <div className={styles.modalFooter}>
                            <button type="button" className={styles.btnCancelar} onClick={fecharModal} disabled={salvando}>Cancelar</button>
                            <button type="submit" className={styles.btnSalvar} disabled={salvando}>
                                {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Cadastrar doador"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Confirmação de excluir */}
            {paraExcluir && (
                <div className={styles.backdrop} onClick={() => !excluindo && setParaExcluir(null)}>
                    <div
                        className={styles.modalConfirmar}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="titulo-excluir"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className={styles.confirmarIcone}><TriangleAlert size={26} aria-hidden /></div>
                        <h2 id="titulo-excluir">Excluir {paraExcluir.nome}?</h2>
                        <ul className={styles.confirmarLista}>
                            <li>{paraExcluir.tipoPessoa === "PJ" ? "CNPJ" : "CPF"} {paraExcluir.cpfCnpj} · código {paraExcluir.id}</li>
                            <li>Quem tem agendamento ou doação no histórico <strong>não pode ser excluído</strong>.</li>
                            <li><strong>Não dá para desfazer.</strong></li>
                        </ul>
                        {erroExcluir && <p className={styles.msgErro} role="alert">{erroExcluir}</p>}
                        <div className={styles.confirmarBotoes}>
                            <button type="button" className={styles.btnCancelar} onClick={() => setParaExcluir(null)} disabled={excluindo} autoFocus>
                                {erroExcluir ? "Fechar" : "Cancelar"}
                            </button>
                            {!erroExcluir && (
                                <button type="button" className={styles.btnConfirmarExcluir} onClick={confirmarExclusao} disabled={excluindo}>
                                    {excluindo ? "Excluindo…" : "Excluir"}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
