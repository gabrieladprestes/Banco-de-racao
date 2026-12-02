// Ligação com o servidor (pasta Server). O endereço vem do arquivo .env.local:
//
//     NEXT_PUBLIC_API_URL=http://localhost:3010
//
// Sem esse arquivo, as telas continuam usando os mocks (services/mocks),
// então o Admin funciona mesmo sem o SQL Server rodando.

export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

// true quando há servidor configurado
export const usarServidor = API_URL !== "";

// Páginas do site (área pública): não têm mocks, então sem o .env.local usam o servidor local padrão
export const SITE_API_URL = API_URL || "http://localhost:3010";

// Chave da API (a mesma da variável API_KEY do Server), enviada no cabeçalho x-api-key:
//
//     NEXT_PUBLIC_API_KEY=...
//
// Sem ela, as chamadas só funcionam com um Server que também esteja sem API_KEY (desenvolvimento).
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

// Cabeçalhos de toda chamada à API (com a chave, quando houver) + os extras de cada chamada
export const cabecalhosApi = (extras: Record<string, string> = {}): Record<string, string> =>
    API_KEY ? { "x-api-key": API_KEY, ...extras } : extras;

// Faz a chamada e devolve o JSON da resposta. Se der erro (servidor fora do ar,
// dado inválido ou erro no banco), lança a mensagem que o servidor mandou em { erro }.
async function requisicao<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    let resposta: Response;
    try {
        resposta = await fetch(`${API_URL}${caminho}`, {
            method: metodo,
            cache: "no-store",
            headers: cabecalhosApi(corpo === undefined ? {} : { "Content-Type": "application/json" }),
            body: corpo === undefined ? undefined : JSON.stringify(corpo),
        });
    } catch {
        throw new Error(`Não foi possível conectar ao servidor (${API_URL}). Ele está rodando?`);
    }
    if (!resposta.ok) {
        const json = await resposta.json().catch(() => null);
        throw new Error(json?.erro ?? `O servidor respondeu com erro ${resposta.status}.`);
    }
    return resposta.json() as Promise<T>;
}

// Erro ao LER dados: avisa o layout do Admin, que mostra uma faixa vermelha no topo
// (os erros ao salvar já aparecem dentro de cada modal)
export const EVENTO_ERRO_LEITURA = "admin:erro-leitura";

async function ler<T>(caminho: string) {
    try {
        return await requisicao<T>("GET", caminho);
    } catch (e) {
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent(EVENTO_ERRO_LEITURA, { detail: (e as Error).message }));
        }
        throw e;
    }
}

// GET (ler), POST (cadastrar), PUT (alterar) e DELETE (excluir)
export const apiGet = <T>(caminho: string) => ler<T>(caminho);
export const apiPost = <T>(caminho: string, corpo: unknown) => requisicao<T>("POST", caminho, corpo);
export const apiPut = <T>(caminho: string, corpo: unknown) => requisicao<T>("PUT", caminho, corpo);
export const apiDelete = <T>(caminho: string) => requisicao<T>("DELETE", caminho);

// Datas do SQL Server chegam como "2026-03-15T00:00:00.000Z": fica só "AAAA-MM-DD"
export const dataDoBanco = (data: string | null) => (data ?? "").slice(0, 10);
