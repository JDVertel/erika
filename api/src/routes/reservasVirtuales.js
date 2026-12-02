const express = require("express");
const pool = require("../db/pool");
const { asyncHandler, httpError, newId, parseJson } = require("../lib/http");
const { asegurarColumnasAgenda, horaValida } = require("../domain/agendas");

// Las reservas virtuales solo aplican a clases. Cada agenda de clase es una
// sesión grupal con hora de inicio fija: varios pacientes pueden reservarla.
const SERVICIOS = [{ categoria: "clase", agenda: "clases", nombre: "Clases" }];

const CANCELADAS = new Set(["cancelada", "cancelado", "no", "no asistio", "no asistió"]);

function hoy() {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

function horaActual() {
  const ahora = new Date();
  return `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;
}

// Una clase ya no se puede reservar si su fecha pasó o si hoy ya empezó.
function yaEmpezo(fecha, hora) {
  const dia = String(fecha).slice(0, 10);
  return dia < hoy() || (dia === hoy() && hora <= horaActual());
}

function sesiones(fila) {
  const paquete = Number(fila.combo);
  const cantidad = Number(fila.cant);
  const base = Number.isFinite(paquete) && paquete > 0 ? paquete : 1;
  return base * (Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1);
}

function cuenta(estado) {
  return !CANCELADAS.has(String(estado || "").trim().toLowerCase());
}

function datos(body) {
  const email = String(body?.email || "").trim().toLowerCase();
  const tipo = String(body?.tipo_documento || "").trim().toUpperCase();
  const numero = String(body?.num_documento || "").trim();
  if (!email || !tipo || !numero) {
    throw httpError(400, "Escribe el correo, el tipo y el número de documento.");
  }
  if (!["CC", "TI", "CE", "PA"].includes(tipo)) {
    throw httpError(400, "Elige un tipo de documento válido.");
  }
  return { email, tipo, numero, documento: `${tipo}${numero}` };
}

async function pacienteDe(executor, identidad) {
  const [rows] = await executor.query(
    `SELECT id, numdoc, name1, name2, apell1, apell2, celular, email
     FROM pacientes
     WHERE LOWER(TRIM(email)) = ?
       AND (numdoc = ? OR numdoc = ? OR (tipo_documento = ? AND numdoc = ?))
     LIMIT 1`,
    [identidad.email, identidad.documento, identidad.numero, identidad.tipo, identidad.numero]
  );
  return rows[0] || null;
}

function clave(tipo, nombre) {
  return `${String(tipo || "").trim().toLowerCase()}|${String(nombre || "").trim().toLowerCase()}`;
}

function primeraImagen(fila) {
  const lista = Array.isArray(fila.imagenes) ? fila.imagenes : parseJson(fila.imagenes, []);
  const primera = (Array.isArray(lista) ? lista : []).map((item) => String(item || "").trim()).find(Boolean);
  return primera || String(fila.img || "").trim();
}

async function imagenesDe(executor, compras) {
  const nombres = [...new Set(compras.map((fila) => String(fila.nombre || "").trim()).filter(Boolean))];
  const mapa = new Map();
  if (!nombres.length) {
    return mapa;
  }
  const [filas] = await executor.query(
    `SELECT tipo, nombre, img, imagenes FROM vitrina WHERE nombre IN (${nombres.map(() => "?").join(", ")})`,
    nombres
  );
  filas.forEach((fila) => {
    const img = primeraImagen(fila);
    if (!img) {
      return;
    }
    mapa.set(clave(fila.tipo, fila.nombre), img);
    if (!mapa.has(clave("", fila.nombre))) {
      mapa.set(clave("", fila.nombre), img);
    }
  });
  return mapa;
}

function imagenDe(mapa, tipo, nombre) {
  return mapa.get(clave(tipo, nombre)) || mapa.get(clave("", nombre)) || "";
}

async function saldos(executor, numdoc) {
  const [compras] = await executor.query(
    "SELECT categoria, nombre, combo, cant, fecha FROM facturas_detalle WHERE idpac = ?",
    [numdoc]
  );
  const imagenes = await imagenesDe(executor, compras);
  const [citas] = await executor.query(
    "SELECT tipo, estado, fecha FROM citas WHERE numdoc = ?",
    [numdoc]
  );
  return SERVICIOS.map((servicio) => {
    const filas = compras.filter((fila) => String(fila.categoria || "").toLowerCase() === servicio.categoria);
    const compradas = filas.reduce((suma, fila) => suma + sesiones(fila), 0);
    const items = [];
    filas.forEach((fila) => {
      const nombre = String(fila.nombre || "").trim();
      if (!nombre) {
        return;
      }
      const actual = items.find((item) => item.nombre === nombre);
      if (actual) {
        actual.sesiones += sesiones(fila);
        return;
      }
      items.push({ nombre, sesiones: sesiones(fila), img: imagenDe(imagenes, servicio.categoria, nombre) });
    });
    // Solo descuentan el paquete las citas desde la primera compra de ese servicio.
    const desde = filas.map((fila) => String(fila.fecha || "").slice(0, 10)).filter(Boolean).sort()[0] || "";
    const programadas = citas.filter(
      (cita) => cita.tipo === servicio.agenda && cuenta(cita.estado) && String(cita.fecha || "").slice(0, 10) >= desde
    ).length;
    return {
      ...servicio,
      compradas,
      programadas,
      items,
      restantes: Math.max(0, compradas - programadas),
    };
  }).filter((servicio) => servicio.compradas > 0);
}

async function historialDe(executor, numdoc) {
  const clases = SERVICIOS.map((servicio) => servicio.agenda);
  const [citas] = await executor.query(
    `SELECT c.id, c.fecha, c.hora, c.tipo, c.estado, p.name1, p.apell1
     FROM citas c
     LEFT JOIN profesionales p ON p.id = c.idprofesional
     WHERE c.numdoc = ? AND c.tipo IN (${clases.map(() => "?").join(", ")})
     ORDER BY c.fecha DESC, c.hora DESC`,
    [numdoc, ...clases]
  );
  return citas.map((cita) => ({
    id: cita.id,
    fecha: String(cita.fecha || "").slice(0, 10),
    hora: String(cita.hora || ""),
    nombre: SERVICIOS.find((servicio) => servicio.agenda === cita.tipo)?.nombre || cita.tipo,
    estado: String(cita.estado || ""),
    profesional: [cita.name1, cita.apell1].filter(Boolean).join(" "),
  }));
}

async function agendasDisponibles(executor, servicios, numdoc) {
  const activas = servicios.filter((servicio) => servicio.restantes > 0);
  if (!activas.length) {
    return [];
  }
  const clases = activas.map((servicio) => servicio.agenda);
  const [agendas] = await executor.query(
    `SELECT a.id, a.fecha, a.hora_inicio, a.clase, a.id_profesional, p.name1, p.apell1
     FROM agendas a
     LEFT JOIN profesionales p ON p.id = a.id_profesional
     WHERE a.fecha >= ? AND a.clase IN (${clases.map(() => "?").join(", ")})
     ORDER BY a.fecha, a.hora_inicio, p.name1`,
    [hoy(), ...clases]
  );
  if (!agendas.length) {
    return [];
  }
  // El paciente no puede reservar dos veces la misma clase.
  const [propias] = await executor.query("SELECT id_agenda, estado FROM citas WHERE numdoc = ?", [numdoc]);
  const reservadas = new Set(propias.filter((cita) => cuenta(cita.estado)).map((cita) => cita.id_agenda));
  return agendas
    .map((agenda) => ({ ...agenda, hora: horaValida(agenda.hora_inicio) }))
    .filter((agenda) => agenda.hora && !yaEmpezo(agenda.fecha, agenda.hora) && !reservadas.has(agenda.id))
    .map((agenda) => ({
      id: agenda.id,
      fecha: String(agenda.fecha).slice(0, 10),
      hora: agenda.hora,
      clase: agenda.clase,
      nombre: SERVICIOS.find((item) => item.agenda === agenda.clase)?.nombre || agenda.clase,
      profesional: [agenda.name1, agenda.apell1].filter(Boolean).join(" "),
    }));
}

const router = express.Router();

router.use(
  asyncHandler(async (req, res, next) => {
    await asegurarColumnasAgenda();
    next();
  })
);

router.post(
  "/consultar",
  asyncHandler(async (req, res) => {
    const identidad = datos(req.body);
    const paciente = await pacienteDe(pool, identidad);
    if (!paciente) {
      throw httpError(404, "No encontramos compras con ese correo y documento.");
    }
    const servicios = await saldos(pool, paciente.numdoc);
    const agendas = await agendasDisponibles(pool, servicios, paciente.numdoc);
    const historial = await historialDe(pool, paciente.numdoc);
    res.json({
      paciente: [paciente.name1, paciente.name2, paciente.apell1, paciente.apell2].filter(Boolean).join(" "),
      servicios,
      agendas,
      historial,
    });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const identidad = datos(req.body);
    const agendaId = String(req.body?.id_agenda || "");
    if (!agendaId) {
      throw httpError(400, "Elige el día y la hora de la clase.");
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const paciente = await pacienteDe(connection, identidad);
      if (!paciente) {
        throw httpError(404, "No encontramos compras con ese correo y documento.");
      }
      const [agendas] = await connection.query(
        "SELECT id, fecha, hora_inicio, clase, id_profesional FROM agendas WHERE id = ? LIMIT 1 FOR UPDATE",
        [agendaId]
      );
      const agenda = agendas[0];
      const hora = horaValida(agenda?.hora_inicio);
      if (!agenda || !hora || yaEmpezo(agenda.fecha, hora)) {
        throw httpError(404, "Esa clase ya no está disponible.");
      }
      const servicios = await saldos(connection, paciente.numdoc);
      const servicio = servicios.find((item) => item.agenda === agenda.clase);
      if (!servicio || servicio.restantes < 1) {
        throw httpError(409, "Ya no tienes clases disponibles.");
      }
      const [propias] = await connection.query(
        "SELECT id, estado FROM citas WHERE id_agenda = ? AND numdoc = ? FOR UPDATE",
        [agendaId, paciente.numdoc]
      );
      if (propias.some((cita) => cuenta(cita.estado))) {
        throw httpError(409, "Ya tienes reservada esa clase. Elige otra.");
      }
      const id = newId();
      const nombre = [paciente.name1, paciente.name2, paciente.apell1, paciente.apell2].filter(Boolean).join(" ");
      await connection.query(
        `INSERT INTO citas
          (id, paciente, numdoc, telpaciente, estado, hora, id_agenda, tipo, fecha, idprofesional)
         VALUES (?, ?, ?, ?, '0', ?, ?, ?, ?, ?)`,
        [id, nombre, paciente.numdoc, paciente.celular || "", hora, agenda.id, agenda.clase, agenda.fecha, agenda.id_profesional]
      );
      await connection.commit();
      const siguientes = await saldos(pool, paciente.numdoc);
      res.status(201).json({ id, fecha: String(agenda.fecha).slice(0, 10), hora, nombre: servicio.nombre, servicios: siguientes });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

module.exports = router;
