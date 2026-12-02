const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, dateOrNull } = require("../lib/http");

const PLANES = [
  { categoria: "clase", nombre: "Clases" },
  { categoria: "consulta", nombre: "Consultas" },
  { categoria: "fisioterapia", nombre: "Fisioterapia" },
];

function soloAdmin(req, res, next) {
  if (req.user?.rol !== "admin") {
    next(httpError(403, "Solo un administrador puede consultar pacientes"));
    return;
  }
  next();
}

function clavesPaciente(paciente) {
  const claves = new Set([paciente.id, paciente.numdoc].filter(Boolean));
  const tipo = String(paciente.tipo_documento || "").trim();
  const numero = String(paciente.numdoc || "");
  if (tipo && numero && !numero.startsWith(tipo)) {
    claves.add(`${tipo}${numero}`);
  }
  return [...claves];
}

function sesiones(fila) {
  const paquete = Number(fila.combo);
  const cantidad = Number(fila.cant);
  const base = Number.isFinite(paquete) && paquete > 0 ? paquete : 1;
  return base * (Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1);
}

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
  "/buscar",
  soloAdmin,
  asyncHandler(async (req, res) => {
    await ensurePacienteColumns();
    const q = String(req.query.q || "").trim();
    if (q.length < 2) {
      throw httpError(400, "Escribe al menos 2 caracteres");
    }
    const like = `%${q}%`;
    const [rows] = await pool.query(
      `SELECT * FROM pacientes
       WHERE CONCAT_WS(' ', name1, name2, apell1, apell2) LIKE ?
          OR email LIKE ? OR numdoc LIKE ? OR celular LIKE ?
       ORDER BY apell1, name1
       LIMIT 30`,
      [like, like, like, like]
    );
    res.json(rows.map(mapPaciente));
  })
);

router.get(
  "/:id/expediente",
  soloAdmin,
  asyncHandler(async (req, res) => {
    await ensurePacienteColumns();
    const [rows] = await pool.query("SELECT * FROM pacientes WHERE id = ? LIMIT 1", [req.params.id]);
    const paciente = rows[0];
    if (!paciente) {
      throw httpError(404, "Paciente no encontrado");
    }
    const claves = clavesPaciente(paciente);
    const marcas = claves.map(() => "?").join(", ");
    const [detalle] = await pool.query(
      `SELECT idfact, fecha, categoria, nombre, combo, cant, precio, subt
       FROM facturas_detalle WHERE idpac IN (${marcas})
       ORDER BY fecha DESC, idfact`,
      claves
    );
    const [citas] = await pool.query(
      `SELECT c.id, c.fecha, c.hora, c.estado, c.tipo, c.paciente,
              TRIM(CONCAT(COALESCE(p.name1, ''), ' ', COALESCE(p.apell1, ''))) AS profesional
       FROM citas c
       LEFT JOIN profesionales p ON p.id = c.idprofesional
       WHERE c.numdoc IN (${marcas})
       ORDER BY c.fecha DESC, c.hora DESC`,
      claves
    );
    const [historias] = await pool.query(
      `SELECT id, tipo_c, fecha FROM hc_cabeceras
       WHERE idpaciente IN (${marcas})
       ORDER BY fecha DESC`,
      claves
    );
    const activas = citas.filter((cita) => !["cancelada", "cancelado", "no", "no asistio", "no asistió"].includes(String(cita.estado || "").trim().toLowerCase()));
    const planes = PLANES.map((plan) => {
      const filas = detalle.filter((fila) => String(fila.categoria || "").toLowerCase() === plan.categoria);
      const compradas = filas.reduce((suma, fila) => suma + sesiones(fila), 0);
      // Solo descuentan el paquete las citas desde la primera compra de ese servicio.
      const desde = filas.map((fila) => String(fila.fecha || "").slice(0, 10)).filter(Boolean).sort()[0] || "";
      const programadas = activas.filter((cita) => {
        const tipo = String(cita.tipo || "").toLowerCase();
        const delPlan = tipo === plan.categoria || (plan.categoria === "clase" && tipo === "clases");
        return delPlan && String(cita.fecha || "").slice(0, 10) >= desde;
      }).length;
      return { ...plan, compradas, programadas, disponibles: Math.max(0, compradas - programadas) };
    }).filter((plan) => plan.compradas > 0 || plan.programadas > 0);
    const compras = [];
    detalle.forEach((fila) => {
      let factura = compras.find((item) => item.idfact === fila.idfact);
      if (!factura) {
        factura = { idfact: fila.idfact, fecha: fila.fecha, lineas: [], total: 0 };
        compras.push(factura);
      }
      factura.lineas.push({
        categoria: fila.categoria,
        nombre: fila.nombre,
        combo: fila.combo,
        cant: fila.cant,
        precio: fila.precio,
        subt: fila.subt,
      });
      factura.total += Number(fila.subt) || 0;
    });
    res.json({
      paciente: mapPaciente(paciente),
      planes,
      compras,
      reservas: citas,
      historias,
    });
  })
);

// Cancela una cita agendada del paciente. La cita queda en el historial con
// estado "cancelada" y deja de descontar del saldo de su plan.
router.post(
  "/:id/reservas/:citaId/cancelar",
  soloAdmin,
  asyncHandler(async (req, res) => {
    const [pacientes] = await pool.query("SELECT * FROM pacientes WHERE id = ? LIMIT 1", [req.params.id]);
    const paciente = pacientes[0];
    if (!paciente) {
      throw httpError(404, "Paciente no encontrado");
    }
    const claves = clavesPaciente(paciente);
    const [citas] = await pool.query(
      `SELECT id, estado FROM citas WHERE id = ? AND numdoc IN (${claves.map(() => "?").join(", ")}) LIMIT 1`,
      [req.params.citaId, ...claves]
    );
    const cita = citas[0];
    if (!cita) {
      throw httpError(404, "Esa reserva no es de este paciente.");
    }
    const estado = String(cita.estado || "").trim().toLowerCase();
    if (estado !== "0" && estado !== "reservada") {
      throw httpError(409, "Solo se pueden cancelar reservas agendadas.");
    }
    await pool.query("UPDATE citas SET estado = 'cancelada' WHERE id = ?", [cita.id]);
    res.json({ id: cita.id, estado: "cancelada" });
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
