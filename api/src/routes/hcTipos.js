const express = require("express");
const pool = require("../db/pool");
const { asyncHandler, httpError, newId, parseJson } = require("../lib/http");
const { requireAdmin, requireAuth } = require("../middleware/auth");

const CLAVES = new Set([
  "consulta",
  "observacion",
  "estatica",
  "postural",
  "dinamica",
  "escala",
  "imagenes",
  "exploracion",
  "muscular",
  "analisis",
  "diagnostico",
  "tratamiento",
  "orden",
]);

const CAMPOS = {
  consulta: ["motivoConsulta", "Enfermedad", "TratPrevios", "MedPrevios", "peso", "talla", "temp", "fcardiaca", "frespiratoria", "tarterial"],
  observacion: ["obs_marcha", "detalle_marcha", "obs_tipo", "detalle_movilidad"],
  estatica: ["i_est_piel", "detalle_piel", "i_est_lesiones", "detalle_lesiones", "i_e_biotipo", "i_e_postura"],
  postural: ["v_anterior", "detalle_anterior", "v_lateral", "detalle_lateral", "v_posterior", "detalle_posterior"],
  dinamica: ["clase_apoyo", "detalle_apoyo", "clase_balanceo", "detalle_balanceo", "clase_adaptaciones"],
  escala: ["escala", "Circunstancias", "Tipo", "Antiguedad"],
  imagenes: ["tipoImagenD", "imgDescripcion"],
  exploracion: ["tipoclase", "tipomusculo", "detalle", "evalFisicaObservaciones"],
  muscular: ["tipoevaluacionM", "caracteristicaM", "detalleM", "emuscular", "musculo"],
  analisis: ["Data_analisis"],
  diagnostico: ["NewAntec"],
  tratamiento: ["cumsElegidos", "planTratamiento", "objetivos"],
  orden: ["NewAntec"],
};

function modulosLimpios(valor) {
  if (!Array.isArray(valor) || !valor.length) {
    throw httpError(400, "Selecciona al menos un módulo");
  }
  const vistos = new Set();
  return valor.map((item) => {
    const clave = String(item?.clave || "").trim();
    if (!CLAVES.has(clave) || vistos.has(clave)) {
      throw httpError(400, "Hay un módulo que no se puede usar");
    }
    vistos.add(clave);
    const permitidos = new Set(CAMPOS[clave]);
    const campos = [...new Set((Array.isArray(item.campos) ? item.campos : []).map((campo) => String(campo)))].filter((campo) =>
      permitidos.has(campo)
    );
    return { clave, campos };
  });
}

function fila(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    modulos: parseJson(row.modulos, []),
  };
}

async function ensureHcTipos() {
  if (ensureHcTipos.listo) {
    return;
  }
  await pool.query(
    `CREATE TABLE IF NOT EXISTS hc_tipos (
      id VARCHAR(40) NOT NULL,
      nombre VARCHAR(80) NOT NULL,
      modulos JSON NOT NULL,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
  const [columnas] = await pool.query("SHOW COLUMNS FROM profesionales LIKE 'tipos_hc'");
  if (!columnas.length) {
    await pool.query("ALTER TABLE profesionales ADD COLUMN tipos_hc JSON NULL");
  }
  ensureHcTipos.listo = true;
}

const router = express.Router();
router.use(requireAuth);
router.use(
  asyncHandler(async (req, _res, next) => {
    await ensureHcTipos();
    next();
  })
);

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query("SELECT id, nombre, modulos FROM hc_tipos ORDER BY nombre");
    res.json({ tipos: rows.map(fila) });
  })
);

router.get(
  "/asignacion/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT tipos_hc FROM profesionales WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows.length) {
      throw httpError(404, "Profesional no encontrado");
    }
    const tipos = parseJson(rows[0].tipos_hc, []);
    res.json({ tipos: Array.isArray(tipos) ? tipos.map(String) : [] });
  })
);

router.get(
  "/profesionales",
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query(
      "SELECT id, name1, name2, apell1, apell2, tipos_hc FROM profesionales ORDER BY name1, apell1"
    );
    res.json({
      profesionales: rows.map((row) => ({
        id: row.id,
        nombre: [row.name1, row.name2, row.apell1, row.apell2].filter(Boolean).join(" "),
        tipos: (() => {
          const tipos = parseJson(row.tipos_hc, []);
          return Array.isArray(tipos) ? tipos.map(String) : [];
        })(),
      })),
    });
  })
);

router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const nombre = String(req.body?.nombre || "").trim().slice(0, 80);
    if (!nombre) {
      throw httpError(400, "Escribe el nombre del tipo de historia");
    }
    const modulos = modulosLimpios(req.body?.modulos);
    const id = newId();
    await pool.query("INSERT INTO hc_tipos (id, nombre, modulos) VALUES (?, ?, ?)", [id, nombre, JSON.stringify(modulos)]);
    res.status(201).json({ id, nombre, modulos });
  })
);

router.put(
  "/profesionales/asignaciones",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const asignaciones = Array.isArray(req.body?.asignaciones) ? req.body.asignaciones : [];
    const [tipos] = await pool.query("SELECT id FROM hc_tipos");
    const validos = new Set(tipos.map((tipo) => String(tipo.id)));
    for (const item of asignaciones) {
      const id = String(item?.id || "");
      if (!id) {
        continue;
      }
      const elegidos = [...new Set((Array.isArray(item.tipos) ? item.tipos : []).map(String))].filter((tipo) => validos.has(tipo));
      await pool.query("UPDATE profesionales SET tipos_hc = ? WHERE id = ?", [JSON.stringify(elegidos), id]);
    }
    res.json({ ok: true });
  })
);

router.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const nombre = String(req.body?.nombre || "").trim().slice(0, 80);
    if (!nombre) {
      throw httpError(400, "Escribe el nombre del tipo de historia");
    }
    const modulos = modulosLimpios(req.body?.modulos);
    const [resultado] = await pool.query("UPDATE hc_tipos SET nombre = ?, modulos = ? WHERE id = ?", [
      nombre,
      JSON.stringify(modulos),
      req.params.id,
    ]);
    if (!resultado.affectedRows) {
      throw httpError(404, "Tipo de historia no encontrado");
    }
    res.json({ id: req.params.id, nombre, modulos });
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [resultado] = await pool.query("DELETE FROM hc_tipos WHERE id = ?", [req.params.id]);
    if (!resultado.affectedRows) {
      throw httpError(404, "Tipo de historia no encontrado");
    }
    const [profesionales] = await pool.query("SELECT id, tipos_hc FROM profesionales WHERE tipos_hc IS NOT NULL");
    for (const profesional of profesionales) {
      const tipos = parseJson(profesional.tipos_hc, []);
      if (!Array.isArray(tipos) || !tipos.map(String).includes(String(req.params.id))) {
        continue;
      }
      const siguientes = tipos.map(String).filter((tipo) => tipo !== String(req.params.id));
      await pool.query("UPDATE profesionales SET tipos_hc = ? WHERE id = ?", [JSON.stringify(siguientes), profesional.id]);
    }
    res.json({ id: req.params.id });
  })
);

router.ensureHcTipos = ensureHcTipos;
module.exports = router;
