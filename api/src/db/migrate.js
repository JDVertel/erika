const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const config = require("../config");
const { newId } = require("../lib/http");

async function connectApp() {
  return mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    multipleStatements: true,
    dateStrings: true,
    charset: "utf8mb4",
  });
}

async function migrate() {
  let connection;
  try {
    connection = await connectApp();
  } catch (error) {
    const denied = error.code === "ER_ACCESS_DENIED_ERROR" || error.code === "ER_BAD_DB_ERROR";
    if (denied || error.code === "ECONNREFUSED") {
      throw new Error(
        "No se pudo conectar a MySQL con el usuario fisio_api. Ejecuta api/sql/00-usuario.sql en MySQL Workbench como root, o corre npm run init con MYSQL_ROOT_PASSWORD."
      );
    }
    throw error;
  }

  try {
    const schema = fs.readFileSync(path.join(__dirname, "..", "..", "sql", "schema.sql"), "utf8");
    await connection.query(schema);

    const [admins] = await connection.query("SELECT id FROM usuarios LIMIT 1");
    if (admins.length === 0) {
      const id = newId();
      const passwordHash = await bcrypt.hash(config.admin.password, 10);
      await connection.query(
        `INSERT INTO usuarios
          (id, email, password_hash, nombre, apellido, telefono, rol, id_ips, estado, doc, modulos_permitidos)
         VALUES (?, ?, ?, ?, '', '', 'admin', '1', 'activo', '', ?)`,
        [id, config.admin.email, passwordHash, config.admin.nombre, JSON.stringify(config.modulosAdmin)]
      );
      console.log(`Administrador inicial creado: ${config.admin.email}`);
    }

    const [counters] = await connection.query("SELECT id FROM counters WHERE id_ips = '1' LIMIT 1");
    if (counters.length === 0) {
      await connection.query("INSERT INTO counters (id, id_ips, id_fact) VALUES (?, '1', 1)", [newId()]);
    }
  } finally {
    await connection.end();
  }
}

module.exports = { migrate };
