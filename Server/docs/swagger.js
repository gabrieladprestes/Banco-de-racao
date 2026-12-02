// Documentação da API no padrão OpenAPI 3 (Swagger). Abra /api-docs com o servidor rodando.
// Para testar pelo Swagger: clique em "Authorize" e informe a chave da API (x-api-key).

const json = schema => ({ "application/json": { schema } });
const ref = nome => ({ $ref: `#/components/schemas/${nome}` });
const lista = nome => ({ type: "array", items: ref(nome) });
const idPath = { name: "id", in: "path", required: true, schema: { type: "integer" } };

const erro = descricao => ({ description: descricao, content: json(ref("Erro")) });
const ok = (descricao, schema) => ({ description: descricao, content: schema ? json(schema) : undefined });
const corpo = schema => ({ required: true, content: json(schema) });

const ERROS_PADRAO = {
    400: erro("Dado inválido ou faltando"),
    401: erro("Chave da API ausente ou inválida"),
    500: erro("Erro inesperado no servidor"),
};
const comErros = (respostas, extras = {}) => ({ ...respostas, ...ERROS_PADRAO, ...extras });

const OK_SIMPLES = { type: "object", properties: { ok: { type: "boolean", example: true } } };

module.exports = {
    openapi: "3.0.3",
    info: {
        title: "API Banco de Ração",
        version: "1.0.0",
        description:
            "API do Banco de Ração (Bem-Estar Animal de Votorantim): doações, retiradas, estoque, " +
            "donatários, doadores e animais.\n\n" +
            "**Autenticação:** todas as rotas (exceto esta documentação e /img) exigem o cabeçalho " +
            "`x-api-key`. Clique em **Authorize** e informe a chave.\n\n" +
            "**Erros:** sempre no formato `{ \"erro\": \"mensagem\" }`.",
    },
    servers: [{ url: "/", description: "Este servidor" }],
    tags: [
        { name: "Site", description: "Rotas usadas pelas páginas públicas" },
        { name: "Admin - Dados", description: "Leitura geral do Admin" },
        { name: "Admin - Donatários", description: "Cadastro de donatários (pessoa física com CadÚnico)" },
        { name: "Admin - Animais", description: "Animais dos donatários" },
        { name: "Admin - Doadores", description: "Cadastro de doadores (pessoa física ou jurídica)" },
        { name: "Admin - Produtos", description: "Cadastro de produtos" },
        { name: "Admin - Estoque", description: "Lotes e descarte" },
        { name: "Admin - Agendamentos", description: "Gerenciar Agendas: aprovar, recusar, reabrir, cancelar" },
        { name: "Admin - Atendimento", description: "Receber doação, entregar retirada, doação no balcão" },
    ],
    security: [{ ApiKey: [] }],
    components: {
        securitySchemes: {
            ApiKey: { type: "apiKey", in: "header", name: "x-api-key" },
        },
        schemas: {
            Erro: {
                type: "object",
                properties: { erro: { type: "string", example: "O CPF deve ter 11 dígitos." }, detalhe: { type: "string" } },
            },
            HistoricoItem: {
                type: "object",
                properties: {
                    Id_agendamento: { type: "integer", example: 3 },
                    Id_lote_produto: { type: "integer", example: 7 },
                    Categoria: { type: "string", example: "Ração seca" },
                    Data_agendada: { type: "string", format: "date-time" },
                    Validade: { type: "string", format: "date-time" },
                    Lote: { type: "string", example: "PD2409A" },
                    Quantidade: { type: "integer", example: 2 },
                },
            },
            Recibo: {
                type: "object",
                properties: {
                    Id_agendamento: { type: "integer" },
                    Tipo: { type: "string", enum: ["Doacao", "Retirada"] },
                    Data_agendada: { type: "string", format: "date-time" },
                    Nome: { type: "string", nullable: true },
                    Documento: { type: "string", nullable: true, example: "617.517.719-38" },
                    Itens: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                Id_produto: { type: "integer" }, Produto: { type: "string" }, Peso: { type: "string", nullable: true },
                                Categoria: { type: "string" }, Lote: { type: "string" }, Quantidade: { type: "integer", nullable: true },
                            },
                        },
                    },
                },
            },
            AgendamentoDoacao: {
                type: "object",
                required: ["tipo", "quantidade", "dataAgendada"],
                properties: {
                    tipo: { type: "string", enum: ["racao_cachorro", "racao_gato", "petisco"], description: "Vira o produto RC001, RG001 ou PC001" },
                    quantidade: { type: "integer", example: 10, description: "Em kg" },
                    dataAgendada: { type: "string", format: "date", example: "2026-12-20" },
                },
            },
            AgendamentoRetirada: {
                type: "object",
                required: ["tipo", "dataAgendada"],
                properties: {
                    tipo: { type: "string", enum: ["racao", "petisco"], description: "Ração: o Admin sugere a cota pelos pets. Petisco: grava PC001 (1 kg, ajustável na aprovação)" },
                    porte: { type: "string", enum: ["pequeno", "medio", "grande"] },
                    dataAgendada: { type: "string", format: "date", example: "2026-12-20" },
                },
            },
            CadastroPet: {
                type: "object",
                properties: {
                    nome: { type: "string" },
                    idade: { type: "string", enum: ["Filhote", "Adulto", "Sênior"] },
                    porte: { type: "string", enum: ["Pequeno", "Médio", "Grande"] },
                    especie: { type: "string", enum: ["Canino", "Felino"] },
                    sexo: { type: "string", enum: ["M", "F", ""] },
                    castrado: { type: "string", enum: ["1", "0", ""] },
                    microchip: { type: "string", maxLength: 19 },
                    foto: { type: "string", format: "binary" },
                },
            },
            AnimalEntrada: {
                type: "object",
                required: ["nome", "especie"],
                properties: {
                    nome: { type: "string", maxLength: 50, example: "Bolt" },
                    especie: { type: "string", enum: ["Canino", "Felino"] },
                    porte: { type: "string", enum: ["Pequeno", "Médio", "Grande"] },
                    idade: { type: "string", enum: ["Filhote", "Adulto", "Sênior"] },
                    sexo: { type: "string", enum: ["M", "F"] },
                    castrado: { type: "boolean" },
                    vacinado: { type: "boolean" },
                    microchip: { type: "string", maxLength: 19 },
                    sinPatinhas: { type: "string", maxLength: 15 },
                },
            },
            Animal: {
                type: "object",
                properties: {
                    Id_animal: { type: "integer" }, Nome: { type: "string" }, Especie: { type: "string" }, Porte: { type: "string" },
                    Idade: { type: "string" }, Sexo: { type: "string" }, Castrado: { type: "boolean" }, Vacinado: { type: "boolean" },
                    Microchip: { type: "string" }, SinPatinhas: { type: "string" },
                },
            },
            PessoaEntrada: {
                type: "object",
                required: ["nome"],
                properties: {
                    nome: { type: "string", maxLength: 100, example: "Maria da Silva" },
                    email: { type: "string", maxLength: 50 },
                    telefone: { type: "string", maxLength: 15, example: "(15) 99999-0000" },
                    cep: { type: "string", example: "18110-000" },
                },
            },
            DonatarioEntrada: {
                allOf: [ref("PessoaEntrada"), {
                    type: "object",
                    required: ["cpf", "cadUnico"],
                    properties: {
                        cpf: { type: "string", example: "111.222.333-44", description: "Não muda depois do cadastro" },
                        cadUnico: { type: "string", example: "12345678901" },
                        dataNascimento: { type: "string", format: "date" },
                        animais: { type: "array", items: ref("AnimalEntrada"), description: "Só no cadastro (POST)" },
                    },
                }],
            },
            Donatario: {
                type: "object",
                properties: {
                    Id_usuario: { type: "integer" }, Nome: { type: "string" }, Email: { type: "string" }, Telefone: { type: "string" },
                    CEP: { type: "string" }, CPF: { type: "string" }, Cad_unico: { type: "string" }, Data_nasc: { type: "string" },
                    Animais: lista("Animal"),
                },
            },
            DoadorEntrada: {
                allOf: [ref("PessoaEntrada"), {
                    type: "object",
                    required: ["tipoPessoa", "documento"],
                    properties: {
                        tipoPessoa: { type: "string", enum: ["PF", "PJ"] },
                        documento: { type: "string", example: "12.345.678/0001-99", description: "CPF (PF) ou CNPJ (PJ); não muda depois" },
                    },
                }],
            },
            Doador: {
                type: "object",
                properties: {
                    Id_usuario: { type: "integer" }, Nome: { type: "string" }, Email: { type: "string" }, Telefone: { type: "string" },
                    CEP: { type: "string" }, CPF: { type: "string", nullable: true }, CNPJ: { type: "string", nullable: true },
                    Doacoes: { type: "array", items: { type: "object" } },
                },
            },
            ProdutoEntrada: {
                type: "object",
                required: ["nome", "tipo", "unidade"],
                properties: {
                    codigo: { type: "string", example: "P002", description: "Só no cadastro (POST); de 2 a 12 letras/números" },
                    nome: { type: "string", maxLength: 50 },
                    tipo: { type: "string", enum: ["Ração", "Medicamento", "Petisco", "Outros"] },
                    unidade: { type: "string", enum: ["kg", "un"] },
                    descricao: { type: "string", maxLength: 200 },
                },
            },
            ItemQuantidade: {
                type: "object",
                properties: { codigoProduto: { type: "string", example: "RC001" }, quantidade: { type: "integer", example: 3 } },
            },
            ItemRecebido: {
                type: "object",
                required: ["codigoProduto", "validade", "quantidade"],
                properties: {
                    codigoProduto: { type: "string", example: "RC001" },
                    loteFabricante: { type: "string", example: "PD2409A" },
                    validade: { type: "string", format: "date" },
                    quantidade: { type: "integer", example: 10 },
                },
            },
        },
    },
    paths: {
        // ------------------------------------------------------------- Site
        "/retirada": {
            get: { tags: ["Site"], summary: "Histórico de retiradas", responses: comErros({ 200: ok("Itens retirados", lista("HistoricoItem")) }) },
        },
        "/doacao": {
            get: { tags: ["Site"], summary: "Histórico de doações", responses: comErros({ 200: ok("Itens doados", lista("HistoricoItem")) }) },
        },
        "/recibo/{id}": {
            get: {
                tags: ["Site"], summary: "Recibo de um agendamento",
                parameters: [idPath, { name: "tipo", in: "query", schema: { type: "string", enum: ["Doacao", "Retirada"], default: "Doacao" } }],
                responses: comErros({ 200: ok("Recibo", ref("Recibo")), 404: erro("Recibo não encontrado") }),
            },
        },
        "/agendarDoacao": {
            post: {
                tags: ["Site"], summary: "Agenda uma doação do doador fixo (fica pendente para o Admin aprovar)",
                requestBody: corpo(ref("AgendamentoDoacao")),
                responses: comErros({ 201: ok("Agendado", { type: "object", properties: { MS: { type: "string", example: "OK" }, Id_agendamento: { type: "integer" } } }) }),
            },
        },
        "/agendarRetirada": {
            post: {
                tags: ["Site"], summary: "Agenda uma retirada do donatário fixo (fica pendente para o Admin aprovar)",
                requestBody: corpo(ref("AgendamentoRetirada")),
                responses: comErros({ 201: ok("Agendado", { type: "object", properties: { MS: { type: "string", example: "OK" }, Id_agendamento: { type: "integer" } } }) }),
            },
        },
        "/cadastrarPet": {
            post: {
                tags: ["Site"], summary: "Cadastra um pet (com foto opcional)",
                requestBody: { required: true, content: { "multipart/form-data": { schema: ref("CadastroPet") } } },
                responses: comErros({ 201: ok("Cadastrado", { type: "object", properties: { mensagem: { type: "string" } } }) }),
            },
        },

        // ------------------------------------------------------------- Admin
        "/admin/dados": {
            get: {
                tags: ["Admin - Dados"], summary: "Produtos, lotes, agendamentos (com itens e movimentações) e descartes",
                responses: comErros({ 200: ok("Dados do Admin", { type: "object" }) }),
            },
        },
        "/admin/donatarios": {
            get: { tags: ["Admin - Donatários"], summary: "Lista os donatários com os animais", responses: comErros({ 200: ok("Donatários", lista("Donatario")) }) },
            post: {
                tags: ["Admin - Donatários"], summary: "Cadastra um donatário (com animais)", requestBody: corpo(ref("DonatarioEntrada")),
                responses: comErros({ 201: ok("Cadastrado", ref("Donatario")), 409: erro("CPF já cadastrado") }),
            },
        },
        "/admin/donatarios/{id}": {
            put: {
                tags: ["Admin - Donatários"], summary: "Altera os dados (o CPF não muda)", parameters: [idPath], requestBody: corpo(ref("DonatarioEntrada")),
                responses: comErros({ 200: ok("Alterado", ref("Donatario")), 404: erro("Não encontrado") }),
            },
            delete: {
                tags: ["Admin - Donatários"], summary: "Exclui (bloqueado se tiver agendamento)", parameters: [idPath],
                responses: comErros({ 200: ok("Excluído", { type: "object", properties: { excluido: { type: "boolean" }, animaisExcluidos: { type: "integer" } } }), 404: erro("Não encontrado"), 409: erro("Tem agendamentos") }),
            },
        },
        "/admin/donatarios/{id}/animais": {
            post: {
                tags: ["Admin - Animais"], summary: "Cadastra um animal do donatário", parameters: [idPath], requestBody: corpo(ref("AnimalEntrada")),
                responses: comErros({ 201: ok("Cadastrado", { type: "object", properties: { Id_animal: { type: "integer" } } }), 404: erro("Donatário não encontrado") }),
            },
        },
        "/admin/animais/{id}": {
            put: {
                tags: ["Admin - Animais"], summary: "Altera um animal", parameters: [idPath], requestBody: corpo(ref("AnimalEntrada")),
                responses: comErros({ 200: ok("Alterado", { type: "object", properties: { Id_animal: { type: "integer" } } }), 404: erro("Não encontrado") }),
            },
            delete: {
                tags: ["Admin - Animais"], summary: "Exclui um animal (e as fotos dele)", parameters: [idPath],
                responses: comErros({ 200: ok("Excluído", { type: "object", properties: { excluido: { type: "boolean" } } }), 404: erro("Não encontrado") }),
            },
        },
        "/admin/doadores": {
            get: { tags: ["Admin - Doadores"], summary: "Lista os doadores com o histórico de doações", responses: comErros({ 200: ok("Doadores", lista("Doador")) }) },
            post: {
                tags: ["Admin - Doadores"], summary: "Cadastra um doador (PF ou PJ)", requestBody: corpo(ref("DoadorEntrada")),
                responses: comErros({ 201: ok("Cadastrado", ref("Doador")), 409: erro("CPF/CNPJ já cadastrado") }),
            },
        },
        "/admin/doadores/{id}": {
            put: {
                tags: ["Admin - Doadores"], summary: "Altera os dados de contato (CPF/CNPJ não mudam)", parameters: [idPath], requestBody: corpo(ref("PessoaEntrada")),
                responses: comErros({ 200: ok("Alterado", ref("Doador")), 404: erro("Não encontrado") }),
            },
            delete: {
                tags: ["Admin - Doadores"], summary: "Exclui (bloqueado se tiver agendamento ou animais)", parameters: [idPath],
                responses: comErros({ 200: ok("Excluído", { type: "object", properties: { excluido: { type: "boolean" } } }), 404: erro("Não encontrado"), 409: erro("Tem agendamentos ou animais") }),
            },
        },
        "/admin/produtos": {
            post: {
                tags: ["Admin - Produtos"], summary: "Cadastra um produto", requestBody: corpo(ref("ProdutoEntrada")),
                responses: comErros({ 201: ok("Cadastrado", { type: "object" }), 409: erro("Código ou nome repetido") }),
            },
        },
        "/admin/produtos/{id}": {
            put: {
                tags: ["Admin - Produtos"], summary: "Altera um produto (o código não muda)", parameters: [idPath], requestBody: corpo(ref("ProdutoEntrada")),
                responses: comErros({ 200: ok("Alterado", { type: "object" }), 404: erro("Não encontrado"), 409: erro("Nome repetido ou unidade com saldo") }),
            },
        },
        "/admin/produtos/{id}/situacao": {
            put: {
                tags: ["Admin - Produtos"], summary: "Ativa ou desativa um produto", parameters: [idPath],
                requestBody: corpo({ type: "object", properties: { ativo: { type: "boolean" } } }),
                responses: comErros({ 200: ok("Alterado", { type: "object", properties: { Id_produto: { type: "integer" }, Ativo: { type: "boolean" } } }), 404: erro("Não encontrado") }),
            },
        },
        "/admin/lotes/{id}/descarte": {
            post: {
                tags: ["Admin - Estoque"], summary: "Descarta um lote vencido (saldo vai a zero)", parameters: [idPath],
                requestBody: { content: json({ type: "object", properties: { responsavel: { type: "string" } } }) },
                responses: comErros({ 200: ok("Descartado", { type: "object", properties: { quantidade: { type: "integer" } } }), 404: erro("Não encontrado"), 409: erro("Lote dentro da validade ou sem saldo") }),
            },
        },
        "/admin/agendamentos/{id}/aprovar": {
            put: {
                tags: ["Admin - Agendamentos"], summary: "Aprova (retirada: com itens, reserva o estoque)", parameters: [idPath],
                requestBody: corpo({ type: "object", required: ["data"], properties: {
                    data: { type: "string", format: "date" }, observacao: { type: "string" },
                    itens: { type: "array", items: ref("ItemQuantidade"), description: "Só para retirada" },
                } }),
                responses: comErros({ 200: ok("Aprovado", OK_SIMPLES), 404: erro("Não encontrado"), 409: erro("Situação mudou ou estoque insuficiente") }),
            },
        },
        "/admin/agendamentos/{id}/recusar": {
            put: {
                tags: ["Admin - Agendamentos"], summary: "Recusa (com motivo)", parameters: [idPath],
                requestBody: corpo({ type: "object", required: ["motivo"], properties: { motivo: { type: "string" } } }),
                responses: comErros({ 200: ok("Recusado", OK_SIMPLES), 404: erro("Não encontrado"), 409: erro("Situação mudou") }),
            },
        },
        "/admin/agendamentos/{id}/reabrir": {
            put: {
                tags: ["Admin - Agendamentos"], summary: "Volta para pendente", parameters: [idPath],
                responses: comErros({ 200: ok("Reaberto", OK_SIMPLES), 404: erro("Não encontrado"), 409: erro("Situação mudou") }),
            },
        },
        "/admin/agendamentos/{id}/cancelar": {
            put: {
                tags: ["Admin - Agendamentos"], summary: "Cancela uma retirada aprovada (com motivo)", parameters: [idPath],
                requestBody: corpo({ type: "object", required: ["motivo"], properties: { motivo: { type: "string" } } }),
                responses: comErros({ 200: ok("Cancelado", OK_SIMPLES), 404: erro("Não encontrado"), 409: erro("Situação mudou") }),
            },
        },
        "/admin/agendamentos/{id}/receber": {
            post: {
                tags: ["Admin - Atendimento"], summary: "Recebe uma doação aprovada (entrada nos lotes)", parameters: [idPath],
                requestBody: corpo({ type: "object", required: ["itens"], properties: {
                    itens: { type: "array", items: ref("ItemRecebido") }, responsavel: { type: "string" }, observacao: { type: "string" },
                } }),
                responses: comErros({ 200: ok("Recebido", { type: "object", properties: { lotes: { type: "array", items: { type: "object" } } } }), 404: erro("Não encontrado"), 409: erro("Situação mudou") }),
            },
        },
        "/admin/agendamentos/{id}/entregar": {
            post: {
                tags: ["Admin - Atendimento"], summary: "Entrega uma retirada aprovada (baixa nos lotes)", parameters: [idPath],
                requestBody: corpo({ type: "object", required: ["itens"], properties: {
                    itens: { type: "array", items: { type: "object", properties: {
                        codigoProduto: { type: "string", example: "RC001" },
                        lotes: { type: "array", items: { type: "object", properties: { lote: { type: "string", example: "L007" }, quantidade: { type: "integer" } } } },
                    } } },
                    responsavel: { type: "string" }, observacao: { type: "string" },
                } }),
                responses: comErros({ 200: ok("Entregue", OK_SIMPLES), 404: erro("Não encontrado"), 409: erro("Situação mudou") }),
            },
        },
        "/admin/doacoes/balcao": {
            post: {
                tags: ["Admin - Atendimento"], summary: "Doação sem agendamento (no balcão), já recebida",
                requestBody: corpo({ type: "object", required: ["itens"], properties: {
                    doadorId: { type: "integer", description: "Doador cadastrado (ou use naoCadastrado)" },
                    naoCadastrado: { type: "object", properties: { nome: { type: "string" }, documento: { type: "string" }, telefone: { type: "string" } } },
                    itens: { type: "array", items: ref("ItemRecebido") }, responsavel: { type: "string" }, observacao: { type: "string" },
                } }),
                responses: comErros({ 201: ok("Registrada", { type: "object", properties: { codigoAgendamento: { type: "string", example: "AG-2026-011" }, lotes: { type: "array", items: { type: "object" } } } }), 404: erro("Doador não encontrado") }),
            },
        },
    },
};
