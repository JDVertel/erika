const express = require("express");
const pool = require("../db/pool");
const { requireAdmin } = require("../middleware/auth");
const { asyncHandler, httpError, newId } = require("../lib/http");

const router = express.Router();

function logoSize(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return "112";
  }
  return String(Math.max(48, parsed));
}

function logoPadding(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return "0";
  }
  return String(Math.min(80, Math.max(0, parsed)));
}

let columnsReady;

function ensureEmpresaColumns() {
  if (!columnsReady) {
    columnsReady = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM datos_empresa");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("tamano_logo")) {
        await pool.query("ALTER TABLE datos_empresa ADD COLUMN tamano_logo VARCHAR(20) NOT NULL DEFAULT '112'");
      }
      if (!names.has("padding_logo")) {
        await pool.query("ALTER TABLE datos_empresa ADD COLUMN padding_logo VARCHAR(20) NOT NULL DEFAULT '0'");
      }
      if (!names.has("disclaimer")) {
        await pool.query("ALTER TABLE datos_empresa ADD COLUMN disclaimer TEXT NULL");
      }
    })();
  }
  return columnsReady;
}

function textoDisclaimer(value, max) {
  return String(value || "").replace(/\r\n/g, "\n").trim().slice(0, max);
}

function parseDisclaimer(value) {
  if (!value) {
    return null;
  }
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch (error) {
      return null;
    }
  }
  if (typeof parsed === "string") {
    const suelto = textoDisclaimer(parsed, 4000);
    return suelto ? { texto: suelto } : null;
  }
  if (!parsed || typeof parsed !== "object") {
    return null;
  }
  const directo = textoDisclaimer(parsed.texto, 4000);
  if (directo || typeof parsed.texto === "string") {
    return { texto: directo };
  }
  const partes = [parsed.titulo, parsed.queEs, parsed.importancia, parsed.uso]
    .map((parte) => textoDisclaimer(parte, 1500))
    .filter(Boolean);
  return partes.length ? { texto: partes.join("\n\n").slice(0, 4000) } : null;
}

function disclaimerParaGuardar(value) {
  const texto = parseDisclaimer(value);
  return texto ? JSON.stringify(texto) : null;
}

function mapEmpresa(row) {
  return {
    id: row.id,
    id_ips: row.id_ips,
    nombre: row.nombre,
    nit: row.nit,
    desc: row.descripcion || "",
    direccion: row.direccion,
    celular: row.celular,
    wsp: row.wsp,
    logo: row.logo || "",
    tamanoLogo: logoSize(row.tamano_logo),
    paddingLogo: logoPadding(row.padding_logo),
    disclaimer: parseDisclaimer(row.disclaimer),
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    await ensureEmpresaColumns();
    const params = [];
    let sql = "SELECT * FROM datos_empresa";
    if (req.query.id_ips) {
      sql += " WHERE id_ips = ?";
      params.push(req.query.id_ips);
    }
    sql += " ORDER BY nombre";
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapEmpresa));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    await ensureEmpresaColumns();
    const [rows] = await pool.query("SELECT * FROM datos_empresa WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Empresa no encontrada");
    }
    res.json(mapEmpresa(rows[0]));
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await ensureEmpresaColumns();
    const body = req.body || {};
    const id = newId();
    await pool.query(
      `INSERT INTO datos_empresa (id, id_ips, nombre, nit, descripcion, direccion, celular, wsp, logo, tamano_logo, padding_logo, disclaimer)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.id_ips || "1",
        body.nombre || "",
        body.nit || "",
        body.desc || body.descripcion || "",
        body.direccion || "",
        body.celular || "",
        body.wsp || "",
        body.logo || "",
        logoSize(body.tamanoLogo),
        logoPadding(body.paddingLogo),
        disclaimerParaGuardar(body.disclaimer),
      ]
    );
    const [rows] = await pool.query("SELECT * FROM datos_empresa WHERE id = ?", [id]);
    res.status(201).json({ ...mapEmpresa(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM datos_empresa WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Empresa no encontrada");
    }
    await ensureEmpresaColumns();
    const current = rows[0];
    const body = req.body || {};
    await pool.query(
      `UPDATE datos_empresa SET id_ips = ?, nombre = ?, nit = ?, descripcion = ?, direccion = ?, celular = ?, wsp = ?, logo = ?, tamano_logo = ?, padding_logo = ?, disclaimer = ?
       WHERE id = ?`,
      [
        body.id_ips !== undefined ? body.id_ips : current.id_ips,
        body.nombre !== undefined ? body.nombre : current.nombre,
        body.nit !== undefined ? body.nit : current.nit,
        body.desc !== undefined ? body.desc : body.descripcion !== undefined ? body.descripcion : current.descripcion,
        body.direccion !== undefined ? body.direccion : current.direccion,
        body.celular !== undefined ? body.celular : current.celular,
        body.wsp !== undefined ? body.wsp : current.wsp,
        body.logo !== undefined ? body.logo : current.logo,
        body.tamanoLogo !== undefined ? logoSize(body.tamanoLogo) : logoSize(current.tamano_logo),
        body.paddingLogo !== undefined ? logoPadding(body.paddingLogo) : logoPadding(current.padding_logo),
        body.disclaimer !== undefined ? disclaimerParaGuardar(body.disclaimer) : current.disclaimer,
        current.id,
      ]
    );
    const [updated] = await pool.query("SELECT * FROM datos_empresa WHERE id = ?", [current.id]);
    res.json(mapEmpresa(updated[0]));
  })
);

module.exports = router;
