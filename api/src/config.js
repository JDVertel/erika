const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable ${name} en api/.env`);
  }
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: required("JWT_SECRET"),
  jwtExpires: process.env.JWT_EXPIRES || "12h",
  db: {
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: required("MYSQL_USER"),
    password: required("MYSQL_PASSWORD"),
    database: required("MYSQL_DATABASE"),
  },
  admin: {
    email: (process.env.ADMIN_EMAIL || "admin@fisio.local").trim().toLowerCase(),
    password: required("ADMIN_PASSWORD"),
    nombre: process.env.ADMIN_NOMBRE || "Administrador",
  },
  modulosAdmin: [
    "home",
    "quienes_somos",
    "about",
    "users_admin",
    "agendas",
    "reservas",
    "hc",
    "informes",
    "vitrina",
    "ventas",
    "inventario",
    "profesional",
    "parametros",
  ],
};
