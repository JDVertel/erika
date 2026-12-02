const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, dateOrNull } = require("../lib/http");
const { asegurarColumnasAgenda, horaValida } = require("../domain/agendas");

const router = express.Router();
router.use(requireAuth);
router.use(
  asyncHandler(async (req, res, next) => {
    await asegurarColumnasAgenda();
    next();
  })
);

// Las clases necesitan hora de inicio; los demás tipos no la usan.
function horaInicioPara(clase, valor) {
  if (clase !== "clases") {
    return null;
  }
  const hora = horaValida(valor);
  if (!hora) {
    throw httpError(400, "Las clases necesitan una hora de inicio.");
  }
  return hora;
}

function mapAgenda(row) {
  return {
    id: row.id,
    id_profesional: row.id_profesional,
    fecha: row.fecha,
    hora_inicio: row.hora_inicio || "",
    id_ips: row.id_ips,
    clase: row.clase,
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.id_profesional) {
      where.push("id_profesional = ?");
      params.push(req.query.id_profesional);
    }
    if (req.query.id_ips) {
      where.push("id_ips = ?");
      params.push(req.query.id_ips);
    }
    if (req.query.clase) {
      where.push("clase = ?");
      params.push(req.query.clase);
    }
    if (req.query.fecha) {
      where.push("fecha = ?");
      params.push(dateOrNull(req.query.fecha));
    }
    if (req.query.fecha_desde) {
      where.push("fecha >= ?");
      params.push(dateOrNull(req.query.fecha_desde));
    }
    if (req.query.fecha_hasta) {
      where.push("fecha <= ?");
      params.push(dateOrNull(req.query.fecha_hasta));
    }
    const sql = `SELECT * FROM agendas ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY fecha, id_profesional`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapAgenda));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM agendas WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Agenda no encontrada");
    }
    res.json(mapAgenda(rows[0]));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["id_profesional", "fecha"]);
    const id = newId();
    const clase = body.clase || "";
    const horaInicio = horaInicioPara(clase, body.hora_inicio);
    if (horaInicio) {
      const [repetidas] = await pool.query(
        "SELECT id FROM agendas WHERE id_profesional = ? AND fecha = ? AND clase = ? AND hora_inicio = ? LIMIT 1",
        [body.id_profesional, dateOrNull(body.fecha), clase, horaInicio]
      );
      if (repetidas.length) {
        throw httpError(409, `Ya existe una clase el ${body.fecha} a las ${horaInicio}.`);
      }
    }
    await pool.query(
      "INSERT INTO agendas (id, id_profesional, fecha, hora_inicio, id_ips, clase) VALUES (?, ?, ?, ?, ?, ?)",
      [id, body.id_profesional, dateOrNull(body.fecha), horaInicio, body.id_ips || "1", clase]
    );
    const [rows] = await pool.query("SELECT * FROM agendas WHERE id = ?", [id]);
    res.status(201).json({ ...mapAgenda(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM agendas WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Agenda no encontrada");
    }
    const current = rows[0];
    const body = req.body || {};
    const clase = body.clase !== undefined ? body.clase : current.clase;
    const horaInicio = horaInicioPara(clase, body.hora_inicio !== undefined ? body.hora_inicio : current.hora_inicio);
    await pool.query(
      "UPDATE agendas SET id_profesional = ?, fecha = ?, hora_inicio = ?, id_ips = ?, clase = ? WHERE id = ?",
      [
        body.id_profesional !== undefined ? body.id_profesional : current.id_profesional,
        body.fecha !== undefined ? dateOrNull(body.fecha) : current.fecha,
        horaInicio,
        body.id_ips !== undefined ? body.id_ips : current.id_ips,
        clase,
        current.id,
      ]
    );
    const [updated] = await pool.query("SELECT * FROM agendas WHERE id = ?", [current.id]);
    res.json(mapAgenda(updated[0]));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const [citas] = await pool.query("SELECT id FROM citas WHERE id_agenda = ? LIMIT 1", [req.params.id]);
    if (citas.length) {
      throw httpError(409, "No se puede eliminar ese día porque ya tiene una cita agendada.");
    }
    const [result] = await pool.query("DELETE FROM agendas WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Agenda no encontrada");
    }
    res.status(204).send();
  })
);

module.exports = router;
