"use client";
import { useEffect, useState } from "react";
import styles from "./AdminConsultaDonatario.module.css";
import { IAdminDonatario, IAdminDonatarioForm, IAdminPetForm } from "../../interfaces/adminDonatario.interface";
import {
    DONATARIO_VAZIO,
    PET_VAZIO,
    atualizarDonatario,
    cadastrarDonatario,
    donatarioParaForm,
    excluirDonatario,
    listarDonatarios,
    petParaForm,
    validarDonatario,
} from "../../services/donatarios.service";
import { mascaraCadUnico, mascaraCep, mascaraCpf, mascaraTelefone, somenteDigitos } from "../../utils/textoUtils";
import { FormPet } from "./FormPet";
import { Cat, Dog, Pencil, Plus, Trash2, TriangleAlert, Undo2, X } from "lucide-react";

type FiltroPets = "" | "cachorro" | "gato" | "sem";

interface IFiltro {
    busca: string;
    pets: FiltroPets;
}
const FILTRO_INICIAL: IFiltro = { busca: "", pets: "" };

// Nome, CPF, CadÚnico (com ou sem pontuação) ou código
function filtrar(lista: IAdminDonatario[], f: IFiltro) {
    const termo = f.busca.trim().toLowerCase();
    const digitos = somenteDigitos(f.busca);
    return lista.filter(d =>
        (!termo ||
            d.nome.toLowerCase().includes(termo) ||
            String(d.id) === termo ||
            (digitos.length > 0 && (somenteDigitos(d.cpf).includes(digitos) || somenteDigitos(d.cadUnico ?? "").includes(digitos)))) &&
        (f.pets === "" ||
            (f.pets === "sem" ? d.pets.length === 0 : d.pets.some(p => p.especie === (f.pets === "cachorro" ? "Cachorro" : "Gato"))))
    );
}

// Pet como aparece no modal. id = já está no banco; sem id = novo, ainda não salvo.
interface IPetNaTela {
    chave: string;
    id?: number;
    form: IAdminPetForm;
    original?: IAdminPetForm;
    removido: boolean;
}

function resumoPet(p: IAdminPetForm) {
    return [
        p.especie,
        p.porte,
        p.idade,
        p.sexo === "M" ? "Macho" : p.sexo === "F" ? "Fêmea" : "",
        p.castrado === "sim" ? "Castrado" : "",
        p.vacinado === "sim" ? "Vacinado" : "",
    ].filter(Boolean).join(" · ");
}

let contadorChave = 0;
const novaChave = () => `novo-${++contadorChave}`;

export function AdminConsultaDonatario() {
    const [donatarios, setDonatarios] = useState<IAdminDonatario[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregar, setErroCarregar] = useState("");
    const [mensagem, setMensagem] = useState("");

    const [campos, setCampos] = useState<IFiltro>(FILTRO_INICIAL);
    const [filtro, setFiltro] = useState<IFiltro>(FILTRO_INICIAL);

    // Modal de cadastro/edição (editando = null: donatário novo)
    const [modalAberto, setModalAberto] = useState(false);
    const [editando, setEditando] = useState<IAdminDonatario | null>(null);
    const [form, setForm] = useState<IAdminDonatarioForm>(DONATARIO_VAZIO);
    const [pets, setPets] = useState<IPetNaTela[]>([]);
    const [petAberto, setPetAberto] = useState<string | null>(null); // chave do pet em edição, ou "novo"
    const [erro, setErro] = useState("");
    const [salvando, setSalvando] = useState(false);

    // Confirmação de excluir
    const [paraExcluir, setParaExcluir] = useState<IAdminDonatario | null>(null);
    const [erroExcluir, setErroExcluir] = useState("");
    const [excluindo, setExcluindo] = useState(false);

    function recarregar() {
        return listarDonatarios()
            .then(lista => {
                setDonatarios(lista);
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

    // ---- Filtros ----
    function limpar() {
        setCampos(FILTRO_INICIAL);
        setFiltro(FILTRO_INICIAL);
    }

    // ---- Modal ----
    function abrirNovo() {
        setEditando(null);
        setForm(DONATARIO_VAZIO);
        setPets([]);
        setPetAberto(null);
        setErro("");
        setModalAberto(true);
    }

    function abrirEdicao(d: IAdminDonatario) {
        setEditando(d);
        setForm(donatarioParaForm(d));
        setPets(d.pets.map(p => ({ chave: `pet-${p.id}`, id: p.id, form: petParaForm(p), original: petParaForm(p), removido: false })));
        setPetAberto(null);
        setErro("");
        setModalAberto(true);
    }

    function fecharModal() {
        if (!salvando) setModalAberto(false);
    }

    function alterarForm(c: Partial<IAdminDonatarioForm>) {
        setErro("");
        setForm(f => ({ ...f, ...c }));
    }

    // ---- Pets dentro do modal ----
    function aplicarPet(petForm: IAdminPetForm) {
        if (petAberto === "novo") {
            setPets(lista => [...lista, { chave: novaChave(), form: petForm, removido: false }]);
        } else {
            setPets(lista => lista.map(p => (p.chave === petAberto ? { ...p, form: petForm } : p)));
        }
        setPetAberto(null);
    }

    // Pet novo (ainda não salvo) sai da lista; pet do banco fica marcado e só é excluído no Salvar
    function removerPet(pet: IPetNaTela) {
        setErro("");
        if (pet.id === undefined) setPets(lista => lista.filter(p => p.chave !== pet.chave));
        else setPets(lista => lista.map(p => (p.chave === pet.chave ? { ...p, removido: !p.removido } : p)));
    }

    async function salvar(e: React.FormEvent) {
        e.preventDefault();
        if (petAberto) {
            setErro("Termine o pet que está aberto (Adicionar/Aplicar ou Cancelar) antes de salvar.");
            return;
        }
        try {
            validarDonatario(form);
            setSalvando(true);
            if (editando) {
                const removidos = pets.filter(p => p.id !== undefined && p.removido).map(p => p.id!);
                await atualizarDonatario(editando.id, form, {
                    novos: pets.filter(p => p.id === undefined).map(p => p.form),
                    alterados: pets
                        .filter(p => p.id !== undefined && !p.removido && JSON.stringify(p.form) !== JSON.stringify(p.original))
                        .map(p => ({ id: p.id!, form: p.form })),
                    removidos,
                });
                avisar(`Donatário ${form.nome.trim()} atualizado.${removidos.length ? ` ${removidos.length} pet(s) excluído(s).` : ""}`);
            } else {
                const novo = await cadastrarDonatario(form, pets.map(p => p.form));
                avisar(`Donatário ${novo.nome} cadastrado (código ${novo.id}) com ${novo.pets.length} pet(s).`);
            }
            setModalAberto(false);
            await recarregar();
        } catch (e) {
            setErro((e as Error).message);
            // Na edição, parte pode ter sido gravada antes do erro: recarrega a lista
            if (editando) recarregar();
        } finally {
            setSalvando(false);
        }
    }

    // ---- Excluir ----
    function pedirExclusao(d: IAdminDonatario) {
        setErroExcluir("");
        setParaExcluir(d);
    }

    async function confirmarExclusao() {
        if (!paraExcluir) return;
        setExcluindo(true);
        try {
            const petsExcluidos = await excluirDonatario(paraExcluir.id);
            avisar(`Donatário ${paraExcluir.nome} excluído${petsExcluidos ? `, com ${petsExcluidos} pet(s)` : ""}.`);
            setParaExcluir(null);
            await recarregar();
        } catch (e) {
            setErroExcluir((e as Error).message);
        } finally {
            setExcluindo(false);
        }
    }

    const lista = filtrar(donatarios, filtro);
    const temFiltro = JSON.stringify(campos) !== JSON.stringify(FILTRO_INICIAL) || JSON.stringify(filtro) !== JSON.stringify(FILTRO_INICIAL);
    const petsAtivos = pets.filter(p => !p.removido).length;

    return (
        <>
            {mensagem && <p className={styles.msgSucesso} role="status">{mensagem}</p>}

            <div className={styles.filtros}>
                <div className={styles.campoBusca}>
                    <label htmlFor="busca-donatario">Nome, CPF, CadÚnico ou código</label>
                    <input
                        id="busca-donatario"
                        placeholder="Ex.: Maria ou 123.456.789-00"
                        value={campos.busca}
                        onChange={e => setCampos({ ...campos, busca: e.target.value })}
                        onKeyDown={e => e.key === "Enter" && setFiltro(campos)}
                    />
                </div>
                <div>
                    <label htmlFor="filtro-pets">Pets</label>
                    <select id="filtro-pets" value={campos.pets} onChange={e => setCampos({ ...campos, pets: e.target.value as FiltroPets })}>
                        <option value="">Todos</option>
                        <option value="cachorro">Com cachorro</option>
                        <option value="gato">Com gato</option>
                        <option value="sem">Sem pets</option>
                    </select>
                </div>
                <button type="button" className={styles.btnBuscar} onClick={() => setFiltro(campos)}>Buscar</button>
                {temFiltro && <button type="button" className={styles.btnLimpar} onClick={limpar}>Limpar</button>}
                <button type="button" className={styles.btnNovo} onClick={abrirNovo}>
                    <Plus size={16} aria-hidden /> Novo donatário
                </button>
            </div>

            {!carregando && !erroCarregar && (
                <p className={styles.contador}>
                    {lista.length === donatarios.length
                        ? `${donatarios.length} donatários cadastrados`
                        : `Mostrando ${lista.length} de ${donatarios.length} donatários`}
                </p>
            )}

            <div className={styles.tabelaWrapper}>
                <table className={styles.tabela}>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Nome</th>
                            <th>CPF</th>
                            <th>CadÚnico</th>
                            <th>Telefone</th>
                            <th>Pets</th>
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
                                <td className={styles.semQuebra}>{d.cpf}</td>
                                <td className={styles.semQuebra}>{d.cadUnico || "—"}</td>
                                <td className={styles.semQuebra}>{d.telefone || "—"}</td>
                                <td>
                                    {d.pets.length === 0 ? (
                                        <span className={styles.detalhe}>Nenhum</span>
                                    ) : (
                                        <div className={styles.petChips}>
                                            {d.pets.map(p => (
                                                <span key={p.id} className={styles.petChip} title={p.especie}>
                                                    {p.especie === "Cachorro" ? <Dog size={13} aria-hidden /> : <Cat size={13} aria-hidden />}
                                                    {p.nome}
                                                </span>
                                            ))}
                                        </div>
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
                                    {carregando ? "Carregando…" : erroCarregar || "Nenhum donatário encontrado com esses filtros."}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal de cadastro / edição */}
            {modalAberto && (
                <div className={styles.backdrop} onClick={fecharModal}>
                    <form className={styles.modal} onClick={e => e.stopPropagation()} onSubmit={salvar} noValidate>
                        <div className={styles.modalHeader}>
                            <h2>{editando ? `Editar donatário ${editando.id}` : "Novo donatário"}</h2>
                            <button type="button" className={styles.btnFechar} onClick={fecharModal} aria-label="Fechar">
                                <X size={20} />
                            </button>
                        </div>

                        <div className={styles.modalBody}>
                            <h3 className={styles.secao}>Dados pessoais</h3>

                            <div className={styles.campo}>
                                <label htmlFor="d-nome">Nome completo *</label>
                                <input id="d-nome" value={form.nome} maxLength={100} onChange={e => alterarForm({ nome: e.target.value })} />
                            </div>

                            <div className={styles.row3}>
                                <div className={styles.campo}>
                                    <label htmlFor="d-cpf">CPF *</label>
                                    <input
                                        id="d-cpf"
                                        inputMode="numeric"
                                        placeholder="000.000.000-00"
                                        value={form.cpf}
                                        disabled={!!editando}
                                        onChange={e => alterarForm({ cpf: mascaraCpf(e.target.value) })}
                                    />
                                    {editando && <span className={styles.dica}>O CPF não muda: os pets estão ligados a ele</span>}
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="d-nis">CadÚnico (NIS) *</label>
                                    <input
                                        id="d-nis"
                                        inputMode="numeric"
                                        placeholder="000.00000.00-0"
                                        value={form.cadUnico}
                                        onChange={e => alterarForm({ cadUnico: mascaraCadUnico(e.target.value) })}
                                    />
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="d-nasc">Data de nascimento</label>
                                    <input
                                        id="d-nasc"
                                        type="date"
                                        max={new Date().toISOString().slice(0, 10)}
                                        value={form.dataNascimento}
                                        onChange={e => alterarForm({ dataNascimento: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className={styles.row3}>
                                <div className={styles.campo}>
                                    <label htmlFor="d-tel">Telefone</label>
                                    <input
                                        id="d-tel"
                                        inputMode="tel"
                                        placeholder="(15) 99999-0000"
                                        value={form.telefone}
                                        onChange={e => alterarForm({ telefone: mascaraTelefone(e.target.value) })}
                                    />
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="d-email">E-mail</label>
                                    <input id="d-email" type="email" maxLength={50} value={form.email} onChange={e => alterarForm({ email: e.target.value })} />
                                </div>
                                <div className={styles.campo}>
                                    <label htmlFor="d-cep">CEP</label>
                                    <input
                                        id="d-cep"
                                        inputMode="numeric"
                                        placeholder="00000-000"
                                        value={form.cep}
                                        onChange={e => alterarForm({ cep: mascaraCep(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className={styles.secaoPets}>
                                <h3 className={styles.secao}>Pets ({petsAtivos})</h3>
                                {!petAberto && (
                                    <button type="button" className={styles.btnAddPet} onClick={() => setPetAberto("novo")}>
                                        <Plus size={14} aria-hidden /> Adicionar pet
                                    </button>
                                )}
                            </div>

                            {pets.length === 0 && petAberto !== "novo" && (
                                <p className={styles.semPets}>Nenhum pet. A cota de ração é calculada pelos pets do donatário.</p>
                            )}

                            {pets.map(p =>
                                p.chave === petAberto ? (
                                    <FormPet key={p.chave} inicial={p.form} novo={false} onSalvar={aplicarPet} onCancelar={() => setPetAberto(null)} />
                                ) : (
                                    <div key={p.chave} className={`${styles.petCard} ${p.removido ? styles.petRemovido : ""}`}>
                                        <span className={styles.petIcone}>
                                            {p.form.especie === "Gato" ? <Cat size={18} aria-hidden /> : <Dog size={18} aria-hidden />}
                                        </span>
                                        <div className={styles.petInfo}>
                                            <span className={styles.nome}>
                                                {p.form.nome}
                                                {p.id === undefined && <span className={styles.tagNovo}>novo</span>}
                                            </span>
                                            <span className={styles.detalhe}>
                                                {p.removido ? "Será excluído ao salvar" : resumoPet(p.form)}
                                            </span>
                                        </div>
                                        {!p.removido && (
                                            <button type="button" className={styles.btnAcao} disabled={!!petAberto} onClick={() => setPetAberto(p.chave)}>
                                                <Pencil size={14} aria-hidden /> Editar
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            className={`${styles.btnAcao} ${p.removido ? "" : styles.btnExcluir}`}
                                            disabled={!!petAberto}
                                            onClick={() => removerPet(p)}
                                        >
                                            {p.removido ? <><Undo2 size={14} aria-hidden /> Desfazer</> : <><Trash2 size={14} aria-hidden /> Remover</>}
                                        </button>
                                    </div>
                                )
                            )}

                            {petAberto === "novo" && (
                                <FormPet inicial={PET_VAZIO} novo onSalvar={aplicarPet} onCancelar={() => setPetAberto(null)} />
                            )}

                            {editando && pets.some(p => p.removido) && (
                                <p className={styles.avisoRemover}>
                                    <TriangleAlert size={15} aria-hidden /> Pets marcados serão excluídos de vez quando você salvar.
                                </p>
                            )}

                            {erro && <p className={styles.msgErro} role="alert">{erro}</p>}
                        </div>

                        <div className={styles.modalFooter}>
                            <button type="button" className={styles.btnCancelar} onClick={fecharModal} disabled={salvando}>Cancelar</button>
                            <button type="submit" className={styles.btnSalvar} disabled={salvando}>
                                {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Cadastrar donatário"}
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
                            <li>CPF {paraExcluir.cpf} · código {paraExcluir.id}</li>
                            {paraExcluir.pets.length > 0 && (
                                <li>Os <strong>{paraExcluir.pets.length} pet(s)</strong> ({paraExcluir.pets.map(p => p.nome).join(", ")}) também serão excluídos.</li>
                            )}
                            <li>Quem tem agendamento no histórico <strong>não pode ser excluído</strong>.</li>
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
