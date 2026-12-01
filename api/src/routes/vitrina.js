const express = require("express");
const pool = require("../db/pool");
const { requireAuth, optionalAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, parseJson, asNumber, boolFrom } = require("../lib/http");

const router = express.Router();

let columnsReady;

function ensureVitrinaColumns() {
  if (!columnsReady) {
    columnsReady = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM vitrina");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("imagenes")) {
        await pool.query("ALTER TABLE vitrina ADD COLUMN imagenes JSON NULL");
      }
      if (!names.has("precio_compra")) {
        await pool.query("ALTER TABLE vitrina ADD COLUMN precio_compra DECIMAL(12,2) NULL");
      }
    })();
  }
  return columnsReady;
}

function listaImagenes(value, img) {
  const parsed = Array.isArray(value) ? value : parseJson(value, []);
  const lista = (Array.isArray(parsed) ? parsed : [])
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, 3);
  if (!lista.length && img) {
    return [String(img)];
  }
  return lista;
}

function imagenesParaGuardar(body, current) {
  if (Array.isArray(body.imagenes)) {
    return listaImagenes(body.imagenes, body.img);
  }
  const actuales = current ? listaImagenes(current.imagenes, current.img) : [];
  if (body.img === undefined) {
    return actuales;
  }
  const img = String(body.img || "").trim();
  if (!img) {
    return actuales;
  }
  if (actuales.includes(img)) {
    return actuales;
  }
  return [img, ...actuales].slice(0, 3);
}

function mapVitrina(row) {
  const precio = row.precio === null || row.precio === undefined ? null : Number(row.precio);
  const imagenes = listaImagenes(row.imagenes, row.img);
  return {
    id: row.id,
    id_ips: row.id_ips,
    tipo: row.tipo,
    nombre: row.nombre,
    desc: row.descripcion || "",
    precio,
    precio_compra: row.precio_compra === null || row.precio_compra === undefined ? null : Number(row.precio_compra),
    precios: parseJson(row.precios, null),
    cant: Number(row.cant || 0),
    publicado: Boolean(row.publicado),
    img: imagenes[0] || row.img || "",
    imagenes,
  };
}

router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    if (!req.user) {
      where.push("publicado = 1");
      where.push("(tipo <> 'producto' OR cant > 0)");
    }
    if (req.query.id_ips) {
      where.push("id_ips = ?");
      params.push(req.query.id_ips);
    }
    if (req.query.tipo) {
      where.push("tipo = ?");
      params.push(req.query.tipo);
    }
    await ensureVitrinaColumns();
    const sql = `SELECT * FROM vitrina ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY nombre`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapVitrina));
  })
);

router.get(
  "/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    await ensureVitrinaColumns();
    const [rows] = await pool.query("SELECT * FROM vitrina WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Elemento de vitrina no encontrado");
    }
    if (!req.user && (!rows[0].publicado || (rows[0].tipo === "producto" && Number(rows[0].cant || 0) <= 0))) {
      throw httpError(404, "Elemento de vitrina no encontrado");
    }
    res.json(mapVitrina(rows[0]));
  })
);

router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["nombre", "tipo"]);
    await ensureVitrinaColumns();
    const id = newId();
    const precios = body.precios === undefined ? null : JSON.stringify(body.precios);
    const imagenes = imagenesParaGuardar(body, null);
    await pool.query(
      `INSERT INTO vitrina (id, id_ips, tipo, nombre, descripcion, precio, precio_compra, precios, cant, publicado, img, imagenes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.id_ips || "1",
        body.tipo,
        body.nombre,
        body.desc || body.descripcion || "",
        body.precio === undefined || body.precio === "" ? null : asNumber(body.precio, null),
        body.precio_compra === undefined || body.precio_compra === "" ? null : asNumber(body.precio_compra, null),
        precios,
        body.tipo === "producto" ? 0 : asNumber(body.cant, 0),
        boolFrom(body.publicado === undefined ? true : body.publicado) ? 1 : 0,
        imagenes[0] || "",
        JSON.stringify(imagenes),
      ]
    );
    const [rows] = await pool.query("SELECT * FROM vitrina WHERE id = ?", [id]);
    res.status(201).json({ ...mapVitrina(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    await ensureVitrinaColumns();
    const [rows] = await pool.query("SELECT * FROM vitrina WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Elemento de vitrina no encontrado");
    }
    const current = rows[0];
    const body = req.body || {};
    const descripcion =
      body.desc !== undefined ? body.desc : body.descripcion !== undefined ? body.descripcion : current.descripcion;
    const precios =
      body.precios !== undefined ? JSON.stringify(body.precios) : current.precios ? JSON.stringify(parseJson(current.precios, null)) : null;
    const imagenes = imagenesParaGuardar(body, current);
    const tipo = body.tipo !== undefined ? body.tipo : current.tipo;
    const cant = tipo === "producto"
      ? Number(current.cant || 0)
      : body.cant !== undefined
        ? asNumber(body.cant, 0)
        : Number(current.cant || 0);
    const publicado = body.publicado !== undefined ? boolFrom(body.publicado) : Boolean(current.publicado);
    if (tipo === "producto" && cant <= 0 && body.publicado !== undefined && publicado && !current.publicado) {
      throw httpError(409, "Un producto sin existencia no se publica en la vitrina.");
    }
    await pool.query(
      `UPDATE vitrina SET id_ips = ?, tipo = ?, nombre = ?, descripcion = ?, precio = ?, precio_compra = ?, precios = ?, cant = ?, publicado = ?, img = ?, imagenes = ?
       WHERE id = ?`,
      [
        body.id_ips !== undefined ? body.id_ips : current.id_ips,
        tipo,
        body.nombre !== undefined ? body.nombre : current.nombre,
        descripcion,
        body.precio !== undefined ? (body.precio === "" || body.precio === null ? null : asNumber(body.precio, null)) : current.precio,
        body.precio_compra !== undefined ? (body.precio_compra === "" || body.precio_compra === null ? null : asNumber(body.precio_compra, null)) : current.precio_compra,
        precios,
        cant,
        publicado ? 1 : 0,
        imagenes[0] || "",
        JSON.stringify(imagenes),
        current.id,
      ]
    );
    const [updated] = await pool.query("SELECT * FROM vitrina WHERE id = ?", [current.id]);
    res.json(mapVitrina(updated[0]));
  })
);

router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("DELETE FROM vitrina WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Elemento de vitrina no encontrado");
    }
    res.status(204).send();
  })
);

module.exports = router;
