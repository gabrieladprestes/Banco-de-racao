import { IAdminProduto } from "../interfaces/adminProduto.interface";
import { mockProdutos } from "./mocks/produtos.mock";
import { mockEstoque } from "./mocks/estoque.mock";
import { incluirNoEstoque } from "./estoque.service";
import { carregarDados } from "./dados";
import { apiPost, apiPut, usarServidor } from "./api";


export type IAdminProdutoForm = Omit<IAdminProduto, "id" | "ativo">;

export async function buscarProdutos(): Promise<IAdminProduto[]> {
    return structuredClone((await carregarDados()).produtos);
}

const PREFIXO_CODIGO: Record<string, string> = { "Ração": "R", "Medicamento": "M", "Petisco": "P", "Outros": "O" };

export function sugerirCodigo(tipo: string, produtos: IAdminProduto[]) {
    const prefixo = PREFIXO_CODIGO[tipo];
    if (!prefixo) return "";
    const padrao = new RegExp(`^${prefixo}(\\d{3})$`);
    const numeros = produtos.map(p => p.codigo.match(padrao)?.[1]).filter(Boolean).map(Number);
    return `${prefixo}${String(Math.max(0, ...numeros) + 1).padStart(3, "0")}`;
}

export function saldoDoProduto(codigo: string) {
    return (mockEstoque.find(e => e.codigo === codigo)?.lotes ?? []).reduce((acc, l) => acc + l.saldoEstoque, 0);
}

const normalizar = (texto: string) => texto.trim().toLowerCase();

function validar(dados: IAdminProdutoForm, idAtual?: number) {
    const nome = dados.nome.trim();
    if (!nome || !dados.tipo) throw new Error("Preencha nome e tipo.");
    if (!["kg", "g", "un"].includes(dados.unidade)) throw new Error("A unidade deve ser kg, g ou un.");
    if (mockProdutos.some(p => p.id !== idAtual && normalizar(p.nome) === normalizar(nome) && p.tipo === dados.tipo)) {
        throw new Error(`Já existe "${nome}" no tipo ${dados.tipo}.`);
    }
}

function produtoPorId(id: number) {
    const produto = mockProdutos.find(p => p.id === id);
    if (!produto) throw new Error("Produto não encontrado. Atualize a página.");
    return produto;
}

export async function cadastrarProduto(dados: IAdminProdutoForm): Promise<IAdminProduto> {
    const codigo = dados.codigo.trim().toUpperCase();
    if (!codigo) throw new Error("Preencha o código.");
    if (!/^[A-Z0-9-]{2,12}$/.test(codigo)) throw new Error("O código deve ter de 2 a 12 letras ou números (ex.: R001).");
    if (usarServidor) {
        if (!dados.nome.trim() || !dados.tipo) throw new Error("Preencha nome e tipo.");
        const r = await apiPost<{ Id_produto: number }>("/admin/produtos", { ...dados, codigo });
        return { ...dados, id: r.Id_produto, codigo, nome: dados.nome.trim(), descricao: dados.descricao.trim(), ativo: true };
    }
    if (mockProdutos.some(p => p.codigo === codigo)) throw new Error(`Já existe um produto com o código ${codigo}.`);
    validar(dados);

    const produto: IAdminProduto = {
        ...dados,
        id: Math.max(0, ...mockProdutos.map(p => p.id)) + 1,
        codigo,
        nome: dados.nome.trim(),
        descricao: dados.descricao.trim(),
        ativo: true,
    };
    mockProdutos.push(produto);
    incluirNoEstoque(codigo);
    return structuredClone(produto);
}

export async function atualizarProduto(id: number, dados: IAdminProdutoForm): Promise<IAdminProduto> {
    if (usarServidor) {
        if (!dados.nome.trim() || !dados.tipo) throw new Error("Preencha nome e tipo.");
        await apiPut(`/admin/produtos/${id}`, dados);
        return { ...dados, id, nome: dados.nome.trim(), descricao: dados.descricao.trim(), ativo: true };
    }
    const produto = produtoPorId(id);
    validar(dados, id);
    if (dados.unidade !== produto.unidade && saldoDoProduto(produto.codigo) > 0) {
        throw new Error(`${produto.nome} tem saldo em estoque: a unidade não pode mudar.`);
    }
    produto.nome = dados.nome.trim();
    produto.tipo = dados.tipo;
    produto.unidade = dados.unidade;
    produto.descricao = dados.descricao.trim();

    const item = mockEstoque.find(e => e.codigo === produto.codigo);
    if (item) {
        item.nome = produto.nome;
        item.tipo = produto.tipo;
        item.unidade = produto.unidade;
    }
    return structuredClone(produto);
}

export async function alterarSituacaoProduto(id: number, ativo: boolean): Promise<IAdminProduto> {
    if (usarServidor) {
        await apiPut(`/admin/produtos/${id}/situacao`, { ativo });
        const produto = (await buscarProdutos()).find(p => p.id === id);
        if (!produto) throw new Error("Produto não encontrado. Atualize a página.");
        return produto;
    }
    const produto = produtoPorId(id);
    produto.ativo = ativo;
    return structuredClone(produto);
}
