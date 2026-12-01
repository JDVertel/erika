const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, dateOrNull } = require("../lib/http");

const router = express.Router();
router.use(requireAuth);

let columnsReady;

function ensurePacienteColumns() {
  if (!columnsReady) {
    columnsReady = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM pacientes");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("tipo_documento")) {
        await pool.query("ALTER TABLE pacientes ADD COLUMN tipo_documento VARCHAR(10) NOT NULL DEFAULT ''");
      }
      if (!names.has("sexo")) {
        await pool.query("ALTER TABLE pacientes ADD COLUMN sexo VARCHAR(20) NOT NULL DEFAULT ''");
      }
    })();
  }
  return columnsReady;
}

function mapPaciente(row) {
  return {
    id: row.id,
    numdoc: row.numdoc,
    tipo_documento: row.tipo_documento || "",
    name1: row.name1,
    name2: row.name2,
    apell1: row.apell1,
    apell2: row.apell2,
    celular: row.celular,
    email: row.email,
    dir: row.dir,
    fnacimiento: row.fnacimiento,
    sexo: row.sexo || "",
    id_ips: row.id_ips,
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    await ensurePacienteColumns();
    const params = [];
    const where = [];
    if (req.query.numdoc) {
      where.push("numdoc = ?");
      params.push(req.query.numdoc);
    }
    if (req.query.id_ips) {
      where.push("id_ips = ?");
      params.push(req.query.id_ips);
    }
    const sql = `SELECT * FROM pacientes ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY apell1, name1`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapPaciente));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM pacientes WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Paciente no encontrado");
    }
    res.json(mapPaciente(rows[0]));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    await ensurePacienteColumns();
    const body = req.body || {};
    requireFields(body, ["numdoc", "tipo_documento", "name1", "apell1", "celular", "fnacimiento", "sexo"]);
    const id = newId();
    await pool.query(
      `INSERT INTO pacientes
        (id, numdoc, tipo_documento, name1, name2, apell1, apell2, celular, email, dir, fnacimiento, sexo, id_ips)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        String(body.numdoc).trim(),
        String(body.tipo_documento).trim(),
        body.name1 || "",
        body.name2 || "",
        body.apell1 || "",
        body.apell2 || "",
        body.celular || "",
        body.email || "",
        body.dir || "",
        dateOrNull(body.fnacimiento),
        body.sexo || "",
        body.id_ips || "1",
      ]
    );
    const [rows] = await pool.query("SELECT * FROM pacientes WHERE id = ?", [id]);
    res.status(201).json({ ...mapPaciente(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM pacientes WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Paciente no encontrado");
    }
    await ensurePacienteColumns();
    const current = rows[0];
    const body = req.body || {};
    await pool.query(
      `UPDATE pacientes SET
        numdoc = ?, tipo_documento = ?, name1 = ?, name2 = ?, apell1 = ?, apell2 = ?, celular = ?, email = ?, dir = ?,
        fnacimiento = ?, sexo = ?, id_ips = ?
       WHERE id = ?`,
      [
        body.numdoc !== undefined ? String(body.numdoc).trim() : current.numdoc,
        body.tipo_documento !== undefined ? body.tipo_documento : current.tipo_documento,
        body.name1 !== undefined ? body.name1 : current.name1,
        body.name2 !== undefined ? body.name2 : current.name2,
        body.apell1 !== undefined ? body.apell1 : current.apell1,
        body.apell2 !== undefined ? body.apell2 : current.apell2,
        body.celular !== undefined ? body.celular : current.celular,
        body.email !== undefined ? body.email : current.email,
        body.dir !== undefined ? body.dir : current.dir,
        body.fnacimiento !== undefined ? dateOrNull(body.fnacimiento) : current.fnacimiento,
        body.sexo !== undefined ? body.sexo : current.sexo,
        body.id_ips !== undefined ? body.id_ips : current.id_ips,
        current.id,
      ]
    );
    const [updated] = await pool.query("SELECT * FROM pacientes WHERE id = ?", [current.id]);
    res.json(mapPaciente(updated[0]));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("DELETE FROM pacientes WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Paciente no encontrado");
    }
    res.status(204).send();
  })
);

module.exports = router;
