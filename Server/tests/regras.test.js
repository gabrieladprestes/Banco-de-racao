// Testes unitários das regras do domínio (utils/regras.js e montagem do /admin/dados)
const r = require("../utils/regras");
const { ErroRequisicao } = require("../utils/erros");

jest.mock("../config/database", () => ({ sql: {}, semTransacao: jest.fn(), emTransacao: jest.fn() }));
const { montarDados } = require("../controllers/dadosAdminController");

describe("lotes e códigos", () => {
    test("lote interno usa o prefixo do tipo do produto", () => {
        expect(r.loteInterno("Ração", 7)).toBe("L007");
        expect(r.loteInterno("Medicamento", 12)).toBe("M012");
        expect(r.loteInterno("Petisco", 3)).toBe("P003");
        expect(r.loteInterno("Outros", 5)).toBe("O005");
    });
    test("id do lote sai dos dígitos do código", () => {
        expect(r.idDoLoteInterno("L007")).toBe(7);
        expect(r.idDoLoteInterno("")).toBe(0);
        expect(r.idDoLoteInterno(undefined)).toBe(0);
    });
    test("código do agendamento usa o ano da data", () => {
        expect(r.codigoAgendamento(7, "2026-05-10")).toBe("AG-2026-007");
    });
    test("retirada aceita o nome antigo 'Retirar'", () => {
        expect(r.ehRetirada("Retirada")).toBe(true);
        expect(r.ehRetirada("Retirar")).toBe(true);
        expect(r.ehRetirada("Doacao")).toBe(false);
    });
    test("responsável padrão é Administrador", () => {
        expect(r.responsavel("")).toBe("Administrador");
        expect(r.responsavel("Ana")).toBe("Ana");
    });
    test("castrado do formulário do site", () => {
        expect(r.castradoDoFormulario("1")).toBe(1);
        expect(r.castradoDoFormulario("0")).toBe(0);
        expect(r.castradoDoFormulario("")).toBeNull();
    });
});

describe("dados de entrada", () => {
    test("dadosAnimal valida e converte", () => {
        expect(r.dadosAnimal({ nome: " Bolt ", especie: "Canino", castrado: "1", porte: "" })).toEqual({
            nome: "Bolt", especie: "Canino", porte: null, idade: null, sexo: null,
            castrado: true, vacinado: null, microchip: null, sinPatinhas: null,
        });
    });
    test("dadosAnimal sem espécie dá erro 400", () => {
        expect(() => r.dadosAnimal({ nome: "Bolt" })).toThrow(ErroRequisicao);
    });
    test("dadosPessoa formata o CEP", () => {
        expect(r.dadosPessoa({ nome: "Ana", cep: "18110000" })).toEqual({ nome: "Ana", email: null, telefone: null, cep: "18110-000" });
    });
    test("dadosProduto confere tipo e unidade", () => {
        expect(r.dadosProduto({ nome: "Ração X", tipo: "Ração", unidade: "kg" })).toEqual({ nome: "Ração X", tipo: "Ração", unidade: "kg", descricao: null });
        expect(() => r.dadosProduto({ nome: "X", tipo: "Brinquedo", unidade: "kg" })).toThrow("Escolha o tipo: Ração, Medicamento, Petisco, Outros.");
        expect(() => r.dadosProduto({ nome: "X", tipo: "Ração", unidade: "litro" })).toThrow("A unidade deve ser kg, g ou un.");
        expect(r.dadosProduto({ nome: "Petisco", tipo: "Petisco", unidade: "g" }).unidade).toBe("g");
    });
});

describe("montarDados (GET /admin/dados)", () => {
    test("agrupa itens e movimentações por agendamento e separa descartes", () => {
        const dados = montarDados({
            produtos: [{ Id_produto: "1", Codigo: "RC001", Ativo: true }],
            lotes: [{ Id_lote_produto: "5", Id_produto: "1", Quantidade: null }],
            agendamentos: [{ Id_agendamento: "3", Id_usuario: null, Sem_agendamento: 1, Data_solicitacao: "2026-02-01" }],
            itens: [{ Id_agendamento: "3", Id_produto: "1", Quantidade: "4" }],
            movimentos: [
                { Id_movimentacao: "9", Tipo: "Doacao", Id_agendamento: "3", Id_lote_produto: "5", Quantidade: "4" },
                { Id_movimentacao: "10", Tipo: "Descarte", Id_agendamento: null, Id_lote_produto: "5", Quantidade: "2" },
            ],
        });
        expect(dados.lotes[0].Quantidade).toBe(0);
        const ag = dados.agendamentos[0];
        expect(ag.Codigo).toBe("AG-2026-003");
        expect(ag.Sem_agendamento).toBe(true);
        expect(ag.Itens).toEqual([{ Id_produto: 1, Quantidade: 4 }]);
        expect(ag.Movimentacoes).toHaveLength(1);
        expect(ag.Movimentacoes[0].Lotes).toEqual([{ Id_lote_produto: 5, Quantidade: 4 }]);
        expect(dados.descartes).toHaveLength(1);
        expect(dados.descartes[0].Id_movimentacao).toBe(10);
    });
});
