// Testes das máscaras e da validação de documentos (utils/textoUtils.ts)
import {
    documentoValido, formatarDocumento, mascaraCadUnico, mascaraCep, mascaraCnpj, mascaraCpf, mascaraTelefone, somenteDigitos,
} from "@/utils/textoUtils";

test("somenteDigitos tira tudo que não é número", () => {
    expect(somenteDigitos("123.456-78a")).toBe("12345678");
});

test("documentoValido aceita 11 (CPF) ou 14 (CNPJ) dígitos", () => {
    expect(documentoValido("111.222.333-44")).toBe(true);
    expect(documentoValido("12.345.678/0001-99")).toBe(true);
    expect(documentoValido("123")).toBe(false);
});

test("formatarDocumento põe a pontuação de CPF ou CNPJ", () => {
    expect(formatarDocumento("11122233344")).toBe("111.222.333-44");
    expect(formatarDocumento("12345678000199")).toBe("12.345.678/0001-99");
    expect(formatarDocumento(" 123 ")).toBe("123");
});

describe("máscaras enquanto digita", () => {
    test("CPF", () => {
        expect(mascaraCpf("111")).toBe("111");
        expect(mascaraCpf("1112223")).toBe("111.222.3");
        expect(mascaraCpf("11122233344999")).toBe("111.222.333-44");
    });
    test("CNPJ", () => {
        expect(mascaraCnpj("12345678000199")).toBe("12.345.678/0001-99");
    });
    test("CadÚnico", () => {
        expect(mascaraCadUnico("42584295124")).toBe("425.84295.12-4");
    });
    test("CEP", () => {
        expect(mascaraCep("18110000")).toBe("18110-000");
        expect(mascaraCep("1811")).toBe("1811");
    });
    test("telefone fixo e celular", () => {
        expect(mascaraTelefone("")).toBe("");
        expect(mascaraTelefone("15")).toBe("(15");
        expect(mascaraTelefone("1533330001")).toBe("(15) 3333-0001");
        expect(mascaraTelefone("15999990001")).toBe("(15) 99999-0001");
    });
});
