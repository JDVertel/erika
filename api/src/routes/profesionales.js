const express = require("express");
const pool = require("../db/pool");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields } = require("../lib/http");
const { mapProfesional, upsertProfesional, removeProfesional } = require("../domain/profesionales");

const router = express.Router();
const LISTA = "id, id_ips, rol, name1, name2, apell1, apell2, tipo, doc, cel, correo, reg_medico, tarjeta_profesional, tipo_documento, num_documento, email, telefono, estado";

async function ensureFirmaColumn() {
  try {
    await pool.query("ALTER TABLE profesionales ADD COLUMN firma MEDIUMTEXT NULL");
  } catch (error) {
    if (error.code !== "ER_DUP_FIELDNAME") {
      throw error;
    }
  }
}

function normalizarFirma(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "";
  }
  const firma = String(valor);
  if (!firma.startsWith("data:image/png;base64,")) {
    throw httpError(400, "La firma debe ser una imagen PNG");
  }
  if (firma.length > 180000) {
    throw httpError(400, "La firma es demasiado grande");
  }
  return firma;
}

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.id_ips) {
      where.push("id_ips = ?");
      params.push(req.query.id_ips);
    }
    if (req.query.estado) {
      where.push("estado = ?");
      params.push(req.query.estado);
    }
    if (req.query.tipo) {
      where.push("tipo = ?");
      params.push(req.query.tipo);
    }
    await ensureFirmaColumn();
    const sql = `SELECT ${LISTA} FROM profesionales ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY name1, apell1`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapProfesional));
  })
);

router.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    await ensureFirmaColumn();
    const [rows] = await pool.query("SELECT * FROM profesionales WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Profesional no encontrado");
    }
    res.json(mapProfesional(rows[0]));
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["name1", "apell1"]);
    const id = body.id || newId();
    const saved = await upsertProfesional(pool, {
      id,
      id_ips: body.id_ips || "1",
      nombre: body.name1 || body.nombre || "",
      name2: body.name2 || "",
      apellido: body.apell1 || body.apellido || "",
      apell2: body.apell2 || "",
      tipo: body.tipo || body.tipo_consulta || "",
      tipo_consulta: body.tipo || body.tipo_consulta || "",
      doc: body.doc || "",
      telefono: body.cel || body.telefono || "",
      cel: body.cel || body.telefono || "",
      email: body.correo || body.email || "",
      correo: body.correo || body.email || "",
      tarjeta_profesional: body.reg_medico || body.tarjeta_profesional || "",
      reg_medico: body.reg_medico || body.tarjeta_profesional || "",
      tipo_documento: body.tipo_documento || "",
      num_documento: body.num_documento || "",
      estado: body.estado || "activo",
    });
    res.status(201).json({ ...saved, name: saved.id });
  })
);

router.put(
  "/:id/firma",
  requireAuth,
  asyncHandler(async (req, res) => {
    await ensureFirmaColumn();
    if (req.user.rol !== "admin" && req.user.uid !== req.params.id) {
      throw httpError(403, "Solo puedes registrar tu propia firma");
    }
    const [rows] = await pool.query("SELECT id FROM profesionales WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Profesional no encontrado");
    }
    const firma = normalizarFirma(req.body?.firma);
    await pool.query("UPDATE profesionales SET firma = ? WHERE id = ?", [firma || null, req.params.id]);
    res.json({ id: req.params.id, firma });
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM profesionales WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Profesional no encontrado");
    }
    const current = mapProfesional(rows[0]);
    const body = req.body || {};
    const saved = await upsertProfesional(pool, {
      id: current.id,
      id_ips: body.id_ips !== undefined ? body.id_ips : current.id_ips,
      nombre: body.name1 !== undefined ? body.name1 : current.name1,
      name2: body.name2 !== undefined ? body.name2 : current.name2,
      apellido: body.apell1 !== undefined ? body.apell1 : current.apell1,
      apell2: body.apell2 !== undefined ? body.apell2 : current.apell2,
      tipo: body.tipo !== undefined ? body.tipo : current.tipo,
      tipo_consulta: body.tipo !== undefined ? body.tipo : current.tipo,
      doc: body.doc !== undefined ? body.doc : current.doc,
      telefono: body.cel !== undefined ? body.cel : body.telefono !== undefined ? body.telefono : current.cel,
      email: body.correo !== undefined ? body.correo : body.email !== undefined ? body.email : current.correo,
      tarjeta_profesional:
        body.reg_medico !== undefined
          ? body.reg_medico
          : body.tarjeta_profesional !== undefined
            ? body.tarjeta_profesional
            : current.reg_medico,
      tipo_documento: body.tipo_documento !== undefined ? body.tipo_documento : current.tipo_documento,
      num_documento: body.num_documento !== undefined ? body.num_documento : current.num_documento,
      estado: body.estado !== undefined ? body.estado : current.estado,
    });
    res.json(saved);
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    await removeProfesional(pool, req.params.id);
    res.status(204).send();
  })
);

module.exports = router;
