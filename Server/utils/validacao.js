// Validação: confere o que chega das telas antes de ir para o banco.
// São funções puras (não acessam o banco), por isso têm testes unitários em tests/validacao.test.js
const { invalido } = require("./erros");

// O driver do SQL Server pode devolver números como texto (ex.: "7"). Converte antes de comparar.
const numero = valor => (valor === null || valor === undefined ? null : Number(valor));

const somenteDigitos = valor => String(valor ?? "").replace(/\D/g, "");

// Texto opcional ou obrigatório, com o tamanho máximo da coluna no banco
function texto(valor, campo, max, obrigatorio = false) {
    const t = String(valor ?? "").trim();
    if (obrigatorio && !t) throw invalido(`Informe ${campo}.`);
    if (t.length > max) throw invalido(`Campo ${campo.replace(/^(o|a) /, "")}: no máximo ${max} caracteres.`);
    return t || null;
}

// Data no formato AAAA-MM-DD
function data(valor, campo, obrigatorio = false) {
    const t = String(valor ?? "").trim();
    if (!t) {
        if (obrigatorio) throw invalido(`Informe ${campo}.`);
        return null;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || isNaN(Date.parse(t))) throw invalido(`${campo} inválida.`);
    return t;
}

function quantidadePositiva(valor, campo) {
    const n = Number(valor);
    if (!Number.isInteger(n) || n <= 0) throw invalido(`A quantidade de ${campo} deve ser um número inteiro maior que zero.`);
    return n;
}

function idDaUrl(req) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw invalido("Id inválido.");
    return id;
}

// CPF e CNPJ ficam no banco com pontuação, como no script do grupo
const formatarCpf = digitos => digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
const formatarCnpj = digitos => digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");

function cpf(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 11) throw invalido("O CPF deve ter 11 dígitos.");
    return formatarCpf(d);
}

function cnpj(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 14) throw invalido("O CNPJ deve ter 14 dígitos.");
    return formatarCnpj(d);
}

// CadÚnico (NIS): 11 dígitos, no formato 425.84295.12-4
function cadUnico(valor) {
    const d = somenteDigitos(valor);
    if (d.length !== 11) throw invalido("O CadÚnico deve ter 11 dígitos.");
    return d.replace(/(\d{3})(\d{5})(\d{2})(\d{1})/, "$1.$2.$3-$4");
}

function cep(valor) {
    const d = somenteDigitos(valor);
    if (!d) return null;
    if (d.length !== 8) throw invalido("O CEP deve ter 8 dígitos.");
    return d.replace(/(\d{5})(\d{3})/, "$1-$2");
}

// Valor de uma lista fechada (ex.: espécie). Vazio vira null quando o campo é opcional.
function opcao(valor, campo, opcoes, obrigatorio = false) {
    const t = String(valor ?? "").trim();
    if (!t) {
        if (obrigatorio) throw invalido(`Informe ${campo}.`);
        return null;
    }
    if (!opcoes.includes(t)) throw invalido(`Valor inválido para ${campo.replace(/^(o|a) /, "")}. Use: ${opcoes.join(", ")}.`);
    return t;
}

const simNao = valor => (valor === true || valor === 1 || valor === "1" || valor === "true" ? true
    : valor === false || valor === 0 || valor === "0" || valor === "false" ? false : null);

// Data de hoje no fuso do computador (AAAA-MM-DD)
const hoje = () => new Date().toLocaleDateString("sv-SE");

module.exports = {
    numero, somenteDigitos, texto, data, quantidadePositiva, idDaUrl,
    formatarCpf, formatarCnpj, cpf, cnpj, cadUnico, cep, opcao, simNao, hoje,
};
