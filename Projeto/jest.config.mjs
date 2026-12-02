// Configuração do Jest com o next/jest (compila TypeScript igual ao Next e carrega os .env)
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

/** @type {import('jest').Config} */
const config = {
    // Os testes são das funções de utils (sem tela), então o ambiente Node basta
    testEnvironment: "node",
    testMatch: ["<rootDir>/__tests__/**/*.test.ts"],
    // Mesmo atalho do tsconfig: "@/utils/..." -> "<raiz>/utils/..."
    moduleNameMapper: { "^@/(.*)$": "<rootDir>/$1" },
};

export default createJestConfig(config);
