// Regras e formatos do domínio usados por mais de um controller (funções puras, com testes unitários)
const { texto, opcao, simNao, cep, hoje } = require("./validacao");
const { invalido } = require("./erros");

const TIPOS_PRODUTO = ["Ração", "Medicamento", "Petisco", "Outros"];
const UNIDADES = ["kg", "g", "un"];   // quilos, gramas (petiscos) e unidades

// Usuários fixos do site enquanto o módulo de cadastro/login (outro módulo do projeto) não estiver integrado.
// Donatário e doador são pessoas diferentes: quem recebe ração não aparece como doador no Admin.
const ID_DONATARIO_FIXO = 1;            // retiradas e cadastro de pet (Fernando Campos)
const CPF_FIXO = "617.517.719-38";      // CPF do donatário fixo (dono dos pets cadastrados pelo site)
const ID_DOADOR_FIXO = 7;               // doações (Mariane Gabriela Sophia Mendes)

// Produto do estoque para cada opção dos formulários do site
const PRODUTOS_DOACAO = { racao_cachorro: "RC001", racao_gato: "RG001", petisco: "PC001" };
// Unidade de cada opção da doação (a mesma do cadastro do produto): ração em quilos, petisco em gramas
const UNIDADES_DOACAO = { racao_cachorro: "kg", racao_gato: "kg", petisco: "g" };
// Retirada de ração não grava item: o Admin sugere a cota pelos pets do donatário (cachorro/gato e porte).
// Petisco grava o produto, com a quantidade inicial abaixo, em gramas (o atendente ajusta na aprovação).
const PRODUTOS_RETIRADA = { racao: null, petisco: "PC001" };
const QUANTIDADE_INICIAL_PETISCO = 1000;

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
    if (!UNIDADES.includes(unidade)) throw invalido("A unidade deve ser kg, g ou un.");
    return { nome, tipo, unidade, descricao: texto(body.descricao, "a descrição", 200) };
}

// Cadastro de pet do site: o FormData sempre envia texto ("1" = castrado, "0" = não, vazio = não informado)
const castradoDoFormulario = castrado => (castrado === "1" ? 1 : castrado === "0" ? 0 : null);

module.exports = {
    TIPOS_PRODUTO, UNIDADES, ID_DONATARIO_FIXO, ID_DOADOR_FIXO, CPF_FIXO, ehRetirada,
    PRODUTOS_DOACAO, UNIDADES_DOACAO, PRODUTOS_RETIRADA, QUANTIDADE_INICIAL_PETISCO,
    PREFIXO_LOTE, loteInterno, idDoLoteInterno, codigoAgendamento, responsavel,
    dadosAnimal, dadosPessoa, dadosProduto, castradoDoFormulario,
};
