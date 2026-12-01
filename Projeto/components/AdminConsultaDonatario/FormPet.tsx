"use client";
import { useState } from "react";
import styles from "./AdminConsultaDonatario.module.css";
import { IAdminPetForm } from "../../interfaces/adminDonatario.interface";
import { validarPet } from "../../services/donatarios.service";

interface Props {
    inicial: IAdminPetForm;
    novo: boolean;
    onSalvar: (pet: IAdminPetForm) => void;
    onCancelar: () => void;
}

// Formulário de um pet, dentro do modal do donatário.
// Não grava nada sozinho: o pet entra na lista e tudo é salvo no "Salvar" do modal.
export function FormPet({ inicial, novo, onSalvar, onCancelar }: Props) {
    const [pet, setPet] = useState<IAdminPetForm>(inicial);
    const [erro, setErro] = useState("");

    function alterar(campos: Partial<IAdminPetForm>) {
        setErro("");
        setPet(p => ({ ...p, ...campos }));
    }

    function confirmar() {
        try {
            validarPet(pet);
            onSalvar(pet);
        } catch (e) {
            setErro((e as Error).message);
        }
    }

    return (
        <div className={styles.formPet}>
            <h4>{novo ? "Novo pet" : `Editar ${inicial.nome}`}</h4>

            <div className={styles.row3}>
                <div className={styles.campo}>
                    <label htmlFor="pet-nome">Nome *</label>
                    <input id="pet-nome" value={pet.nome} maxLength={50} onChange={e => alterar({ nome: e.target.value })} autoFocus />
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-especie">Espécie *</label>
                    <select id="pet-especie" value={pet.especie} onChange={e => alterar({ especie: e.target.value as IAdminPetForm["especie"] })}>
                        <option value="">Selecione</option>
                        <option value="Cachorro">Cachorro</option>
                        <option value="Gato">Gato</option>
                    </select>
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-porte">Porte {pet.especie === "Cachorro" && "*"}</label>
                    <select id="pet-porte" value={pet.porte} onChange={e => alterar({ porte: e.target.value as IAdminPetForm["porte"] })}>
                        <option value="">Não informado</option>
                        <option value="Pequeno">Pequeno</option>
                        <option value="Médio">Médio</option>
                        <option value="Grande">Grande</option>
                    </select>
                </div>
            </div>

            <div className={styles.row4}>
                <div className={styles.campo}>
                    <label htmlFor="pet-idade">Idade</label>
                    <select id="pet-idade" value={pet.idade} onChange={e => alterar({ idade: e.target.value as IAdminPetForm["idade"] })}>
                        <option value="">Não informada</option>
                        <option value="Filhote">Filhote</option>
                        <option value="Adulto">Adulto</option>
                        <option value="Sênior">Sênior</option>
                    </select>
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-sexo">Sexo</label>
                    <select id="pet-sexo" value={pet.sexo} onChange={e => alterar({ sexo: e.target.value as IAdminPetForm["sexo"] })}>
                        <option value="">Não informado</option>
                        <option value="M">Macho</option>
                        <option value="F">Fêmea</option>
                    </select>
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-castrado">Castrado</label>
                    <select id="pet-castrado" value={pet.castrado} onChange={e => alterar({ castrado: e.target.value as IAdminPetForm["castrado"] })}>
                        <option value="">Não informado</option>
                        <option value="sim">Sim</option>
                        <option value="nao">Não</option>
                    </select>
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-vacinado">Vacinado</label>
                    <select id="pet-vacinado" value={pet.vacinado} onChange={e => alterar({ vacinado: e.target.value as IAdminPetForm["vacinado"] })}>
                        <option value="">Não informado</option>
                        <option value="sim">Sim</option>
                        <option value="nao">Não</option>
                    </select>
                </div>
            </div>

            <div className={styles.row2}>
                <div className={styles.campo}>
                    <label htmlFor="pet-microchip">Microchip</label>
                    <input id="pet-microchip" value={pet.microchip} maxLength={19} onChange={e => alterar({ microchip: e.target.value })} />
                </div>
                <div className={styles.campo}>
                    <label htmlFor="pet-sinpatinhas">SinPatinhas</label>
                    <input id="pet-sinpatinhas" value={pet.sinPatinhas} maxLength={15} onChange={e => alterar({ sinPatinhas: e.target.value })} />
                </div>
            </div>

            {erro && <p className={styles.msgErro}>{erro}</p>}

            <div className={styles.formPetBotoes}>
                <button type="button" className={styles.btnCancelar} onClick={onCancelar}>Cancelar</button>
                <button type="button" className={styles.btnPetOk} onClick={confirmar}>{novo ? "Adicionar pet" : "Aplicar"}</button>
            </div>
        </div>
    );
}
