const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, dateOrNull } = require("../lib/http");

const router = express.Router();
router.use(requireAuth);

function mapCita(row) {
  return {
    id: row.id,
    paciente: row.paciente,
    numdoc: row.numdoc,
    telpaciente: row.telpaciente,
    estado: row.estado,
    hora: row.hora,
    id_agenda: row.id_agenda,
    tipo: row.tipo,
    fecha: row.fecha,
    idprofesional: row.idprofesional,
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    const filters = {
      id_agenda: "id_agenda",
      fecha: "fecha",
      idprofesional: "idprofesional",
      estado: "estado",
      numdoc: "numdoc",
      tipo: "tipo",
    };
    for (const [queryKey, column] of Object.entries(filters)) {
      if (req.query[queryKey] !== undefined && req.query[queryKey] !== "") {
        where.push(`${column} = ?`);
        params.push(queryKey === "fecha" ? dateOrNull(req.query[queryKey]) : req.query[queryKey]);
      }
    }
    if (req.query.fecha_desde) {
      where.push("fecha >= ?");
      params.push(dateOrNull(req.query.fecha_desde));
    }
    if (req.query.fecha_hasta) {
      where.push("fecha <= ?");
      params.push(dateOrNull(req.query.fecha_hasta));
    }
    const sql = `SELECT * FROM citas ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY fecha, hora`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapCita));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM citas WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Cita no encontrada");
    }
    res.json(mapCita(rows[0]));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const id = newId();
    await pool.query(
      `INSERT INTO citas
        (id, paciente, numdoc, telpaciente, estado, hora, id_agenda, tipo, fecha, idprofesional)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.paciente || "",
        body.numdoc || "",
        body.telpaciente || "",
        body.estado || "reservada",
        body.hora || "",
        body.id_agenda || null,
        body.tipo || "",
        dateOrNull(body.fecha),
        body.idprofesional || null,
      ]
    );
    const [rows] = await pool.query("SELECT * FROM citas WHERE id = ?", [id]);
    res.status(201).json({ ...mapCita(rows[0]), name: id });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM citas WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Cita no encontrada");
    }
    const current = rows[0];
    const body = req.body || {};
    const next = {
      paciente: body.paciente !== undefined ? body.paciente : current.paciente,
      numdoc: body.numdoc !== undefined ? body.numdoc : current.numdoc,
      telpaciente: body.telpaciente !== undefined ? body.telpaciente : current.telpaciente,
      estado: body.estado !== undefined ? body.estado : current.estado,
      hora: body.hora !== undefined ? body.hora : current.hora,
      id_agenda: body.id_agenda !== undefined ? body.id_agenda : current.id_agenda,
      tipo: body.tipo !== undefined ? body.tipo : current.tipo,
      fecha: body.fecha !== undefined ? dateOrNull(body.fecha) : current.fecha,
      idprofesional: body.idprofesional !== undefined ? body.idprofesional : current.idprofesional,
    };
    await pool.query(
      `UPDATE citas SET paciente = ?, numdoc = ?, telpaciente = ?, estado = ?, hora = ?, id_agenda = ?, tipo = ?, fecha = ?, idprofesional = ?
       WHERE id = ?`,
      [
        next.paciente,
        next.numdoc,
        next.telpaciente,
        next.estado,
        next.hora,
        next.id_agenda,
        next.tipo,
        next.fecha,
        next.idprofesional,
        current.id,
      ]
    );
    const [updated] = await pool.query("SELECT * FROM citas WHERE id = ?", [current.id]);
    res.json(mapCita(updated[0]));
  })
);

router.patch(
  "/:id/estado",
  asyncHandler(async (req, res) => {
    const estado = req.body?.estado;
    if (!estado) {
      throw httpError(400, "Falta el estado");
    }
    const [result] = await pool.query("UPDATE citas SET estado = ? WHERE id = ?", [estado, req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Cita no encontrada");
    }
    const [rows] = await pool.query("SELECT * FROM citas WHERE id = ?", [req.params.id]);
    res.json(mapCita(rows[0]));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("DELETE FROM citas WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Cita no encontrada");
    }
    res.status(204).send();
  })
);

module.exports = router;
