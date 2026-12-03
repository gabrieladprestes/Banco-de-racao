import { IAdminEstoque } from "../interfaces/adminEstoque.interface";
import { IAdminLoteEntregue } from "../interfaces/adminSolicitacao.interface";
import { mockEstoque } from "./mocks/estoque.mock";
import { mockSolicitacoesRetirada } from "./mocks/retiradas.mock";
import { produtoPorCodigo } from "./mocks/produtos.mock";
import { disponivelParaLiberar, distribuirReserva, loteCorrespondente, prefixoLote, statusValidade, totalReservado } from "../utils/estoqueUtils";
import { getTodayDate } from "../utils/dateUtils";
import { somenteDigitos } from "../utils/textoUtils";
import { carregarDados } from "./dados";
import { apiPost, usarServidor } from "./api";
import { usuarioLogado } from "./sessao";


export async function buscarEstoque(): Promise<IAdminEstoque[]> {
    return structuredClone((await carregarDados()).estoque);
}


function itemDoEstoque(codigoProduto: string) {
    let item = mockEstoque.find(e => e.codigo === codigoProduto);
    if (!item) {
        const produto = produtoPorCodigo(codigoProduto);
        if (!produto) throw new Error(`Produto ${codigoProduto} não está cadastrado.`);
        item = { id: produto.id, codigo: produto.codigo, nome: produto.nome, tipo: produto.tipo, unidade: produto.unidade, lotes: [] };
        mockEstoque.push(item);
    }
    return item;
}

export function incluirNoEstoque(codigoProduto: string) {
    itemDoEstoque(codigoProduto);
}

function redistribuirReserva(item: IAdminEstoque, total: number) {
    distribuirReserva(item.lotes, total);
}

export async function descartarLote(codigoProduto: string, loteInterno: string) {
    if (usarServidor) {
        const r = await apiPost<{ quantidade: number }>(`/admin/lotes/${Number(somenteDigitos(loteInterno))}/descarte`, { responsavel: usuarioLogado });
        return r.quantidade;
    }
    const item = mockEstoque.find(e => e.codigo === codigoProduto);
    const lote = item?.lotes.find(l => l.lote === loteInterno);
    if (!item || !lote) throw new Error(`Lote ${loteInterno} não encontrado.`);
    if (statusValidade(lote.validade) !== "vencido") throw new Error(`O lote ${loteInterno} ainda está dentro da validade.`);
    if (lote.saldoEstoque <= 0) throw new Error(`O lote ${loteInterno} já está sem saldo.`);
    const quantidade = lote.saldoEstoque;
    lote.saldoEstoque = 0;
    lote.saldoReservado = 0;
    lote.descartadoEm = getTodayDate();
    return quantidade;
}

export function disponivelProduto(codigoProduto: string) {
    const item = mockEstoque.find(e => e.codigo === codigoProduto);
    return item ? disponivelParaLiberar(item.lotes) : 0;
}

export function reservarEstoque(codigoProduto: string, quantidade: number) {
    const item = itemDoEstoque(codigoProduto);
    if (quantidade > disponivelParaLiberar(item.lotes)) {
        throw new Error(`${item.nome}: estoque disponível insuficiente (disponível ${disponivelParaLiberar(item.lotes)}).`);
    }
    redistribuirReserva(item, totalReservado(item.lotes) + quantidade);
}

export function liberarReserva(codigoProduto: string, quantidade: number) {
    const item = itemDoEstoque(codigoProduto);
    redistribuirReserva(item, Math.max(totalReservado(item.lotes) - quantidade, 0));
}

function proximoLoteInterno(tipo: string) {
    const prefixo = prefixoLote(tipo);
    const numeros = mockEstoque
        .flatMap(e => e.lotes)
        .filter(l => l.lote.startsWith(prefixo))
        .map(l => Number(l.lote.slice(prefixo.length)) || 0);
    return `${prefixo}${String(Math.max(0, ...numeros) + 1).padStart(3, "0")}`;
}

export function entradaEstoque(codigoProduto: string, loteFabricante: string, validade: string, quantidade: number) {
    const item = itemDoEstoque(codigoProduto);
    const reservado = totalReservado(item.lotes);
    const existente = loteCorrespondente(item.lotes, loteFabricante, validade);
    let resultado;
    if (existente) {
        existente.saldoEstoque += quantidade;
        resultado = { lote: existente.lote, loteFabricante: existente.loteFabricante, novo: false };
    } else {
        const lote = proximoLoteInterno(item.tipo);
        const fabricante = loteFabricante.trim().toUpperCase() || undefined;
        item.lotes.push({ lote, loteFabricante: fabricante, saldoEstoque: quantidade, saldoReservado: 0, validade });
        resultado = { lote, loteFabricante: fabricante, novo: true };
    }
    redistribuirReserva(item, reservado);
    return resultado;
}

export function disponivelParaEntrega(codigoProduto: string, reservaPropria: number) {
    return disponivelProduto(codigoProduto) + reservaPropria;
}

export function validarSaida(codigoProduto: string, lotes: IAdminLoteEntregue[], reservaPropria: number) {
    const item = itemDoEstoque(codigoProduto);
    const vistos = new Set<string>();
    for (const escolhido of lotes) {
        const lote = item.lotes.find(l => l.lote === escolhido.lote);
        if (!lote) throw new Error(`${item.nome}: escolha um lote válido.`);
        if (vistos.has(lote.lote)) throw new Error(`${item.nome}: o lote ${lote.lote} foi escolhido mais de uma vez.`);
        vistos.add(lote.lote);
        if (statusValidade(lote.validade) === "vencido") throw new Error(`${item.nome}: o lote ${lote.lote} está vencido.`);
        if (!(escolhido.quantidade > 0)) throw new Error(`${item.nome}: informe a quantidade do lote ${lote.lote}.`);
        if (escolhido.quantidade > lote.saldoEstoque) {
            throw new Error(`${item.nome}: o lote ${lote.lote} só tem ${lote.saldoEstoque} em estoque.`);
        }
    }
    const total = lotes.reduce((acc, l) => acc + l.quantidade, 0);
    const limite = disponivelParaEntrega(codigoProduto, reservaPropria);
    if (total > limite) {
        throw new Error(`${item.nome}: só ${limite} podem sair; o restante está reservado para outras retiradas.`);
    }
}

export function baixaEstoque(codigoProduto: string, lotes: IAdminLoteEntregue[], reservaPropria: number) {
    validarSaida(codigoProduto, lotes, reservaPropria);
    const item = itemDoEstoque(codigoProduto);
    const reservaRestante = Math.max(totalReservado(item.lotes) - reservaPropria, 0);
    const usados = lotes.map(escolhido => {
        const lote = item.lotes.find(l => l.lote === escolhido.lote)!;
        lote.saldoEstoque -= escolhido.quantidade;
        return { lote: lote.lote, loteFabricante: lote.loteFabricante, quantidade: escolhido.quantidade };
    });
    redistribuirReserva(item, reservaRestante);
    return usados;
}

(function inicializarReservas() {
    const reservaPorProduto = new Map<string, number>();
    mockSolicitacoesRetirada
        .filter(s => s.status === "aprovado")
        .flatMap(s => s.itens)
        .forEach(i => reservaPorProduto.set(i.codigoProduto, (reservaPorProduto.get(i.codigoProduto) ?? 0) + i.quantidade));
    mockEstoque.forEach(item => redistribuirReserva(item, reservaPorProduto.get(item.codigo) ?? 0));
})();
