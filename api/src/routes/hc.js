const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, parseJson } = require("../lib/http");

const HC_COLECCIONES = new Set([
  "hc1_datosconsulta",
  "hc2_datosobservacion",
  "hc3_inspecionestatica",
  "hc4_datosevalpostural",
  "hc5_datos_insp_dinamica",
  "hc6_escvisualdolor",
  "hc7_imgdiagnosticas",
  "hc8_expfisica",
  "hc9_expmuscular",
  "hc10_analisis",
  "hc11_diagnosticos",
  "hc12_tratamiento",
  "hc13_ordenmedica",
]);

const router = express.Router();
router.use(requireAuth);

let columnasCabeceraListas = false;

async function ensureCabeceraColumns() {
  if (columnasCabeceraListas) {
    return;
  }
  const alteraciones = [
    "ALTER TABLE hc_cabeceras ADD COLUMN profesional JSON NULL",
    "ALTER TABLE hc_cabeceras ADD COLUMN usuario JSON NULL",
  ];
  for (const sql of alteraciones) {
    try {
      await pool.query(sql);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") {
        throw error;
      }
    }
  }
  columnasCabeceraListas = true;
}

function jsonONull(valor) {
  if (!valor || typeof valor !== "object") {
    return null;
  }
  return JSON.stringify(valor);
}

function mapCabecera(row) {
  return {
    id: row.id,
    idHC: row.id,
    name: row.id,
    idpaciente: row.idpaciente,
    idprofesional: row.idprofesional,
    idips: row.idips,
    tipoC: row.tipo_c,
    fecha: row.fecha,
    profesional: parseJson(row.profesional, null),
    usuario: parseJson(row.usuario, null),
  };
}

function assertColeccion(coleccion) {
  if (!HC_COLECCIONES.has(coleccion)) {
    throw httpError(400, "Sección de historia clínica no válida");
  }
}

router.get(
  "/cabeceras",
  asyncHandler(async (req, res) => {
    await ensureCabeceraColumns();
    const params = [];
    const where = [];
    if (req.query.idpaciente) {
      where.push("idpaciente = ?");
      params.push(req.query.idpaciente);
    }
    if (req.query.idprofesional) {
      where.push("idprofesional = ?");
      params.push(req.query.idprofesional);
    }
    if (req.query.idips) {
      where.push("idips = ?");
      params.push(req.query.idips);
    }
    const sql = `SELECT * FROM hc_cabeceras ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC`;
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapCabecera));
  })
);

router.get(
  "/cabeceras/:id",
  asyncHandler(async (req, res) => {
    await ensureCabeceraColumns();
    const [rows] = await pool.query("SELECT * FROM hc_cabeceras WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Historia clínica no encontrada");
    }
    res.json(mapCabecera(rows[0]));
  })
);

async function firmaDelProfesional(idprofesional) {
  try {
    await pool.query("ALTER TABLE profesionales ADD COLUMN firma MEDIUMTEXT NULL");
  } catch (error) {
    if (error.code !== "ER_DUP_FIELDNAME") {
      throw error;
    }
  }
  const [rows] = await pool.query("SELECT firma FROM profesionales WHERE id = ? LIMIT 1", [idprofesional]);
  const firma = rows[0]?.firma || "";
  return String(firma).startsWith("data:image/png;base64,") ? firma : "";
}

router.post(
  "/cabeceras/:id/cerrar",
  asyncHandler(async (req, res) => {
    await ensureCabeceraColumns();
    const [rows] = await pool.query("SELECT * FROM hc_cabeceras WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Historia clínica no encontrada");
    }
    const cabecera = mapCabecera(rows[0]);
    const firma = await firmaDelProfesional(cabecera.idprofesional);
    if (!firma) {
      throw httpError(409, "El profesional no tiene una firma en su perfil");
    }
    const profesional = { ...(cabecera.profesional || {}), firma };
    await pool.query("UPDATE hc_cabeceras SET profesional = ? WHERE id = ?", [JSON.stringify(profesional), req.params.id]);
    const [actualizada] = await pool.query("SELECT * FROM hc_cabeceras WHERE id = ?", [req.params.id]);
    res.json(mapCabecera(actualizada[0]));
  })
);

router.post(
  "/cabeceras",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["idpaciente", "idprofesional"]);
    await ensureCabeceraColumns();
    const id = newId();
    await pool.query(
      `INSERT INTO hc_cabeceras (id, idpaciente, idprofesional, idips, tipo_c, fecha, profesional, usuario)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.idpaciente,
        body.idprofesional,
        body.idips || "1",
        body.tipoC || body.tipo_c || "",
        body.fecha || "",
        jsonONull(body.profesional),
        jsonONull(body.usuario),
      ]
    );
    const [rows] = await pool.query("SELECT * FROM hc_cabeceras WHERE id = ?", [id]);
    res.status(201).json(mapCabecera(rows[0]));
  })
);

router.get(
  "/secciones/:coleccion",
  asyncHandler(async (req, res) => {
    assertColeccion(req.params.coleccion);
    const params = [req.params.coleccion];
    const where = ["coleccion = ?"];
    if (req.query.idpaciente) {
      where.push("idpaciente = ?");
      params.push(req.query.idpaciente);
    }
    if (req.query.idhc) {
      where.push("idhc = ?");
      params.push(req.query.idhc);
    }
    const [rows] = await pool.query(
      `SELECT * FROM hc_secciones WHERE ${where.join(" AND ")} ORDER BY updated_at DESC`,
      params
    );
    res.json(
      rows.map((row) => ({
        id: row.idhc,
        ...parseJson(row.payload, {}),
      }))
    );
  })
);

router.get(
  "/secciones/:coleccion/:idhc",
  asyncHandler(async (req, res) => {
    assertColeccion(req.params.coleccion);
    const [rows] = await pool.query(
      "SELECT * FROM hc_secciones WHERE coleccion = ? AND idhc = ? LIMIT 1",
      [req.params.coleccion, req.params.idhc]
    );
    if (!rows[0]) {
      throw httpError(404, "Sección no encontrada");
    }
    res.json({ id: rows[0].idhc, ...parseJson(rows[0].payload, {}) });
  })
);

router.put(
  "/secciones/:coleccion/:idhc",
  asyncHandler(async (req, res) => {
    assertColeccion(req.params.coleccion);
    const body = { ...(req.body || {}) };
    delete body.bd;
    const idhc = req.params.idhc;
    body.idhc = body.idhc || idhc;
    await pool.query(
      `INSERT INTO hc_secciones (coleccion, idhc, idpaciente, idprofesional, idips, fecha, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?) AS nuevo
       ON DUPLICATE KEY UPDATE
         idpaciente = nuevo.idpaciente,
         idprofesional = nuevo.idprofesional,
         idips = nuevo.idips,
         fecha = nuevo.fecha,
         payload = nuevo.payload`,
      [
        req.params.coleccion,
        idhc,
        body.idpaciente || "",
        body.idprofesional || "",
        body.idips || "1",
        body.fecha || "",
        JSON.stringify(body),
      ]
    );
    res.json({ id: idhc, ...body });
  })
);

module.exports = router;
