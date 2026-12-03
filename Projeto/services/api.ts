export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

export const usarServidor = API_URL !== "";

export const SITE_API_URL = API_URL || "http://localhost:3010";

const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

export const cabecalhosApi = (extras: Record<string, string> = {}): Record<string, string> =>
    API_KEY ? { "x-api-key": API_KEY, ...extras } : extras;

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

export const apiGet = <T>(caminho: string) => ler<T>(caminho);
export const apiPost = <T>(caminho: string, corpo: unknown) => requisicao<T>("POST", caminho, corpo);
export const apiPut = <T>(caminho: string, corpo: unknown) => requisicao<T>("PUT", caminho, corpo);
export const apiDelete = <T>(caminho: string) => requisicao<T>("DELETE", caminho);

export const dataDoBanco = (data: string | null) => (data ?? "").slice(0, 10);
