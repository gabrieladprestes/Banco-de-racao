import {
    EspeciePet,
    IAdminDonatario,
    IAdminDonatarioForm,
    IAdminPet,
    IAdminPetForm,
    IdadePet,
    PortePet,
    SexoPet,
} from "../interfaces/adminDonatario.interface";
import { mockDonatarios } from "./mocks/donatarios.mock";
import { mockSolicitacoesRetirada } from "./mocks/retiradas.mock";
import { formatarDocumento, mascaraCadUnico, mascaraCep, somenteDigitos } from "../utils/textoUtils";
import { apiDelete, apiGet, apiPost, apiPut, dataDoBanco, usarServidor } from "./api";

// CRUD de donatários. Com o servidor configurado (ver services/api.ts) tudo vai para o banco:
//
//   GET    /admin/donatarios              lista (com os animais)
//   POST   /admin/donatarios              cadastra pessoa + animais
//   PUT    /admin/donatarios/:id          altera os dados (o CPF não muda)
//   DELETE /admin/donatarios/:id          exclui (se não tiver agendamentos)
//   POST   /admin/donatarios/:id/animais  cadastra um animal
//   PUT    /admin/animais/:id             altera um animal
//   DELETE /admin/animais/:id             exclui um animal
//
// Sem servidor, as mesmas funções alteram os mocks (em memória: o F5 volta ao original).
// buscarDonatarios (Atendimento) ainda usa só os mocks, porque o Atendimento
// depende de retiradas e cota, que ainda não estão no banco.

// ---------------------------------------------------------------------------
// Formato do banco <-> formato das telas
// ---------------------------------------------------------------------------

interface IAnimalBanco {
    Id_animal: number;
    Nome: string | null;
    Especie: string | null;
    Porte: string | null;
    Idade: string | null;
    Sexo: string | null;
    Castrado: boolean | null;
    Vacinado: boolean | null;
    Microchip: string | null;
    SinPatinhas: string | null;
}

// O que o servidor devolve em GET /admin/donatarios (nomes das colunas do banco)
interface IDonatarioBanco {
    Id_usuario: number;
    Nome: string | null;
    Email: string | null;
    Telefone: string | null;
    CEP: string | null;
    CPF: string;
    Cad_unico: string | null;
    Data_nasc: string | null;
    Animais: IAnimalBanco[];
}

// O banco usa "Canino"/"Felino"; as telas usam "Cachorro"/"Gato"
const ESPECIE: Record<string, EspeciePet> = { Canino: "Cachorro", Felino: "Gato" };
const ESPECIE_BANCO: Record<EspeciePet, string> = { Cachorro: "Canino", Gato: "Felino" };
const PORTES: PortePet[] = ["Pequeno", "Médio", "Grande"];
const IDADES: IdadePet[] = ["Filhote", "Adulto", "Sênior"];

function petDoBanco(a: IAnimalBanco): IAdminPet {
    const porte = PORTES.find(p => p === a.Porte);
    return {
        id: Number(a.Id_animal),
        nome: a.Nome ?? "(sem nome)",
        especie: ESPECIE[a.Especie!],
        // Gato não tem porte no banco; para a cota de gato o porte não muda nada
        porte: porte ?? "Pequeno",
        porteInformado: !!porte,
        idade: IDADES.find(i => i === a.Idade) ?? null,
        sexo: a.Sexo === "M" || a.Sexo === "F" ? a.Sexo : null,
        castrado: a.Castrado,
        vacinado: a.Vacinado,
        microchip: a.Microchip,
        sinPatinhas: a.SinPatinhas,
    };
}

function doBanco(d: IDonatarioBanco): IAdminDonatario {
    return {
        id: Number(d.Id_usuario),
        nome: d.Nome ?? "(sem nome)",
        cpf: d.CPF,
        telefone: d.Telefone ?? "",
        email: d.Email ?? "",
        cep: d.CEP ?? "",
        endereco: d.CEP ? `CEP ${d.CEP}` : "Não informado",
        cadUnico: d.Cad_unico ?? "",
        dataNascimento: dataDoBanco(d.Data_nasc),
        pets: d.Animais.filter(a => a.Especie && ESPECIE[a.Especie]).map(petDoBanco),
    };
}

const simNao = (v: "sim" | "nao" | "") => (v === "" ? null : v === "sim");
const doSimNao = (v: boolean | null | undefined): "sim" | "nao" | "" => (v === true ? "sim" : v === false ? "nao" : "");

// Corpo que o servidor espera para um animal
function petParaBanco(p: IAdminPetForm) {
    return {
        nome: p.nome.trim(),
        especie: p.especie ? ESPECIE_BANCO[p.especie] : "",
        porte: p.porte || null,
        idade: p.idade || null,
        sexo: p.sexo || null,
        castrado: simNao(p.castrado),
        vacinado: simNao(p.vacinado),
        microchip: p.microchip.trim() || null,
        sinPatinhas: p.sinPatinhas.trim() || null,
    };
}

function donatarioParaBanco(f: IAdminDonatarioForm) {
    return {
        nome: f.nome.trim(),
        cpf: f.cpf,
        cadUnico: f.cadUnico,
        dataNascimento: f.dataNascimento || null,
        telefone: f.telefone.trim() || null,
        email: f.email.trim() || null,
        cep: f.cep || null,
    };
}

// ---------------------------------------------------------------------------
// Formulários: valores iniciais e validação
// ---------------------------------------------------------------------------

export const DONATARIO_VAZIO: IAdminDonatarioForm = { nome: "", cpf: "", cadUnico: "", dataNascimento: "", telefone: "", email: "", cep: "" };

export const PET_VAZIO: IAdminPetForm = {
    nome: "", especie: "", porte: "", idade: "", sexo: "", castrado: "", vacinado: "", microchip: "", sinPatinhas: "",
};

export function donatarioParaForm(d: IAdminDonatario): IAdminDonatarioForm {
    return {
        nome: d.nome,
        cpf: d.cpf,
        cadUnico: d.cadUnico ?? "",
        dataNascimento: d.dataNascimento ?? "",
        telefone: d.telefone,
        email: d.email ?? "",
        cep: d.cep ?? "",
    };
}

export function petParaForm(p: IAdminPet): IAdminPetForm {
    return {
        nome: p.nome,
        especie: p.especie,
        porte: p.porteInformado === false ? "" : p.porte,
        idade: p.idade ?? "",
        sexo: p.sexo ?? "",
        castrado: doSimNao(p.castrado),
        vacinado: doSimNao(p.vacinado),
        microchip: p.microchip ?? "",
        sinPatinhas: p.sinPatinhas ?? "",
    };
}

// As mesmas regras do servidor, para avisar antes de enviar
export function validarDonatario(f: IAdminDonatarioForm) {
    if (!f.nome.trim()) throw new Error("Informe o nome.");
    if (f.nome.trim().length > 100) throw new Error("O nome pode ter no máximo 100 caracteres.");
    if (somenteDigitos(f.cpf).length !== 11) throw new Error("O CPF deve ter 11 dígitos.");
    if (somenteDigitos(f.cadUnico).length !== 11) throw new Error("O CadÚnico (NIS) deve ter 11 dígitos.");
    if (f.email.trim().length > 50) throw new Error("O e-mail pode ter no máximo 50 caracteres.");
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) throw new Error("E-mail inválido.");
    if (f.cep && somenteDigitos(f.cep).length !== 8) throw new Error("O CEP deve ter 8 dígitos.");
    if (f.dataNascimento && f.dataNascimento > new Date().toISOString().slice(0, 10)) {
        throw new Error("A data de nascimento não pode ser no futuro.");
    }
}

export function validarPet(p: IAdminPetForm) {
    if (!p.nome.trim()) throw new Error("Informe o nome do pet.");
    if (p.nome.trim().length > 50) throw new Error("O nome do pet pode ter no máximo 50 caracteres.");
    if (!p.especie) throw new Error("Escolha a espécie do pet.");
    if (p.especie === "Cachorro" && !p.porte) throw new Error("Escolha o porte do cachorro: ele define a cota de ração.");
    if (p.microchip.trim().length > 19) throw new Error("O microchip pode ter no máximo 19 caracteres.");
    if (p.sinPatinhas.trim().length > 15) throw new Error("O SinPatinhas pode ter no máximo 15 caracteres.");
}

// ---------------------------------------------------------------------------
// Mocks (sem servidor)
// ---------------------------------------------------------------------------

function petDoForm(id: number, p: IAdminPetForm): IAdminPet {
    return {
        id,
        nome: p.nome.trim(),
        especie: p.especie as EspeciePet,
        porte: p.porte || "Pequeno",
        porteInformado: !!p.porte,
        idade: p.idade || null,
        sexo: (p.sexo || null) as SexoPet | null,
        castrado: simNao(p.castrado),
        vacinado: simNao(p.vacinado),
        microchip: p.microchip.trim() || null,
        sinPatinhas: p.sinPatinhas.trim() || null,
    };
}

const proximoIdPet = () => Math.max(0, ...mockDonatarios.flatMap(d => d.pets.map(p => p.id))) + 1;

function aplicarFormNoMock(d: IAdminDonatario, f: IAdminDonatarioForm) {
    d.nome = f.nome.trim();
    d.cadUnico = mascaraCadUnico(f.cadUnico);
    d.dataNascimento = f.dataNascimento;
    d.telefone = f.telefone.trim();
    d.email = f.email.trim();
    if (somenteDigitos(f.cep) !== somenteDigitos(d.cep ?? "")) {
        d.cep = f.cep ? mascaraCep(f.cep) : "";
        d.endereco = d.cep ? `CEP ${d.cep}` : "Não informado";
    }
}

function donatarioDoMock(id: number) {
    const d = mockDonatarios.find(x => x.id === id);
    if (!d) throw new Error("Donatário não encontrado.");
    return d;
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export async function listarDonatarios(): Promise<IAdminDonatario[]> {
    if (!usarServidor) return [...mockDonatarios];
    const dados = await apiGet<IDonatarioBanco[]>("/admin/donatarios");
    return dados.map(doBanco);
}

export async function cadastrarDonatario(form: IAdminDonatarioForm, pets: IAdminPetForm[]): Promise<IAdminDonatario> {
    validarDonatario(form);
    pets.forEach(validarPet);

    if (usarServidor) {
        const criado = await apiPost<IDonatarioBanco>("/admin/donatarios", {
            ...donatarioParaBanco(form),
            animais: pets.map(petParaBanco),
        });
        return doBanco(criado);
    }

    const cpf = formatarDocumento(form.cpf);
    if (mockDonatarios.some(d => somenteDigitos(d.cpf) === somenteDigitos(cpf))) {
        throw new Error(`Já existe uma pessoa com o CPF ${cpf}.`);
    }
    const novo: IAdminDonatario = {
        id: Math.max(0, ...mockDonatarios.map(d => d.id)) + 1,
        nome: "", cpf, telefone: "", endereco: "Não informado", pets: [],
    };
    aplicarFormNoMock(novo, form);
    pets.forEach(p => novo.pets.push(petDoForm(proximoIdPet(), p)));
    mockDonatarios.push(novo);
    return novo;
}

// Mudanças nos pets feitas no modal de edição (só são gravadas no "Salvar")
export interface IMudancasPets {
    novos: IAdminPetForm[];
    alterados: { id: number; form: IAdminPetForm }[];
    removidos: number[];
}

export async function atualizarDonatario(id: number, form: IAdminDonatarioForm, pets: IMudancasPets): Promise<void> {
    validarDonatario(form);
    pets.novos.forEach(validarPet);
    pets.alterados.forEach(p => validarPet(p.form));

    if (usarServidor) {
        await apiPut(`/admin/donatarios/${id}`, donatarioParaBanco(form));
        for (const idPet of pets.removidos) await apiDelete(`/admin/animais/${idPet}`);
        for (const p of pets.alterados) await apiPut(`/admin/animais/${p.id}`, petParaBanco(p.form));
        for (const p of pets.novos) await apiPost(`/admin/donatarios/${id}/animais`, petParaBanco(p));
        return;
    }

    const d = donatarioDoMock(id);
    aplicarFormNoMock(d, form);
    d.pets = d.pets
        .filter(p => !pets.removidos.includes(p.id))
        .map(p => {
            const alterado = pets.alterados.find(a => a.id === p.id);
            return alterado ? petDoForm(p.id, alterado.form) : p;
        });
    pets.novos.forEach(p => d.pets.push(petDoForm(proximoIdPet(), p)));
}

// Devolve quantos pets foram excluídos junto
export async function excluirDonatario(id: number): Promise<number> {
    if (usarServidor) {
        const r = await apiDelete<{ animaisExcluidos: number }>(`/admin/donatarios/${id}`);
        return r.animaisExcluidos;
    }

    const d = donatarioDoMock(id);
    // Mesma regra do servidor: quem tem agendamento no histórico não é excluído
    const agendamentos = mockSolicitacoesRetirada.filter(s => s.donatarioId === id).length;
    if (agendamentos > 0) {
        throw new Error(`Não é possível excluir: o donatário tem ${agendamentos} agendamento(s) no histórico.`);
    }
    mockDonatarios.splice(mockDonatarios.indexOf(d), 1);
    return d.pets.length;
}

// ---------------------------------------------------------------------------
// Atendimento (só mocks por enquanto)
// ---------------------------------------------------------------------------

// Busca por parte do nome ou do CPF (com ou sem pontuação)
export async function buscarDonatarios(termo: string): Promise<IAdminDonatario[]> {
    const nome = termo.trim().toLowerCase();
    const cpf = somenteDigitos(termo);
    if (!nome) return [];
    return mockDonatarios.filter(d =>
        d.nome.toLowerCase().includes(nome) ||
        (cpf.length > 0 && somenteDigitos(d.cpf).includes(cpf))
    );
}
