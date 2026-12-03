export const somenteDigitos = (texto: string) => texto.replace(/\D/g, "");

export const documentoValido = (texto: string) => [11, 14].includes(somenteDigitos(texto).length);

export function formatarDocumento(texto: string) {
    const d = somenteDigitos(texto);
    if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    return texto.trim();
}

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

export function mascaraCadUnico(texto: string) {
    const d = somenteDigitos(texto).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{5})(\d)/, "$1.$2.$3").replace(/^(\d{3})\.(\d{5})\.(\d{2})(\d)/, "$1.$2.$3-$4");
}

export function mascaraCep(texto: string) {
    const d = somenteDigitos(texto).slice(0, 8);
    return d.replace(/^(\d{5})(\d)/, "$1-$2");
}

export function mascaraTelefone(texto: string) {
    const d = somenteDigitos(texto).slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : "";
    const resto = d.slice(2);
    const meio = resto.length > 8 ? 5 : 4;
    return `(${d.slice(0, 2)}) ${resto.length > meio ? `${resto.slice(0, meio)}-${resto.slice(meio)}` : resto}`;
}
