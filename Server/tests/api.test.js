// Testes das rotas (supertest), sem banco: o acesso ao banco e os models são simulados (jest.mock)
const os = require("os");
const path = require("path");
const request = require("supertest");

process.env.UPLOAD_DIR = path.join(os.tmpdir(), "banco-racao-testes-img");

jest.mock("../config/database", () => ({
    sql: {},
    conectar: jest.fn(),
    semTransacao: jest.fn(async () => () => ({})),
    emTransacao: jest.fn(async acao => acao(() => ({}))),
}));
jest.mock("../models/historicoModel");
jest.mock("../models/reciboModel");
jest.mock("../models/agendamentoModel");
jest.mock("../models/produtoModel");

const historicoModel = require("../models/historicoModel");
const reciboModel = require("../models/reciboModel");
const agendamentoModel = require("../models/agendamentoModel");
const produtoModel = require("../models/produtoModel");
const app = require("../app");

beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.API_KEY;
});

describe("proteção por API Key", () => {
    test("sem API_KEY configurada, a rota fica liberada", async () => {
        historicoModel.listarPorTipo.mockResolvedValue([]);
        await request(app).get("/retirada").expect(200);
    });

    test("com API_KEY configurada, sem a chave dá 401", async () => {
        process.env.API_KEY = "segredo";
        const r = await request(app).get("/retirada").expect(401);
        expect(r.body.erro).toMatch(/x-api-key/);
        expect(historicoModel.listarPorTipo).not.toHaveBeenCalled();
    });

    test("com a chave errada dá 401 e com a certa passa", async () => {
        process.env.API_KEY = "segredo";
        historicoModel.listarPorTipo.mockResolvedValue([]);
        await request(app).get("/admin/dados").set("x-api-key", "errada").expect(401);
        await request(app).get("/retirada").set("x-api-key", "segredo").expect(200);
    });

    test("documentação é pública", async () => {
        process.env.API_KEY = "segredo";
        const r = await request(app).get("/api-docs.json").expect(200);
        expect(r.body.openapi).toBe("3.0.3");
        expect(r.body.components.securitySchemes.ApiKey.name).toBe("x-api-key");
    });
});

describe("histórico", () => {
    test("GET /doacao devolve a lista do model", async () => {
        historicoModel.listarPorTipo.mockResolvedValue([{ Id_agendamento: 1 }]);
        const r = await request(app).get("/doacao").expect(200);
        expect(r.body).toEqual([{ Id_agendamento: 1 }]);
        expect(historicoModel.listarPorTipo).toHaveBeenCalledWith(expect.any(Function), "Doacao");
    });

    test("erro no banco vira 500 com mensagem", async () => {
        historicoModel.listarPorTipo.mockRejectedValue(new Error("banco fora do ar"));
        jest.spyOn(console, "error").mockImplementation(() => {});
        const r = await request(app).get("/retirada").expect(500);
        expect(r.body).toEqual({ erro: "Não foi possível carregar as retiradas.", detalhe: "banco fora do ar" });
    });
});

describe("recibo", () => {
    test("id que não é número dá 400", async () => {
        const r = await request(app).get("/recibo/abc").expect(400);
        expect(r.body.erro).toBe("Código do recibo inválido.");
    });

    test("sem itens dá 404", async () => {
        reciboModel.buscarItens.mockResolvedValue([]);
        await request(app).get("/recibo/5?tipo=Retirada").expect(404);
        expect(reciboModel.buscarItens).toHaveBeenCalledWith(expect.any(Function), 5, "Retirada");
    });

    test("doação no balcão (sem usuário) usa o nome gravado no agendamento", async () => {
        reciboModel.buscarItens.mockResolvedValue([{
            Id_agendamento: "8", Tipo: "Doacao", Data_agendada: "2026-12-01", Nome: null, CPF: null, CNPJ: null,
            Id_produto: "2", Produto: "Ração Média 5kg", Peso: "5kg", Categoria: "Ração seca", Lote: "A1", Quantidade: "3",
        }]);
        reciboModel.buscarDoadorSemCadastro.mockResolvedValue({ Nome: "Maria", Documento: "123.456.789-09" });
        const r = await request(app).get("/recibo/8").expect(200);
        expect(r.body.Nome).toBe("Maria");
        expect(r.body.Documento).toBe("123.456.789-09");
        expect(r.body.Itens).toEqual([{ Id_produto: 2, Produto: "Ração Média 5kg", Peso: "5kg", Categoria: "Ração seca", Lote: "A1", Quantidade: 3 }]);
    });
});

describe("agendamento pelo site", () => {
    const produtos = { RC001: 6, RG001: 7, PC001: 10 };
    beforeEach(() => {
        agendamentoModel.criar.mockResolvedValue(42);
        produtoModel.buscarPorCodigo.mockImplementation(async (req, codigo) => ({ Id_produto: produtos[codigo], Codigo: codigo }));
    });

    test("retirada de ração: donatário fixo (1), sem item (o Admin sugere a cota pelos pets)", async () => {
        const r = await request(app).post("/agendarRetirada").send({ tipo: "racao", dataAgendada: "2999-12-20" }).expect(201);
        expect(r.body).toEqual({ MS: "OK", Id_agendamento: 42 });
        expect(agendamentoModel.criar).toHaveBeenCalledWith(expect.any(Function), "2999-12-20", "Retirada", 1);
        expect(agendamentoModel.inserirItem).not.toHaveBeenCalled();
    });

    test("retirada de petisco: grava o produto PC001 com 1000 g", async () => {
        await request(app).post("/agendarRetirada").send({ tipo: "petisco", dataAgendada: "2999-12-20" }).expect(201);
        expect(agendamentoModel.inserirItem).toHaveBeenCalledWith(expect.any(Function), 42, 10, 1000);
    });

    test.each([["racao_cachorro", 6, "15"], ["racao_gato", 7, "15"], ["petisco", 10, "500"]])(
        "doação de %s: doador fixo (7), com o produto e a quantidade", async (tipo, idProduto, quantidade) => {
            await request(app).post("/agendarDoacao").send({ tipo, quantidade, dataAgendada: "2999-12-20" }).expect(201);
            expect(agendamentoModel.criar).toHaveBeenCalledWith(expect.any(Function), "2999-12-20", "Doacao", 7);
            expect(agendamentoModel.inserirItem).toHaveBeenCalledWith(expect.any(Function), 42, idProduto, Number(quantidade));
        });

    test.each([
        ["sem tipo", { quantidade: 5, dataAgendada: "2999-12-20" }, "Selecione o tipo de produto."],
        ["tipo de outro formulário", { tipo: "racao", quantidade: 5, dataAgendada: "2999-12-20" }, "Selecione o tipo de produto."],
        ["ração sem quantidade", { tipo: "racao_gato", dataAgendada: "2999-12-20" }, "Informe a quantidade em quilos (número inteiro maior que zero)."],
        ["ração com quilos quebrados", { tipo: "racao_cachorro", quantidade: "2.5", dataAgendada: "2999-12-20" }, "Informe a quantidade em quilos (número inteiro maior que zero)."],
        ["petisco sem quantidade", { tipo: "petisco", dataAgendada: "2999-12-20" }, "Informe a quantidade em gramas (número inteiro maior que zero)."],
        ["petisco com quantidade zero", { tipo: "petisco", quantidade: 0, dataAgendada: "2999-12-20" }, "Informe a quantidade em gramas (número inteiro maior que zero)."],
        ["sem data", { tipo: "petisco", quantidade: 5 }, "Informe a data."],
        ["data no passado", { tipo: "petisco", quantidade: 5, dataAgendada: "2000-01-01" }, "A data não pode estar no passado."],
    ])("doação inválida (%s) dá 400 e não grava", async (caso, corpo, mensagem) => {
        const r = await request(app).post("/agendarDoacao").send(corpo).expect(400);
        expect(r.body.erro).toBe(mensagem);
        expect(agendamentoModel.criar).not.toHaveBeenCalled();
    });
});

describe("Admin: aprovar agendamento", () => {
    test("data no passado dá 400 e não grava nada", async () => {
        agendamentoModel.buscarPorId.mockResolvedValue({ Id_agendamento: 3, Tipo: "Retirada", Status: "pendente" });
        const r = await request(app).put("/admin/agendamentos/3/aprovar").send({ data: "2000-01-01", itens: [] }).expect(400);
        expect(r.body.erro).toBe("A data de retirada não pode estar no passado.");
        expect(agendamentoModel.aprovar).not.toHaveBeenCalled();
    });

    test("agendamento que já não está pendente dá 409", async () => {
        agendamentoModel.buscarPorId.mockResolvedValue({ Id_agendamento: 3, Tipo: "Doacao", Status: "aprovado" });
        await request(app).put("/admin/agendamentos/3/aprovar").send({ data: "2999-01-01" }).expect(409);
    });

    test("agendamento inexistente dá 404", async () => {
        agendamentoModel.buscarPorId.mockResolvedValue(undefined);
        await request(app).put("/admin/agendamentos/999/reabrir").expect(404);
    });

    test("doação pendente é aprovada com a data", async () => {
        agendamentoModel.buscarPorId.mockResolvedValue({ Id_agendamento: 4, Tipo: "Doacao", Status: "pendente" });
        await request(app).put("/admin/agendamentos/4/aprovar").send({ data: "2999-01-01", observacao: "ok" }).expect(200);
        expect(agendamentoModel.aprovar).toHaveBeenCalledWith(expect.any(Function), 4, "2999-01-01", "ok");
    });
});

describe("Admin: produtos", () => {
    test("código repetido dá 409", async () => {
        produtoModel.codigoExiste.mockResolvedValue(true);
        const r = await request(app).post("/admin/produtos").send({ codigo: "p1", nome: "X", tipo: "Petisco", unidade: "un" }).expect(409);
        expect(r.body.erro).toBe("Já existe um produto com o código P1.");
        expect(produtoModel.inserir).not.toHaveBeenCalled();
    });

    test("cadastro válido devolve 201 com o código em maiúsculas", async () => {
        produtoModel.codigoExiste.mockResolvedValue(false);
        produtoModel.nomeRepetido.mockResolvedValue(false);
        produtoModel.inserir.mockResolvedValue(10);
        const r = await request(app).post("/admin/produtos").send({ codigo: "p10", nome: "Petisco", tipo: "Petisco", unidade: "un" }).expect(201);
        expect(r.body).toEqual({ Id_produto: 10, Codigo: "P10", nome: "Petisco", tipo: "Petisco", unidade: "un", descricao: null, Ativo: true });
    });
});

describe("rotas e erros gerais", () => {
    test("rota inexistente devolve 404 em JSON", async () => {
        const r = await request(app).get("/nao-existe").expect(404);
        expect(r.body.erro).toBe("Rota não encontrada: GET /nao-existe");
    });

    test("JSON malformado devolve 400 em JSON", async () => {
        const r = await request(app).post("/agendarDoacao").set("Content-Type", "application/json").send("{ruim").expect(400);
        expect(r.body.erro).toBe("Requisição inválida.");
    });
});
