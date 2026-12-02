// Regras e formatos do domínio usados por mais de um controller (funções puras, com testes unitários)
const { texto, opcao, simNao, cep, hoje } = require("./validacao");
const { invalido } = require("./erros");

const TIPOS_PRODUTO = ["Ração", "Medicamento", "Petisco", "Outros"];
const UNIDADES = ["kg", "un"];

// Usuário fixo do site enquanto o módulo de cadastro/login (outro módulo do projeto) não estiver integrado
const ID_USUARIO_FIXO = 1;
const CPF_FIXO = "617.517.719-38";

// O site antigo gravava 'Retirar': o Admin aceita os dois
const ehRetirada = tipo => tipo === "Retirada" || tipo === "Retirar";

// Lote interno mostrado nas telas: prefixo pelo tipo do produto + id do lote (L001, M004...)
const PREFIXO_LOTE = { "Ração": "L", "Medicamento": "M", "Petisco": "P" };
const loteInterno = (tipo, idLote) => `${PREFIXO_LOTE[tipo] ?? "O"}${String(idLote).padStart(3, "0")}`;
const idDoLoteInterno = codigo => Number(String(codigo ?? "").replace(/\D/g, "")) || 0;

// Código do agendamento mostrado nas telas: AG-2026-007
const codigoAgendamento = (id, dataRef) => `AG-${String(dataRef || hoje()).slice(0, 4)}-${String(id).padStart(3, "0")}`;

// Responsável pela movimentação (padrão: Administrador)
const responsavel = valor => texto(valor, "o responsável", 50) ?? "Administrador";

// Dados de um animal, nos valores que o banco usa (os mesmos do cadastro de pet do site)
function dadosAnimal(a) {
    return {
        nome: texto(a.nome, "o nome do animal", 50, true),
        especie: opcao(a.especie, "a espécie", ["Canino", "Felino"], true),
        porte: opcao(a.porte, "o porte", ["Pequeno", "Médio", "Grande"]),
        idade: opcao(a.idade, "a idade", ["Filhote", "Adulto", "Sênior"]),
        sexo: opcao(a.sexo, "o sexo", ["M", "F"]),
        castrado: simNao(a.castrado),
        vacinado: simNao(a.vacinado),
        microchip: texto(a.microchip, "o microchip", 19),
        sinPatinhas: texto(a.sinPatinhas, "o SinPatinhas", 15),
    };
}

// Dados da pessoa (Usuario) que valem para donatário e doador
function dadosPessoa(body) {
    return {
        nome: texto(body.nome, "o nome", 100, true),
        email: texto(body.email, "o e-mail", 50),
        telefone: texto(body.telefone, "o telefone", 15),
        cep: cep(body.cep),
    };
}

function dadosProduto(body) {
    const nome = texto(body.nome, "o nome", 50, true);
    const tipo = String(body.tipo ?? "").trim();
    if (!TIPOS_PRODUTO.includes(tipo)) throw invalido(`Escolha o tipo: ${TIPOS_PRODUTO.join(", ")}.`);
    const unidade = String(body.unidade ?? "").trim();
    if (!UNIDADES.includes(unidade)) throw invalido("A unidade deve ser kg ou un.");
    return { nome, tipo, unidade, descricao: texto(body.descricao, "a descrição", 200) };
}

// Cadastro de pet do site: o FormData sempre envia texto ("1" = castrado, "0" = não, vazio = não informado)
const castradoDoFormulario = castrado => (castrado === "1" ? 1 : castrado === "0" ? 0 : null);

module.exports = {
    TIPOS_PRODUTO, UNIDADES, ID_USUARIO_FIXO, CPF_FIXO, ehRetirada,
    PREFIXO_LOTE, loteInterno, idDoLoteInterno, codigoAgendamento, responsavel,
    dadosAnimal, dadosPessoa, dadosProduto, castradoDoFormulario,
};
