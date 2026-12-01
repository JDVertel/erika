const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const pool = require("../db/pool");

const CARPETA = path.join(__dirname, "..", "..", "uploads");
const NOMBRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/i;
const LADO_MAX = 1600;
const CALIDAD = 78;

const MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

function esNombre(nombre) {
  return NOMBRE.test(String(nombre || ""));
}

function mimeDe(nombre, declarado) {
  if (declarado && declarado !== "application/octet-stream") {
    return declarado;
  }
  return MIME[path.extname(nombre).toLowerCase()] || "application/octet-stream";
}

function esImagen(mime) {
  return String(mime || "").startsWith("image/") && mime !== "image/svg+xml";
}

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS archivos (
      nombre VARCHAR(180) NOT NULL,
      mime VARCHAR(120) NOT NULL,
      tamano INT UNSIGNED NOT NULL,
      contenido LONGBLOB NOT NULL,
      optimizada TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (nombre)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  const [columnas] = await pool.query("SHOW COLUMNS FROM archivos LIKE 'optimizada'");
  if (!columnas.length) {
    await pool.query("ALTER TABLE archivos ADD COLUMN optimizada TINYINT(1) NOT NULL DEFAULT 0");
  }
}

async function optimizar(contenido, mime) {
  if (!esImagen(mime)) {
    return { contenido, mime, optimizada: 1 };
  }
  let meta;
  try {
    meta = await sharp(contenido, { failOn: "none" }).metadata();
  } catch (error) {
    console.error("No se pudo leer la imagen:", error.message);
    return { contenido, mime, optimizada: 1 };
  }
  const ancho = meta.width || 0;
  const alto = meta.height || 0;
  const cabe = ancho > 0 && alto > 0 && ancho <= LADO_MAX && alto <= LADO_MAX;
  if (mime === "image/webp" && cabe) {
    return { contenido, mime, optimizada: 1 };
  }
  try {
    let pipeline = sharp(contenido, { failOn: "none" }).rotate();
    if (!cabe) {
      pipeline = pipeline.resize({
        width: LADO_MAX,
        height: LADO_MAX,
        fit: "inside",
        withoutEnlargement: true,
      });
    }
    const salida = await pipeline.webp({ quality: CALIDAD, effort: 4, smartSubsample: true }).toBuffer();
    if (cabe && salida.length >= contenido.length) {
      return { contenido, mime, optimizada: 1 };
    }
    return { contenido: salida, mime: "image/webp", optimizada: 1 };
  } catch (error) {
    console.error("No se pudo comprimir la imagen:", error.message);
    return { contenido, mime, optimizada: 1 };
  }
}

async function guardar({ nombre, mime, contenido }) {
  await ensureTable();
  const listo = await optimizar(contenido, mimeDe(nombre, mime));
  await pool.query(
    `INSERT INTO archivos (nombre, mime, tamano, contenido, optimizada)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       mime = VALUES(mime),
       tamano = VALUES(tamano),
       contenido = VALUES(contenido),
       optimizada = VALUES(optimizada)`,
    [nombre, listo.mime, listo.contenido.length, listo.contenido, listo.optimizada]
  );
}

async function obtener(nombre) {
  if (!esNombre(nombre)) {
    return null;
  }
  await ensureTable();
  const [rows] = await pool.query(
    "SELECT nombre, mime, tamano, contenido FROM archivos WHERE nombre = ? LIMIT 1",
    [nombre]
  );
  return rows[0] || null;
}

function archivoEnDisco(nombre) {
  if (!esNombre(nombre)) {
    return null;
  }
  const full = path.resolve(CARPETA, nombre);
  if (!full.startsWith(path.resolve(CARPETA) + path.sep)) {
    return null;
  }
  if (!fs.existsSync(full)) {
    return null;
  }
  return full;
}

async function importarExistentes() {
  await ensureTable();
  if (!fs.existsSync(CARPETA)) {
    return { importados: 0, omitidos: 0 };
  }

  let importados = 0;
  let omitidos = 0;
  const nombres = fs.readdirSync(CARPETA);
  for (const nombre of nombres) {
    const full = archivoEnDisco(nombre);
    if (!full) {
      continue;
    }
    const stat = fs.statSync(full);
    if (!stat.isFile() || stat.size === 0) {
      continue;
    }
    const [rows] = await pool.query("SELECT nombre FROM archivos WHERE nombre = ? LIMIT 1", [nombre]);
    if (rows.length) {
      omitidos += 1;
      continue;
    }
    const contenido = fs.readFileSync(full);
    await guardar({ nombre, mime: mimeDe(nombre), contenido });
    importados += 1;
  }
  return { importados, omitidos };
}

async function recomprimirGuardadas() {
  await ensureTable();
  const [rows] = await pool.query(
    "SELECT nombre, mime, tamano, contenido FROM archivos WHERE optimizada = 0"
  );
  let procesadas = 0;
  let antes = 0;
  let despues = 0;
  for (const row of rows) {
    const listo = await optimizar(row.contenido, row.mime);
    antes += Number(row.tamano) || 0;
    despues += listo.contenido.length;
    await pool.query(
      "UPDATE archivos SET mime = ?, tamano = ?, contenido = ?, optimizada = ? WHERE nombre = ?",
      [listo.mime, listo.contenido.length, listo.contenido, listo.optimizada, row.nombre]
    );
    procesadas += 1;
  }
  return { procesadas, antes, despues };
}

module.exports = {
  CARPETA,
  LADO_MAX,
  esNombre,
  mimeDe,
  ensureTable,
  guardar,
  obtener,
  archivoEnDisco,
  importarExistentes,
  recomprimirGuardadas,
};
