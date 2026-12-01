import { IAdminDoador, IAdminDoadorForm, TipoPessoa } from "../interfaces/adminDoador.interface";
import { IAdminDoadorCadastro } from "../interfaces/adminSolicitacao.interface";
import { formatarDocumento, mascaraCep, somenteDigitos } from "../utils/textoUtils";
import { mockDoadores } from "./mocks/doadores.mock";
import { mockHistoricoDoacoes, mockSolicitacoesDoacao } from "./mocks/doacoes.mock";
import { apiDelete, apiGet, apiPost, apiPut, dataDoBanco, usarServidor } from "./api";

// CRUD de doadores. Com o servidor configurado (ver services/api.ts) tudo vai para o banco:
//
//   GET    /admin/doadores       lista (com o histórico de doações)
//   POST   /admin/doadores       cadastra pessoa física (CPF) ou jurídica (CNPJ)
//   PUT    /admin/doadores/:id   altera os dados de contato (o CPF/CNPJ não muda)
//   DELETE /admin/doadores/:id   exclui (se não tiver agendamentos)
//
// Sem servidor, as mesmas funções alteram os mocks (em memória: o F5 volta ao original).

// Formato que o servidor devolve em GET /admin/doadores (nomes do banco)
interface IDoadorBanco {
    Id_usuario: number;
    Nome: string | null;
    Email: string | null;
    Telefone: string | null;
    CEP: string | null;
    CPF: string | null;
    CNPJ: string | null;
    Doacoes: {
        Id_agendamento: number;
        Id_lote_produto: number;
        Data_agendada: string | null;
        Produto: string | null;
        Peso: string | null;
        Categoria: string | null;
        Quantidade: number | null;
    }[];
}

function doBanco(d: IDoadorBanco): IAdminDoador {
    return {
        id: Number(d.Id_usuario),
        nome: d.Nome ?? "(sem nome)",
        tipoPessoa: d.CNPJ ? "PJ" : "PF",
        cpfCnpj: d.CNPJ ?? d.CPF ?? "",
        telefone: d.Telefone ?? "",
        email: d.Email ?? "",
        cep: d.CEP ?? "",
        endereco: d.CEP ? `CEP ${d.CEP}` : "Não informado",
        historicoDoacoes: d.Doacoes.map(doacao => ({
            // um agendamento pode ter vários lotes: a chave junta os dois
            id: Number(doacao.Id_agendamento) * 100000 + Number(doacao.Id_lote_produto),
            // ex.: "Ração Média 280g (Ração úmida)"
            tipo: [doacao.Produto, doacao.Peso].filter(Boolean).join(" ") + (doacao.Categoria ? ` (${doacao.Categoria})` : ""),
            // o banco conta unidades/sacos do produto, não kg
            quantidade: Number(doacao.Quantidade ?? 0),
            data: dataDoBanco(doacao.Data_agendada),
        })),
    };
}

// Cadastro do doador + histórico de doações
export async function listarDoadores(): Promise<IAdminDoador[]> {
    if (!usarServidor) {
        return mockDoadores.map(d => ({
            ...d,
            tipoPessoa: tipoPeloDocumento(d.cpfCnpj),
            historicoDoacoes: mockHistoricoDoacoes
                .filter(h => h.cpfCnpj === d.cpfCnpj)
                .flatMap(h => h.itens.map((item, i) => ({
                    id: h.id * 100 + i,
                    tipo: item.nome,
                    quantidade: item.quantidade,
                    data: h.dataRecebimento,
                }))),
        }));
    }
    const dados = await apiGet<IDoadorBanco[]>("/admin/doadores");
    return dados.map(doBanco);
}

// ---------------------------------------------------------------------------
// Cadastro, edição e exclusão
// ---------------------------------------------------------------------------

const tipoPeloDocumento = (doc: string): TipoPessoa => (somenteDigitos(doc).length === 14 ? "PJ" : "PF");

export const DOADOR_VAZIO: IAdminDoadorForm = { tipoPessoa: "PF", documento: "", nome: "", telefone: "", email: "", cep: "" };

export function doadorParaForm(d: IAdminDoador): IAdminDoadorForm {
    return { tipoPessoa: d.tipoPessoa, documento: d.cpfCnpj, nome: d.nome, telefone: d.telefone, email: d.email ?? "", cep: d.cep ?? "" };
}

// As mesmas regras do servidor, para avisar antes de enviar
export function validarDoador(f: IAdminDoadorForm) {
    if (!f.nome.trim()) throw new Error(f.tipoPessoa === "PJ" ? "Informe a razão social." : "Informe o nome.");
    if (f.nome.trim().length > 100) throw new Error("O nome pode ter no máximo 100 caracteres.");
    const digitos = somenteDigitos(f.documento).length;
    if (f.tipoPessoa === "PF" && digitos !== 11) throw new Error("O CPF deve ter 11 dígitos.");
    if (f.tipoPessoa === "PJ" && digitos !== 14) throw new Error("O CNPJ deve ter 14 dígitos.");
    if (f.email.trim().length > 50) throw new Error("O e-mail pode ter no máximo 50 caracteres.");
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) throw new Error("E-mail inválido.");
    if (f.cep && somenteDigitos(f.cep).length !== 8) throw new Error("O CEP deve ter 8 dígitos.");
}

function doadorParaBanco(f: IAdminDoadorForm) {
    return {
        tipoPessoa: f.tipoPessoa,
        documento: f.documento,
        nome: f.nome.trim(),
        telefone: f.telefone.trim() || null,
        email: f.email.trim() || null,
        cep: f.cep || null,
    };
}

function aplicarFormNoMock(d: IAdminDoadorCadastro, f: IAdminDoadorForm) {
    d.nome = f.nome.trim();
    d.telefone = f.telefone.trim();
    d.email = f.email.trim();
    if (somenteDigitos(f.cep) !== somenteDigitos(d.cep ?? "")) {
        d.cep = f.cep ? mascaraCep(f.cep) : "";
        d.endereco = d.cep ? `CEP ${d.cep}` : "Não informado";
    }
}

function doadorDoMock(id: number) {
    const d = mockDoadores.find(x => x.id === id);
    if (!d) throw new Error("Doador não encontrado.");
    return d;
}

// Devolve o nome cadastrado
export async function cadastrarDoador(form: IAdminDoadorForm): Promise<{ id: number; nome: string }> {
    validarDoador(form);
    if (usarServidor) {
        const criado = await apiPost<IDoadorBanco>("/admin/doadores", doadorParaBanco(form));
        return { id: Number(criado.Id_usuario), nome: criado.Nome ?? form.nome.trim() };
    }

    const doc = formatarDocumento(form.documento);
    if (mockDoadores.some(d => somenteDigitos(d.cpfCnpj) === somenteDigitos(doc))) {
        throw new Error(`Já existe uma pessoa com o ${form.tipoPessoa === "PJ" ? "CNPJ" : "CPF"} ${doc}.`);
    }
    const novo: IAdminDoadorCadastro = { id: Math.max(0, ...mockDoadores.map(d => d.id)) + 1, nome: "", cpfCnpj: doc, telefone: "", endereco: "Não informado" };
    aplicarFormNoMock(novo, form);
    mockDoadores.push(novo);
    return { id: novo.id, nome: novo.nome };
}

export async function atualizarDoador(id: number, form: IAdminDoadorForm): Promise<void> {
    validarDoador(form);
    if (usarServidor) {
        await apiPut(`/admin/doadores/${id}`, doadorParaBanco(form));
        return;
    }
    aplicarFormNoMock(doadorDoMock(id), form);
}

export async function excluirDoador(id: number): Promise<void> {
    if (usarServidor) {
        await apiDelete(`/admin/doadores/${id}`);
        return;
    }
    const d = doadorDoMock(id);
    // Mesma regra do servidor: quem tem agendamento no histórico não é excluído
    const agendamentos = new Set([
        ...mockSolicitacoesDoacao.filter(s => s.doadorId === id).map(s => s.codigoAgendamento),
        ...mockHistoricoDoacoes
            .filter(h => !h.doadorNaoCadastrado && somenteDigitos(h.cpfCnpj) === somenteDigitos(d.cpfCnpj))
            .map(h => h.codigoAgendamento),
    ]).size;
    if (agendamentos > 0) {
        throw new Error(`Não é possível excluir: o doador tem ${agendamentos} agendamento(s) no histórico.`);
    }
    mockDoadores.splice(mockDoadores.indexOf(d), 1);
}

// ---------------------------------------------------------------------------
// Atendimento
// ---------------------------------------------------------------------------

// Doadores cadastrados, sem o histórico
export async function listarDoadoresCadastro(): Promise<IAdminDoadorCadastro[]> {
    if (!usarServidor) return structuredClone(mockDoadores);
    return (await listarDoadores()).map(d => ({
        id: d.id, nome: d.nome, cpfCnpj: d.cpfCnpj, telefone: d.telefone, endereco: d.endereco, email: d.email, cep: d.cep,
    }));
}

// Busca por parte do nome ou do CPF/CNPJ (com ou sem pontuação)
export async function buscarDoadores(termo: string): Promise<IAdminDoadorCadastro[]> {
    const nome = termo.trim().toLowerCase();
    const documento = somenteDigitos(termo);
    if (!nome) return [];
    return (await listarDoadoresCadastro()).filter(d =>
        d.nome.toLowerCase().includes(nome) ||
        (documento.length > 0 && somenteDigitos(d.cpfCnpj).includes(documento))
    );
}
