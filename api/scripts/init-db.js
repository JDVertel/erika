const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mysql = require("mysql2/promise");
const { migrate } = require("../src/db/migrate");

function argValue(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : "";
}

async function createDatabase() {
  const rootPassword = process.env.MYSQL_ROOT_PASSWORD || argValue("root-password");
  const rootUser = process.env.MYSQL_ROOT_USER || "root";
  if (!rootPassword) {
    console.error("Falta la contraseña de root de MySQL.");
    console.error("Opciones:");
    console.error("1. Abre MySQL Workbench como root y ejecuta api/sql/00-usuario.sql");
    console.error("2. O corre: npm run init -- --root-password=TU_CLAVE_ROOT");
    process.exit(1);
  }

  const dbName = process.env.MYSQL_DATABASE;
  const dbUser = process.env.MYSQL_USER;
  const dbPassword = process.env.MYSQL_PASSWORD;
  const host = process.env.MYSQL_HOST || "127.0.0.1";
  const port = Number(process.env.MYSQL_PORT || 3306);

  const connection = await mysql.createConnection({
    host,
    port,
    user: rootUser,
    password: rootPassword,
  });

  const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;
  const ident = (value) => `\`${String(value).replace(/`/g, "")}\``;

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS ${ident(dbName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    for (const accountHost of ["localhost", "127.0.0.1"]) {
      const account = `${quote(dbUser)}@${quote(accountHost)}`;
      await connection.query(`CREATE USER IF NOT EXISTS ${account} IDENTIFIED BY ${quote(dbPassword)}`);
      await connection.query(`ALTER USER ${account} IDENTIFIED BY ${quote(dbPassword)}`);
      await connection.query(`GRANT ALL PRIVILEGES ON ${ident(dbName)}.* TO ${account}`);
    }
    await connection.query("FLUSH PRIVILEGES");
    console.log(`Base ${dbName} y usuario ${dbUser} listos`);
  } finally {
    await connection.end();
  }
}

async function main() {
  await createDatabase();
  await migrate();
  console.log("Tablas y administrador inicial listos");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
