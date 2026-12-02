# Banco de Ração

Módulo **Banco de Ração** do projeto Bem-Estar Animal de Votorantim. Ele recebe doações de ração, petiscos e medicamentos e distribui esses produtos para famílias sem renda que têm animais.

- **Site público:** catálogo, agendamento de doação e de retirada, cadastro de pets, histórico e recibos.
- **Área Admin:** donatários, doadores, produtos, estoque por lote, aprovação de agendamentos, entregas e recebimentos.

## Integrantes

- Alison Carriel Rocha
- Gabriel Alcantara Dias Prestes
- Julia Maria Jubat Alves Dos Santos
- Juliana Fatima Arcoverde De Albuquerque Cavalcanti

## Links

| | |
|---|---|
| Aplicação (frontend) | https://banco-de-racao.vercel.app |
| API (backend) | https://bancoracao-api-bjh4d0atcze3fjgq.chilecentral-01.azurewebsites.net |
| Documentação da API (Swagger) | https://bancoracao-api-bjh4d0atcze3fjgq.chilecentral-01.azurewebsites.net/api-docs |

## Arquitetura

```
Navegador ──> Site (Projeto, Next.js)        hospedado na Vercel
                 │  fetch + cabeçalho x-api-key
                 ▼
              API REST (Server, Express)     hospedada no Azure Web App
                 │  consultas SQL
                 ▼
              Banco de dados                 Azure SQL Database
```

### API em MVC (pasta `Server`)

| Pasta | Papel |
|---|---|
| `routes/` | Liga cada URL ao controller (`siteRoutes.js` para o site, `adminRoutes.js` para `/admin`) |
| `controllers/` | Recebe a requisição, valida, aplica as regras e devolve a resposta |
| `models/` | Todo o SQL: cada model cuida de uma tabela ou assunto (agendamento, lote, produto, pessoa...) |
| View | As respostas em JSON da API, exibidas pelo frontend (pasta `Projeto`) |
| `middlewares/` | Proteção por API Key e upload das fotos dos pets |
| `utils/` | Validações, regras do domínio e erros (funções puras, cobertas por testes) |
| `config/database.js` | Conexão com o banco (Azure SQL ou SQL Server local) e transações |
| `docs/swagger.js` | Documentação OpenAPI exibida em `/api-docs` |
| `tests/` | Testes Jest |

### API REST

A API usa os quatro verbos HTTP. Alguns exemplos:

| Verbo | Rota | O que faz |
|---|---|---|
| GET | `/admin/donatarios` | Lista os donatários com os animais |
| POST | `/admin/donatarios` | Cadastra um donatário |
| PUT | `/admin/donatarios/{id}` | Altera um donatário |
| DELETE | `/admin/donatarios/{id}` | Exclui um donatário |
| PUT | `/admin/agendamentos/{id}/aprovar` | Aprova um agendamento |
| POST | `/admin/agendamentos/{id}/entregar` | Registra a entrega de uma retirada |
| GET | `/recibo/{id}?tipo=Doacao` | Recibo de um agendamento |

A lista completa, com os campos de cada rota, está no **Swagger** em `/api-docs`.

### Proteção das rotas (API Key)

Todas as rotas exigem o cabeçalho `x-api-key` com a chave configurada na variável `API_KEY` do servidor. Sem a chave, a resposta é **401**. A documentação (`/api-docs`) e as fotos (`/img`) são públicas.

Para testar pelo Swagger, clique em **Authorize** e informe a chave.

A chave identifica o site como cliente autorizado da API. Ela não substitui um login de usuário, que é responsabilidade do módulo de cadastro e login do projeto. Como o site roda no navegador, a chave enviada por ele pode ser vista por quem inspecionar as requisições.

## Como rodar no computador

Pré-requisitos: Node.js 20 ou mais recente e um SQL Server, que pode ser o Azure SQL ou um SQL Server local.

### 1. Banco de dados
Rode, nesta ordem, os scripts de `Server/estrutura_banco/`:
1. `Script_banco_racao.sql`
2. `Alteracoes_admin.sql`

No Azure, rode os dois sem o `CREATE DATABASE` e sem o `USE`, ou use `npm run criar-banco`, que faz isso sozinho.

### 2. API (pasta `Server`)
```bash
cd Server
npm install
cp .env.example .env    # preencha os dados do banco e a API_KEY
npm run dev             # http://localhost:3010  |  Swagger: http://localhost:3010/api-docs
```
Sem o `.env`, a API conecta no SQL Server local do Windows (veja `config/database.js`).

### 3. Site (pasta `Projeto`)
```bash
cd Projeto
npm install
cp .env.example .env.local    # NEXT_PUBLIC_API_URL e NEXT_PUBLIC_API_KEY (a mesma API_KEY do Server)
npm run dev                   # http://localhost:3000
```

## Testes (Jest)

```bash
cd Server && npm test     # validações, regras, API Key e rotas (com o banco simulado)
cd Projeto && npm test    # filtro do histórico, máscaras de CPF/CNPJ, datas e regras de estoque
```

## Variáveis de ambiente

| Onde | Variável | Para que serve |
|---|---|---|
| Server | `DB_SERVER`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Conexão com o Azure SQL |
| Server | `API_KEY` | Chave exigida no cabeçalho `x-api-key` |
| Server | `UPLOAD_DIR` | Pasta das fotos dos pets (no Azure: `/home/data/img`) |
| Projeto | `NEXT_PUBLIC_API_URL` | Endereço da API |
| Projeto | `NEXT_PUBLIC_API_KEY` | A mesma chave da `API_KEY` |

Os arquivos `.env` e `.env.local` não vão para o GitHub. Use os `.env.example` como modelo.

## Tecnologias

- **Frontend:** Next.js 16, React 19, TypeScript, Formik, Bootstrap
- **Backend:** Node.js, Express 5, mssql, multer, swagger-ui-express
- **Banco:** SQL Server (Azure SQL Database)
- **Testes:** Jest, Supertest
- **Hospedagem:** Vercel (site) e Azure Web App (API)
