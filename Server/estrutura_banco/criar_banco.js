const fs = require("fs");
const path = require("path");
const { conectar } = require("../config/database.js");

if (!process.env.DB_SERVER) {
    console.error("Preencha o Server/.env (veja o .env.example). Este script é só para o banco do Azure.");
    process.exit(1);
}

const ler = arquivo => fs.readFileSync(path.join(__dirname, arquivo), "utf8");

function blocos(texto) {
    return texto
        .split(/^\s*GO\s*$/im)
        .map(bloco => bloco
            .split(/\r?\n/)
            .filter(linha => !/^\s*(CREATE\s+DATABASE|USE)\s/i.test(linha))
            .join("\n")
            .trim())
        .filter(bloco => bloco.length > 0);
}

(async () => {
    const cn = await conectar();

    const existe = await cn.request().query("SELECT OBJECT_ID('Usuario') AS Id");
    if (existe.recordset[0].Id !== null) {
        console.error("O banco já tem a tabela Usuario: nada foi feito.");
        process.exit(1);
    }

    for (const arquivo of ["Script_banco_racao.sql", "Alteracoes_admin.sql"]) {
        const lista = blocos(ler(arquivo));
        for (let i = 0; i < lista.length; i++) {
            try {
                await cn.request().batch(lista[i]);
            } catch (error) {
                console.error(`Erro em ${arquivo}, bloco ${i + 1} de ${lista.length}: ${error.message}`);
                process.exit(1);
            }
        }
        console.log(`${arquivo}: ${lista.length} bloco(s) executado(s).`);
    }

    const tabelas = await cn.request().query("SELECT name FROM sys.tables ORDER BY name");
    console.log("Tabelas criadas:", tabelas.recordset.map(t => t.name).join(", "));
    process.exit(0);
})().catch(error => {
    console.error("Erro:", error.message);
    process.exit(1);
});
