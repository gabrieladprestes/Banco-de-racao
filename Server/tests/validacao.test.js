// Testes unitários das validações (utils/validacao.js)
const v = require("../utils/validacao");
const { ErroRequisicao } = require("../utils/erros");

// Confere que a função lança um erro 400 com a mensagem esperada
function esperaErro400(fn, mensagem) {
    try {
        fn();
    } catch (e) {
        expect(e).toBeInstanceOf(ErroRequisicao);
        expect(e.status).toBe(400);
        if (mensagem) expect(e.message).toBe(mensagem);
        return;
    }
    throw new Error("era esperado um erro");
}

describe("numero", () => {
    test("converte texto em número e mantém null", () => {
        expect(v.numero("7")).toBe(7);
        expect(v.numero(null)).toBeNull();
        expect(v.numero(undefined)).toBeNull();
    });
});

describe("texto", () => {
    test("tira espaços e devolve null quando vazio", () => {
        expect(v.texto("  Rex  ", "o nome", 50)).toBe("Rex");
        expect(v.texto("   ", "o nome", 50)).toBeNull();
        expect(v.texto(undefined, "o nome", 50)).toBeNull();
    });
    test("obrigatório vazio dá erro", () => {
        esperaErro400(() => v.texto("", "o nome", 50, true), "Informe o nome.");
    });
    test("passar do tamanho máximo dá erro", () => {
        esperaErro400(() => v.texto("abcdef", "o nome", 5), "Campo nome: no máximo 5 caracteres.");
    });
});

describe("data", () => {
    test("aceita AAAA-MM-DD", () => {
        expect(v.data("2026-12-20", "Data")).toBe("2026-12-20");
    });
    test("vazia: null quando opcional, erro quando obrigatória", () => {
        expect(v.data("", "Data")).toBeNull();
        esperaErro400(() => v.data("", "a data", true), "Informe a data.");
    });
    test("formato errado dá erro", () => {
        esperaErro400(() => v.data("20/12/2026", "Data"), "Data inválida.");
        esperaErro400(() => v.data("2026-13-45", "Data"), "Data inválida.");
    });
});

describe("quantidadePositiva", () => {
    test("aceita inteiro maior que zero", () => {
        expect(v.quantidadePositiva("3", "Ração")).toBe(3);
    });
    test.each([0, -1, 1.5, "abc"])("recusa %p", valor => {
        esperaErro400(() => v.quantidadePositiva(valor, "Ração"));
    });
});

describe("idDaUrl", () => {
    test("lê o id da URL", () => {
        expect(v.idDaUrl({ params: { id: "12" } })).toBe(12);
    });
    test.each(["abc", "0", "-3", "1.5"])("recusa %p", id => {
        esperaErro400(() => v.idDaUrl({ params: { id } }), "Id inválido.");
    });
});

describe("documentos", () => {
    test("CPF com ou sem pontuação sai formatado", () => {
        expect(v.cpf("11122233344")).toBe("111.222.333-44");
        expect(v.cpf("111.222.333-44")).toBe("111.222.333-44");
        esperaErro400(() => v.cpf("123"), "O CPF deve ter 11 dígitos.");
    });
    test("CNPJ sai formatado", () => {
        expect(v.cnpj("12345678000199")).toBe("12.345.678/0001-99");
        esperaErro400(() => v.cnpj("123"), "O CNPJ deve ter 14 dígitos.");
    });
    test("CadÚnico sai formatado", () => {
        expect(v.cadUnico("42584295124")).toBe("425.84295.12-4");
        esperaErro400(() => v.cadUnico("1"), "O CadÚnico deve ter 11 dígitos.");
    });
    test("CEP: vazio vira null, 8 dígitos saem formatados", () => {
        expect(v.cep("")).toBeNull();
        expect(v.cep("18110000")).toBe("18110-000");
        esperaErro400(() => v.cep("123"), "O CEP deve ter 8 dígitos.");
    });
});

describe("opcao", () => {
    const especies = ["Canino", "Felino"];
    test("aceita valor da lista e vazio opcional", () => {
        expect(v.opcao("Canino", "a espécie", especies)).toBe("Canino");
        expect(v.opcao("", "a espécie", especies)).toBeNull();
    });
    test("valor fora da lista dá erro", () => {
        esperaErro400(() => v.opcao("Ave", "a espécie", especies), "Valor inválido para espécie. Use: Canino, Felino.");
    });
    test("obrigatório vazio dá erro", () => {
        esperaErro400(() => v.opcao("", "a espécie", especies, true), "Informe a espécie.");
    });
});

describe("simNao", () => {
    test.each([[true, true], ["1", true], ["true", true], [1, true], [false, false], ["0", false], ["false", false], [0, false], ["", null], [undefined, null]])(
        "%p vira %p", (entrada, saida) => {
            expect(v.simNao(entrada)).toBe(saida);
        });
});

describe("hoje", () => {
    test("devolve a data no formato AAAA-MM-DD", () => {
        expect(v.hoje()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
});
