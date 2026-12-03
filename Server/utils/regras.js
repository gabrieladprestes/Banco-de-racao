const { texto, opcao, simNao, cep, hoje } = require("./validacao");
const { invalido } = require("./erros");

const TIPOS_PRODUTO = ["Ração", "Medicamento", "Petisco", "Outros"];
const UNIDADES = ["kg", "g", "un"];

const ID_DONATARIO_FIXO = 1;
const CPF_FIXO = "617.517.719-38";
const ID_DOADOR_FIXO = 7;

const PRODUTOS_DOACAO = { racao_cachorro: "RC001", racao_gato: "RG001", petisco: "PC001" };
const UNIDADES_DOACAO = { racao_cachorro: "kg", racao_gato: "kg", petisco: "g" };
const PRODUTOS_RETIRADA = { racao: null, petisco: "PC001" };
const QUANTIDADE_INICIAL_PETISCO = 1000;

const ehRetirada = tipo => tipo === "Retirada" || tipo === "Retirar";

const PREFIXO_LOTE = { "Ração": "L", "Medicamento": "M", "Petisco": "P" };
const loteInterno = (tipo, idLote) => `${PREFIXO_LOTE[tipo] ?? "O"}${String(idLote).padStart(3, "0")}`;
const idDoLoteInterno = codigo => Number(String(codigo ?? "").replace(/\D/g, "")) || 0;

const codigoAgendamento = (id, dataRef) => `AG-${String(dataRef || hoje()).slice(0, 4)}-${String(id).padStart(3, "0")}`;

const responsavel = valor => texto(valor, "o responsável", 50) ?? "Administrador";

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
    if (!UNIDADES.includes(unidade)) throw invalido("A unidade deve ser kg, g ou un.");
    return { nome, tipo, unidade, descricao: texto(body.descricao, "a descrição", 200) };
}

const castradoDoFormulario = castrado => (castrado === "1" ? 1 : castrado === "0" ? 0 : null);

module.exports = {
    TIPOS_PRODUTO, UNIDADES, ID_DONATARIO_FIXO, ID_DOADOR_FIXO, CPF_FIXO, ehRetirada,
    PRODUTOS_DOACAO, UNIDADES_DOACAO, PRODUTOS_RETIRADA, QUANTIDADE_INICIAL_PETISCO,
    PREFIXO_LOTE, loteInterno, idDoLoteInterno, codigoAgendamento, responsavel,
    dadosAnimal, dadosPessoa, dadosProduto, castradoDoFormulario,
};
