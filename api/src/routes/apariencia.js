const express = require("express");
const pool = require("../db/pool");
const { requireAdmin } = require("../middleware/auth");
const { asyncHandler, newId } = require("../lib/http");

const router = express.Router();

const DEFAULTS = {
  colorPrimario: "#1b6b57",
  colorAcento: "#c4a35a",
  colorSuperficie: "#f6f4ef",
  colorTexto: "#1e2a26",
  colorTitulo: "#1b6b57",
  fuente: "Source Sans 3",
  tamano: "16",
  tamanoTitulo: "28",
  logoMenu: "",
  logoLogin: "",
  fondoPortada: "",
  colorVelo: "#000000",
  opacidadVelo: "40",
  colorTituloPortada: "#ffffff",
  colorMenu: "#ffffff",
  tamanoMenu: "16",
  degradado: [],
  sombraTitulos: 1,
  tituloPestana: "OrtoRehabVertel",
  iconoPestana: "",
  segundosImagen: "10",
};

function fondosDe(valor) {
  if (Array.isArray(valor)) {
    return valor.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof valor !== "string" || !valor.trim()) {
    return [];
  }
  const texto = valor.trim();
  if (texto.startsWith("[")) {
    try {
      const parsed = JSON.parse(texto);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch (error) {
      return [texto];
    }
  }
  return [texto];
}

function degradadoDe(valor) {
  const colores = fondosDe(valor).filter((item) => /^#[0-9a-fA-F]{6}$/.test(item)).slice(0, 5);
  return colores.length >= 2 ? colores : [];
}

function asOpacity(value) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULTS.opacidadVelo;
  }
  return String(Math.min(80, Math.max(0, Math.round(parsed))));
}

function tabTitle(value) {
  const text = String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 80);
  return text || DEFAULTS.tituloPestana;
}

function tabIcon(value) {
  const text = String(value || "").trim().slice(0, 500);
  if (!text) {
    return "";
  }
  if (text.startsWith("/uploads/")) {
    return text;
  }
  try {
    const url = new URL(text);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function asSeconds(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return DEFAULTS.segundosImagen;
  }
  return String(Math.min(60, Math.max(2, parsed)));
}

function asSize(value, fallback) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  const pixels = String(value).includes("rem") ? parsed * 16 : parsed;
  return String(Math.min(72, Math.max(10, Math.round(pixels))));
}

async function ensureColumns() {
  const [columns] = await pool.query("SHOW COLUMNS FROM apariencia");
  const names = new Set(columns.map((column) => column.Field));
  if (!names.has("color_titulo")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN color_titulo VARCHAR(20) NOT NULL DEFAULT '#1b6b57'");
  }
  if (!names.has("tamano_titulo")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN tamano_titulo VARCHAR(20) NOT NULL DEFAULT '28'");
  }
  if (!names.has("fondo_portada")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN fondo_portada TEXT NULL");
  }
  if (!names.has("color_velo")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN color_velo VARCHAR(20) NOT NULL DEFAULT '#000000'");
  }
  if (!names.has("opacidad_velo")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN opacidad_velo VARCHAR(10) NOT NULL DEFAULT '40'");
  }
  if (!names.has("color_titulo_portada")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN color_titulo_portada VARCHAR(20) NOT NULL DEFAULT '#ffffff'");
  }
  if (!names.has("color_menu")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN color_menu VARCHAR(20) NOT NULL DEFAULT '#ffffff'");
  }
  if (!names.has("tamano_menu")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN tamano_menu VARCHAR(20) NOT NULL DEFAULT '16'");
  }
  if (!names.has("degradado")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN degradado TEXT NULL");
  }
  if (!names.has("sombra_titulos")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN sombra_titulos TINYINT(1) NOT NULL DEFAULT 1");
  }
  if (!names.has("titulo_pestana")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN titulo_pestana VARCHAR(80) NOT NULL DEFAULT 'OrtoRehabVertel'");
  }
  if (!names.has("icono_pestana")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN icono_pestana TEXT NULL");
  }
  if (!names.has("segundos_imagen")) {
    await pool.query("ALTER TABLE apariencia ADD COLUMN segundos_imagen VARCHAR(10) NOT NULL DEFAULT '10'");
  }
}

function mapRow(row) {
  if (!row) {
    return { id: null, id_ips: "1", ...DEFAULTS };
  }
  return {
    id: row.id,
    id_ips: row.id_ips,
    colorPrimario: row.color_primario,
    colorAcento: row.color_acento,
    colorSuperficie: row.color_superficie,
    colorTexto: row.color_texto,
    colorTitulo: row.color_titulo || DEFAULTS.colorTitulo,
    fuente: row.fuente,
    tamano: asSize(row.tamano, DEFAULTS.tamano),
    tamanoTitulo: asSize(row.tamano_titulo, DEFAULTS.tamanoTitulo),
    logoMenu: row.logo_menu || "",
    logoLogin: row.logo_login || "",
    fondoPortada: fondosDe(row.fondo_portada),
    colorVelo: row.color_velo || DEFAULTS.colorVelo,
    opacidadVelo: asOpacity(row.opacidad_velo),
    colorTituloPortada: row.color_titulo_portada || DEFAULTS.colorTituloPortada,
    colorMenu: row.color_menu || DEFAULTS.colorMenu,
    tamanoMenu: asSize(row.tamano_menu, DEFAULTS.tamanoMenu),
    degradado: degradadoDe(row.degradado),
    sombraTitulos: Number(row.sombra_titulos) !== 0,
    tituloPestana: tabTitle(row.titulo_pestana),
    iconoPestana: tabIcon(row.icono_pestana),
    segundosImagen: asSeconds(row.segundos_imagen),
  };
}

async function readOrCreate(idIps = "1") {
  await ensureColumns();
  const [rows] = await pool.query("SELECT * FROM apariencia WHERE id_ips = ? LIMIT 1", [idIps]);
  if (rows[0]) {
    return rows[0];
  }
  const id = newId();
  await pool.query(
    `INSERT INTO apariencia
      (id, id_ips, color_primario, color_acento, color_superficie, color_texto, color_titulo, fuente, tamano, tamano_titulo, logo_menu, logo_login)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '')`,
    [
      id,
      idIps,
      DEFAULTS.colorPrimario,
      DEFAULTS.colorAcento,
      DEFAULTS.colorSuperficie,
      DEFAULTS.colorTexto,
      DEFAULTS.colorTitulo,
      DEFAULTS.fuente,
      DEFAULTS.tamano,
      DEFAULTS.tamanoTitulo,
    ]
  );
  const [created] = await pool.query("SELECT * FROM apariencia WHERE id = ?", [id]);
  return created[0];
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const row = await readOrCreate(String(req.query.id_ips || "1"));
    res.json(mapRow(row));
  })
);

router.put(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const current = await readOrCreate(String(req.body?.id_ips || "1"));
    const body = req.body || {};
    const next = {
      color_primario: body.colorPrimario || current.color_primario,
      color_acento: body.colorAcento || current.color_acento,
      color_superficie: body.colorSuperficie || current.color_superficie,
      color_texto: body.colorTexto || current.color_texto,
      color_titulo: body.colorTitulo || current.color_titulo || DEFAULTS.colorTitulo,
      fuente: body.fuente || current.fuente,
      tamano: asSize(body.tamano ?? current.tamano, DEFAULTS.tamano),
      tamano_titulo: asSize(body.tamanoTitulo ?? current.tamano_titulo, DEFAULTS.tamanoTitulo),
      logo_menu: body.logoMenu !== undefined ? body.logoMenu : current.logo_menu,
      logo_login: body.logoLogin !== undefined ? body.logoLogin : current.logo_login,
      fondo_portada: body.fondoPortada !== undefined ? JSON.stringify(fondosDe(body.fondoPortada)) : current.fondo_portada || "[]",
      color_velo: body.colorVelo || current.color_velo || DEFAULTS.colorVelo,
      opacidad_velo: asOpacity(body.opacidadVelo ?? current.opacidad_velo),
      color_titulo_portada: body.colorTituloPortada || current.color_titulo_portada || DEFAULTS.colorTituloPortada,
      color_menu: body.colorMenu || current.color_menu || DEFAULTS.colorMenu,
      tamano_menu: asSize(body.tamanoMenu ?? current.tamano_menu, DEFAULTS.tamanoMenu),
      degradado: body.degradado !== undefined ? JSON.stringify(degradadoDe(body.degradado)) : current.degradado || "[]",
      sombra_titulos: body.sombraTitulos !== undefined ? (body.sombraTitulos ? 1 : 0) : Number(current.sombra_titulos) !== 0 ? 1 : 0,
      titulo_pestana: body.tituloPestana !== undefined ? tabTitle(body.tituloPestana) : tabTitle(current.titulo_pestana),
      icono_pestana: body.iconoPestana !== undefined ? tabIcon(body.iconoPestana) : tabIcon(current.icono_pestana),
      segundos_imagen: asSeconds(body.segundosImagen ?? current.segundos_imagen),
    };
    await pool.query(
      `UPDATE apariencia SET
        color_primario = ?, color_acento = ?, color_superficie = ?, color_texto = ?, color_titulo = ?,
        fuente = ?, tamano = ?, tamano_titulo = ?, logo_menu = ?, logo_login = ?,
        fondo_portada = ?, color_velo = ?, opacidad_velo = ?, color_titulo_portada = ?,
        color_menu = ?, tamano_menu = ?, degradado = ?, sombra_titulos = ?,
        titulo_pestana = ?, icono_pestana = ?, segundos_imagen = ?
       WHERE id = ?`,
      [
        next.color_primario,
        next.color_acento,
        next.color_superficie,
        next.color_texto,
        next.color_titulo,
        next.fuente,
        next.tamano,
        next.tamano_titulo,
        next.logo_menu,
        next.logo_login,
        next.fondo_portada,
        next.color_velo,
        next.opacidad_velo,
        next.color_titulo_portada,
        next.color_menu,
        next.tamano_menu,
        next.degradado,
        next.sombra_titulos,
        next.titulo_pestana,
        next.icono_pestana,
        next.segundos_imagen,
        current.id,
      ]
    );
    const [rows] = await pool.query("SELECT * FROM apariencia WHERE id = ?", [current.id]);
    res.json(mapRow(rows[0]));
  })
);

module.exports = router;
