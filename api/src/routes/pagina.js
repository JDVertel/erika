const express = require("express");
const pool = require("../db/pool");
const { requireAdmin } = require("../middleware/auth");
const { asyncHandler, httpError, newId } = require("../lib/http");

const router = express.Router();

const SLOGAN_INICIAL = "Tu recuperación es nuestro objetivo !";

const TEXT_FIELDS = [
  "quienessomos",
  "mision",
  "vision",
  "nuestrosservicios",
  "nuestrosservicios_lm",
  "clasesrutinas",
  "clasesrutinas_lm",
  "tiendaonline",
  "tiendaonline_lm",
  "slogan",
];

let columnsReady;

function ensurePaginaColumns() {
  if (!columnsReady) {
    columnsReady = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM datos_pagina");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("slogan")) {
        await pool.query(
          "ALTER TABLE datos_pagina ADD COLUMN slogan VARCHAR(180) NOT NULL DEFAULT 'Tu recuperación es nuestro objetivo !'"
        );
      }
    })();
  }
  return columnsReady;
}

function mapPagina(row) {
  const page = { id: row.id, id_ips: row.id_ips };
  for (const field of TEXT_FIELDS) {
    page[field] = field === "slogan" ? row[field] || SLOGAN_INICIAL : row[field] || "";
  }
  return page;
}

async function readOrCreate(idIps = "1") {
  await ensurePaginaColumns();
  const [rows] = await pool.query("SELECT * FROM datos_pagina WHERE id_ips = ? LIMIT 1", [idIps]);
  if (rows[0]) {
    return rows[0];
  }
  const id = newId();
  await pool.query("INSERT INTO datos_pagina (id, id_ips, slogan) VALUES (?, ?, ?)", [id, idIps, SLOGAN_INICIAL]);
  const [created] = await pool.query("SELECT * FROM datos_pagina WHERE id = ?", [id]);
  return created[0];
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const idIps = String(req.query.id_ips || "1");
    if (req.query.id_ips) {
      res.json([mapPagina(await readOrCreate(idIps))]);
      return;
    }
    await ensurePaginaColumns();
    const [rows] = await pool.query("SELECT * FROM datos_pagina");
    if (!rows.length) {
      res.json([mapPagina(await readOrCreate("1"))]);
      return;
    }
    res.json(rows.map(mapPagina));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    await ensurePaginaColumns();
    const [rows] = await pool.query("SELECT * FROM datos_pagina WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Página no encontrada");
    }
    res.json(mapPagina(rows[0]));
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await ensurePaginaColumns();
    const body = req.body || {};
    const id = newId();
    const values = TEXT_FIELDS.map((field) => body[field] || "");
    await pool.query(
      `INSERT INTO datos_pagina (id, id_ips, ${TEXT_FIELDS.join(", ")})
       VALUES (?, ?, ${TEXT_FIELDS.map(() => "?").join(", ")})`,
      [id, body.id_ips || "1", ...values]
    );
    const [rows] = await pool.query("SELECT * FROM datos_pagina WHERE id = ?", [id]);
    res.status(201).json({ ...mapPagina(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await ensurePaginaColumns();
    const [rows] = await pool.query("SELECT * FROM datos_pagina WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Página no encontrada");
    }
    const current = rows[0];
    const body = req.body || {};
    const assignments = ["id_ips = ?"];
    const params = [body.id_ips !== undefined ? body.id_ips : current.id_ips];
    for (const field of TEXT_FIELDS) {
      assignments.push(`${field} = ?`);
      params.push(body[field] !== undefined ? body[field] : current[field]);
    }
    params.push(current.id);
    await pool.query(`UPDATE datos_pagina SET ${assignments.join(", ")} WHERE id = ?`, params);
    const [updated] = await pool.query("SELECT * FROM datos_pagina WHERE id = ?", [current.id]);
    res.json(mapPagina(updated[0]));
  })
);

module.exports = router;
