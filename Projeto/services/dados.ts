import { IAdminProduto } from "../interfaces/adminProduto.interface";
import { IAdminEstoque } from "../interfaces/adminEstoque.interface";
import { IAdminDonatario } from "../interfaces/adminDonatario.interface";
import { IAdminHistoricoDoacao } from "../interfaces/adminHistoricoDoacao.interface";
import { IAdminHistoricoItem, IAdminHistoricoRetirada } from "../interfaces/adminHistoricoRetirada.interface";
import { IAdminDoadorCadastro, IAdminSolicitacaoDoacao, IAdminSolicitacaoRetirada } from "../interfaces/adminSolicitacao.interface";
import { mockProdutos } from "./mocks/produtos.mock";
import { mockEstoque } from "./mocks/estoque.mock";
import { mockRetiradas, mockSolicitacoesRetirada } from "./mocks/retiradas.mock";
import { mockHistoricoDoacoes, mockSolicitacoesDoacao } from "./mocks/doacoes.mock";
import { mockDonatarios } from "./mocks/donatarios.mock";
import { mockDoadores } from "./mocks/doadores.mock";
import { apiGet, usarServidor } from "./api";
import { listarDonatarios } from "./donatarios.service";
import { listarDoadores } from "./doadores.service";
import { distribuirReserva, prefixoLote } from "../utils/estoqueUtils";
import { COTA_MENSAL_KG, PRODUTO_POR_ESPECIE } from "./atendimento.service";


export interface IDadosAdmin {
    produtos: IAdminProduto[];
    estoque: IAdminEstoque[];
    solicitacoesRetirada: IAdminSolicitacaoRetirada[];
    retiradas: IAdminHistoricoRetirada[];
    solicitacoesDoacao: IAdminSolicitacaoDoacao[];
    historicoDoacoes: IAdminHistoricoDoacao[];
    donatarios: IAdminDonatario[];
    doadores: IAdminDoadorCadastro[];
    pessoas: Map<number, { nome: string; cpfCnpj: string; telefone: string }>;
}


interface IProdutoBanco {
    Id_produto: number;
    Codigo: string | null;
    Nome: string | null;
    Tipo: string | null;
    Unidade: string | null;
    Descricao: string | null;
    Ativo: boolean;
}

interface ILoteBanco {
    Id_lote_produto: number;
    Id_produto: number;
    Lote: string | null;
    Quantidade: number;
    Validade: string | null;
    Descartado_em: string | null;
}

interface IMovimentacaoBanco {
    Id_movimentacao: number;
    Tipo: string;
    Id_agendamento: number | null;
    Data: string | null;
    Responsavel: string | null;
    Lotes: { Id_lote_produto: number; Quantidade: number }[];
}

interface IAgendamentoBanco {
    Id_agendamento: number;
    Codigo: string;
    Tipo: string | null;
    Status: string | null;
    Id_usuario: number | null;
    Observacao: string | null;
    Sem_agendamento: boolean;
    Data_agendada: string | null;
    Data_solicitacao: string | null;
    Doador_nome: string | null;
    Doador_documento: string | null;
    Doador_telefone: string | null;
    Nome: string | null;
    Telefone: string | null;
    CPF: string | null;
    CNPJ: string | null;
    Itens: { Id_produto: number; Quantidade: number }[];
    Movimentacoes: IMovimentacaoBanco[];
}

interface IDadosBanco {
    hoje: string;
    produtos: IProdutoBanco[];
    lotes: ILoteBanco[];
    agendamentos: IAgendamentoBanco[];
}

const STATUS_RETIRADA: IAdminSolicitacaoRetirada["status"][] = ["pendente", "aprovado", "recusado", "entregue", "cancelado"];
const STATUS_DOACAO: IAdminSolicitacaoDoacao["status"][] = ["pendente", "aprovado", "recusado", "recebido"];

const ehRetirada = (tipo: string | null) => tipo === "Retirada" || tipo === "Retirar";

export const loteInternoDoBanco = (tipo: string, idLote: number) => `${prefixoLote(tipo)}${String(idLote).padStart(3, "0")}`;

function montar(banco: IDadosBanco, donatarios: IAdminDonatario[], doadores: IAdminDoadorCadastro[]): IDadosAdmin {
    const produtos: IAdminProduto[] = banco.produtos.map(p => ({
        id: p.Id_produto,
        codigo: p.Codigo ?? `PRD${p.Id_produto}`,
        nome: p.Nome ?? "(sem nome)",
        tipo: p.Tipo ?? "Outros",
        unidade: p.Unidade ?? "un",
        descricao: p.Descricao ?? "",
        ativo: p.Ativo,
    }));
    const produtoPorId = new Map(produtos.map(p => [p.id, p]));

    const estoque: IAdminEstoque[] = produtos.map(p => ({
        id: p.id, codigo: p.codigo, nome: p.nome, tipo: p.tipo, unidade: p.unidade,
        lotes: banco.lotes
            .filter(l => l.Id_produto === p.id)
            .map(l => ({
                lote: loteInternoDoBanco(p.tipo, l.Id_lote_produto),
                loteFabricante: l.Lote?.trim() || undefined,
                saldoEstoque: l.Quantidade,
                saldoReservado: 0,
                validade: l.Validade ?? "9999-12-31",
                descartadoEm: l.Descartado_em ?? undefined,
            })),
    }));
    const lotePorId = new Map(banco.lotes.map(l => [l.Id_lote_produto, l]));

    const pessoas: IDadosAdmin["pessoas"] = new Map();
    banco.agendamentos.forEach(a => {
        if (a.Id_usuario !== null && !pessoas.has(a.Id_usuario)) {
            pessoas.set(a.Id_usuario, { nome: a.Nome ?? "(sem nome)", cpfCnpj: a.CNPJ ?? a.CPF ?? "", telefone: a.Telefone ?? "" });
        }
    });

    const itensDoHistorico = (m: IMovimentacaoBanco): IAdminHistoricoItem[] =>
        m.Lotes.map(ml => {
            const lote = lotePorId.get(ml.Id_lote_produto);
            const produto = lote ? produtoPorId.get(lote.Id_produto) : undefined;
            return {
                codigo: produto?.codigo ?? "",
                nome: produto?.nome ?? "(produto removido)",
                tipo: produto?.tipo ?? "",
                lote: loteInternoDoBanco(produto?.tipo ?? "", ml.Id_lote_produto),
                loteFabricante: lote?.Lote?.trim() || undefined,
                quantidade: ml.Quantidade,
                unidade: produto?.unidade ?? "un",
            };
        });

    const itensPedidos = (a: IAgendamentoBanco) =>
        a.Itens.map(i => ({ codigoProduto: produtoPorId.get(i.Id_produto)?.codigo ?? "", quantidade: i.Quantidade }))
            .filter(i => i.codigoProduto);

    const solicitacoesRetirada: IAdminSolicitacaoRetirada[] = [];
    const retiradas: IAdminHistoricoRetirada[] = [];
    const solicitacoesDoacao: IAdminSolicitacaoDoacao[] = [];
    const historicoDoacoes: IAdminHistoricoDoacao[] = [];

    for (const a of banco.agendamentos) {
        const pessoa = a.Id_usuario !== null ? pessoas.get(a.Id_usuario) : undefined;
        const observacao = a.Observacao ?? undefined;

        if (ehRetirada(a.Tipo)) {
            let itens = itensPedidos(a);
            if (itens.length === 0 && a.Status === "pendente") {
                const pets = donatarios.find(d => d.id === a.Id_usuario)?.pets ?? [];
                const cota = new Map<string, number>();
                pets.forEach(p => {
                    const codigo = PRODUTO_POR_ESPECIE[p.especie];
                    cota.set(codigo, (cota.get(codigo) ?? 0) + COTA_MENSAL_KG[p.especie][p.porte]);
                });
                itens = [...cota].map(([codigoProduto, quantidade]) => ({ codigoProduto, quantidade }));
            }
            solicitacoesRetirada.push({
                id: a.Id_agendamento,
                codigoAgendamento: a.Codigo,
                donatarioId: a.Id_usuario ?? 0,
                itens,
                dataSolicitacao: a.Data_solicitacao ?? a.Data_agendada ?? banco.hoje,
                dataAgendada: a.Data_agendada ?? banco.hoje,
                status: STATUS_RETIRADA.find(s => s === a.Status) ?? "pendente",
                observacao,
            });
            a.Movimentacoes.filter(m => m.Tipo === "Retirada").forEach(m => retiradas.push({
                id: m.Id_movimentacao,
                codigoAgendamento: a.Codigo,
                donatario: pessoa?.nome ?? "(sem nome)",
                cpf: pessoa?.cpfCnpj ?? "",
                itens: itensDoHistorico(m),
                dataRetirada: m.Data ?? a.Data_agendada ?? banco.hoje,
                responsavel: m.Responsavel ?? "Administrador",
            }));
        } else {
            const itens = itensPedidos(a);
            const naoCadastrado = a.Id_usuario === null
                ? { nome: a.Doador_nome ?? "Doador não identificado", documento: a.Doador_documento ?? "", telefone: a.Doador_telefone ?? undefined }
                : undefined;
            solicitacoesDoacao.push({
                id: a.Id_agendamento,
                codigoAgendamento: a.Codigo,
                doadorId: a.Id_usuario ?? undefined,
                doadorNaoCadastrado: naoCadastrado,
                semAgendamento: a.Sem_agendamento || undefined,
                codigoProduto: itens[0]?.codigoProduto ?? "",
                quantidade: itens[0]?.quantidade ?? 0,
                dataProposta: a.Data_agendada ?? banco.hoje,
                status: STATUS_DOACAO.find(s => s === a.Status) ?? "pendente",
                observacao,
            });
            a.Movimentacoes.filter(m => m.Tipo === "Doacao").forEach(m => historicoDoacoes.push({
                id: m.Id_movimentacao,
                codigoAgendamento: a.Codigo,
                doador: naoCadastrado?.nome ?? pessoa?.nome ?? "(sem nome)",
                cpfCnpj: naoCadastrado?.documento ?? pessoa?.cpfCnpj ?? "",
                itens: itensDoHistorico(m),
                dataRecebimento: m.Data ?? a.Data_agendada ?? banco.hoje,
                responsavel: m.Responsavel ?? "Administrador",
                semAgendamento: a.Sem_agendamento || undefined,
                doadorNaoCadastrado: a.Id_usuario === null || undefined,
            }));
        }
    }

    const reservaPorProduto = new Map<string, number>();
    solicitacoesRetirada
        .filter(s => s.status === "aprovado")
        .flatMap(s => s.itens)
        .forEach(i => reservaPorProduto.set(i.codigoProduto, (reservaPorProduto.get(i.codigoProduto) ?? 0) + i.quantidade));
    estoque.forEach(item => distribuirReserva(item.lotes, reservaPorProduto.get(item.codigo) ?? 0));

    return { produtos, estoque, solicitacoesRetirada, retiradas, solicitacoesDoacao, historicoDoacoes, donatarios, doadores, pessoas };
}

export async function carregarDados(): Promise<IDadosAdmin> {
    if (!usarServidor) {
        return {
            produtos: mockProdutos,
            estoque: mockEstoque,
            solicitacoesRetirada: mockSolicitacoesRetirada,
            retiradas: mockRetiradas,
            solicitacoesDoacao: mockSolicitacoesDoacao,
            historicoDoacoes: mockHistoricoDoacoes,
            donatarios: mockDonatarios,
            doadores: mockDoadores,
            pessoas: new Map(),
        };
    }
    const [banco, donatarios, doadores] = await Promise.all([
        apiGet<IDadosBanco>("/admin/dados"),
        listarDonatarios(),
        listarDoadores(),
    ]);
    const cadastroDoadores: IAdminDoadorCadastro[] = doadores.map(d => ({
        id: d.id, nome: d.nome, cpfCnpj: d.cpfCnpj, telefone: d.telefone, endereco: d.endereco, email: d.email, cep: d.cep,
    }));
    return montar(banco, donatarios, cadastroDoadores);
}


export function produtoDe(dados: IDadosAdmin, codigo: string) {
    return dados.produtos.find(p => p.codigo === codigo);
}

export const nomeProdutoDe = (dados: IDadosAdmin, codigo: string) => produtoDe(dados, codigo)?.nome ?? (codigo || "Não informado");
export const unidadeProdutoDe = (dados: IDadosAdmin, codigo: string) => produtoDe(dados, codigo)?.unidade ?? "kg";

export function donatarioDe(dados: IDadosAdmin, id: number): IAdminDonatario {
    const d = dados.donatarios.find(x => x.id === id);
    if (d) return d;
    const p = dados.pessoas.get(id);
    return { id, nome: p?.nome ?? "(donatário não encontrado)", cpf: p?.cpfCnpj ?? "", telefone: p?.telefone ?? "", endereco: "", pets: [] };
}

export function doadorDe(dados: IDadosAdmin, id: number): IAdminDoadorCadastro {
    const d = dados.doadores.find(x => x.id === id);
    if (d) return d;
    const p = dados.pessoas.get(id);
    return { id, nome: p?.nome ?? "(doador não encontrado)", cpfCnpj: p?.cpfCnpj ?? "", telefone: p?.telefone ?? "", endereco: "" };
}

export function dadosDoadorDe(dados: IDadosAdmin, s: IAdminSolicitacaoDoacao) {
    if (s.doadorId !== undefined) return doadorDe(dados, s.doadorId);
    const d = s.doadorNaoCadastrado;
    return { nome: d?.nome ?? "Doador não identificado", cpfCnpj: d?.documento ?? "", telefone: d?.telefone ?? "" };
}
