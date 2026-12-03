require("dotenv").config({ path: require("path").join(__dirname, "..", ".env"), quiet: true });

const SERVIDOR_LOCAL = "NoteGab";
const usarAzure = Boolean(process.env.DB_SERVER);

const sql = usarAzure ? require("mssql") : require("mssql/msnodesqlv8");

const database = usarAzure
    ? {
        server: process.env.DB_SERVER,
        database: process.env.DB_NAME || "Banco_Racao",
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        options: {
            encrypt: true,
            trustServerCertificate: false,
        },
        connectionTimeout: 30000,
    }
    : {
        server: SERVIDOR_LOCAL,
        database: process.env.DB_NAME || "Banco_Racao",
        options: {
            trustServerCertificate: true,
            trustedConnection: true
        },
        driver: "ODBC Driver 17 for SQL Server"
    };

async function conectar() {
    try {
        const db = await sql.connect(database);
        console.log(`SQL Server conectado! (${usarAzure ? "Azure: " + database.server : "local: " + SERVIDOR_LOCAL})`);
        console.log(`Banco: ${database.database}`);
        return db;
    } catch (error) {
        console.error("Erro ao conectar:");
        console.error(error.message);
        throw error;
    }
}

async function emTransacao(acao) {
    const cn = await conectar();
    const transacao = new sql.Transaction(cn);
    await transacao.begin();
    try {
        const resultado = await acao(() => new sql.Request(transacao));
        await transacao.commit();
        return resultado;
    } catch (error) {
        await transacao.rollback().catch(() => {});
        throw error;
    }
}

async function semTransacao() {
    const cn = await conectar();
    return () => cn.request();
}

module.exports = { sql, conectar, emTransacao, semTransacao };
