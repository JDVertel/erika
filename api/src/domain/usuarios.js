const crypto = require("crypto");
const pool = require("../db/pool");
const { parseJson } = require("../lib/http");

function mapUsuario(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    uid: row.id,
    email: row.email,
    nombre: row.nombre,
    apellido: row.apellido,
    telefono: row.telefono,
    rol: row.rol,
    id_ips: row.id_ips,
    estado: row.estado,
    tipo_documento: row.tipo_documento || "",
    num_documento: row.num_documento || "",
    tipo_consulta: row.tipo_consulta || "",
    tarjeta_profesional: row.tarjeta_profesional || "",
    doc: row.doc || "",
    foto: row.foto || "",
    debeCambiarClave: Number(row.debe_cambiar_clave) === 1,
    modulosPermitidos: parseJson(row.modulos_permitidos, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildDoc(body) {
  if (body.doc) {
    return String(body.doc);
  }
  return `${body.tipo_documento || ""}${body.num_documento || ""}`.trim();
}

function sanitizeFoto(value) {
  const foto = String(value || "").trim();
  if (!foto) {
    return "";
  }
  if (foto.startsWith("/uploads/") || /^https?:\/\//.test(foto)) {
    return foto.slice(0, 500);
  }
  return "";
}

function temporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(12);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function ensureUsuarioColumns() {
  if (!ensureUsuarioColumns.pending) {
    ensureUsuarioColumns.pending = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM usuarios");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("foto")) {
        await pool.query("ALTER TABLE usuarios ADD COLUMN foto TEXT NULL");
      }
      if (!names.has("debe_cambiar_clave")) {
        await pool.query("ALTER TABLE usuarios ADD COLUMN debe_cambiar_clave TINYINT(1) NOT NULL DEFAULT 0");
      }
    })().catch((error) => {
      ensureUsuarioColumns.pending = null;
      throw error;
    });
  }
  return ensureUsuarioColumns.pending;
}

module.exports = {
  mapUsuario,
  buildDoc,
  sanitizeFoto,
  temporaryPassword,
  ensureUsuarioColumns,
};
