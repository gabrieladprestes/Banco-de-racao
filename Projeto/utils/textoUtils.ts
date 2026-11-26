export const somenteDigitos = (texto: string) => texto.replace(/\D/g, "");

// CPF (11 dígitos) ou CNPJ (14 dígitos), só pela quantidade de dígitos
export const documentoValido = (texto: string) => [11, 14].includes(somenteDigitos(texto).length);

// "12345678901" -> "123.456.789-01" · "12345678000199" -> "12.345.678/0001-99"
export function formatarDocumento(texto: string) {
    const d = somenteDigitos(texto);
    if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    return texto.trim();
}

// Máscaras enquanto digita (aceita só dígitos e vai pondo a pontuação)
export function mascaraCpf(texto: string) {
    const d = somenteDigitos(texto).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function mascaraCnpj(texto: string) {
    const d = somenteDigitos(texto).slice(0, 14);
    return d
        .replace(/^(\d{2})(\d)/, "$1.$2")
        .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1/$2")
        .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

// CadÚnico (NIS): 425.84295.12-4
export function mascaraCadUnico(texto: string) {
    const d = somenteDigitos(texto).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{5})(\d)/, "$1.$2.$3").replace(/^(\d{3})\.(\d{5})\.(\d{2})(\d)/, "$1.$2.$3-$4");
}

export function mascaraCep(texto: string) {
    const d = somenteDigitos(texto).slice(0, 8);
    return d.replace(/^(\d{5})(\d)/, "$1-$2");
}

// (15) 99999-0001 ou (15) 3333-0001
export function mascaraTelefone(texto: string) {
    const d = somenteDigitos(texto).slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : "";
    const resto = d.slice(2);
    const meio = resto.length > 8 ? 5 : 4;
    return `(${d.slice(0, 2)}) ${resto.length > meio ? `${resto.slice(0, meio)}-${resto.slice(meio)}` : resto}`;
}
