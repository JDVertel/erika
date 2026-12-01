const express = require("express");
const pool = require("../db/pool");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { asyncHandler, httpError, parseJson } = require("../lib/http");

const router = express.Router();

const TIPOS = {
  cie10: "cie10",
  cups: "cups",
  fcups: "cups",
  cums: "cums",
};

function resolveTipo(tipo) {
  const key = String(tipo || "").toLowerCase();
  if (!TIPOS[key]) {
    throw httpError(400, "Catálogo no válido. Usa cie10, cups o cums");
  }
  return TIPOS[key];
}

router.get(
  "/:tipo/pagina",
  requireAuth,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const q = String(req.query.q || "").trim().slice(0, 80);
    const limite = Math.min(40, Math.max(1, Number(req.query.limite) || 8));
    const pagina = Math.max(1, Number(req.query.pagina) || 1);
    const offset = (pagina - 1) * limite;
    const like = `%${q.replace(/[%_\\]/g, "")}%`;
    const filtro = q ? "AND (codigo LIKE ? OR nombre LIKE ?)" : "";
    const params = q ? [tipo, like, like] : [tipo];
    const [conteo] = await pool.query(`SELECT COUNT(*) AS total FROM catalogos WHERE tipo = ? ${filtro}`, params);
    const total = Number(conteo[0].total || 0);
    const [rows] = await pool.query(
      `SELECT codigo, nombre AS descripcion FROM catalogos WHERE tipo = ? ${filtro} ORDER BY codigo LIMIT ? OFFSET ?`,
      [...params, limite, offset]
    );
    res.json({ tipo, q, pagina, limite, total, items: rows });
  })
);

router.put(
  "/:tipo/codigo",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const anterior = String(req.body?.anterior || "").trim().slice(0, 40);
    const codigo = String(req.body?.codigo || "").trim().slice(0, 40);
    const descripcion = String(req.body?.descripcion || "").trim().slice(0, 500);
    if (!anterior || !codigo || !descripcion) {
      throw httpError(400, "Escribe el código y la descripción");
    }
    if (codigo !== anterior) {
      const [existe] = await pool.query("SELECT id FROM catalogos WHERE tipo = ? AND codigo = ? LIMIT 1", [tipo, codigo]);
      if (existe.length) {
        throw httpError(409, "Ese código ya existe en el catálogo");
      }
    }
    const [result] = await pool.query(
      "UPDATE catalogos SET codigo = ?, nombre = ?, payload = ? WHERE tipo = ? AND codigo = ?",
      [codigo, descripcion, JSON.stringify({ codigo, descripcion }), tipo, anterior]
    );
    if (!result.affectedRows) {
      throw httpError(404, "Ese código no está en el catálogo");
    }
    res.json({ tipo, codigo, descripcion });
  })
);

router.delete(
  "/:tipo/codigo",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const codigo = String(req.body?.codigo || req.query.codigo || "").trim().slice(0, 40);
    if (!codigo) {
      throw httpError(400, "Indica el código");
    }
    const [result] = await pool.query("DELETE FROM catalogos WHERE tipo = ? AND codigo = ?", [tipo, codigo]);
    if (!result.affectedRows) {
      throw httpError(404, "Ese código no está en el catálogo");
    }
    const [conteo] = await pool.query("SELECT COUNT(*) AS total FROM catalogos WHERE tipo = ?", [tipo]);
    res.json({ tipo, codigo, total: Number(conteo[0].total || 0) });
  })
);

router.get(
  "/:tipo",
  requireAuth,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const [rows] = await pool.query("SELECT payload FROM catalogos WHERE tipo = ? ORDER BY codigo, id", [tipo]);
    res.json(rows.map((row) => parseJson(row.payload, {})));
  })
);

function filasCatalogo(items) {
  const vistos = new Set();
  const filas = [];
  for (const item of items) {
    const codigo = String(item?.codigo || item?.code || "").trim().slice(0, 40);
    const descripcion = String(item?.descripcion || item?.nombre || item?.name || "").trim().slice(0, 500);
    if (!codigo || !descripcion || vistos.has(codigo)) continue;
    vistos.add(codigo);
    filas.push({ codigo, descripcion });
  }
  return filas;
}

router.get(
  "/:tipo/resumen",
  requireAuth,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const [rows] = await pool.query("SELECT COUNT(*) AS total FROM catalogos WHERE tipo = ?", [tipo]);
    res.json({ tipo, total: Number(rows[0].total || 0) });
  })
);

router.post(
  "/:tipo",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const tipo = resolveTipo(req.params.tipo);
    const body = req.body || {};
    const items = Array.isArray(body) ? body : body.items;
    if (!Array.isArray(items)) {
      throw httpError(400, "Envía un arreglo de ítems o { items: [] }");
    }
    if (items.length > 50000) {
      throw httpError(400, "El plano supera 50000 filas");
    }
    const filas = filasCatalogo(items);
    if (!filas.length) {
      throw httpError(400, "El plano no tiene filas con código y descripción");
    }
    const reemplazar = body.reemplazar === true || req.query.reemplazar === "1";
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      if (reemplazar) {
        await connection.query("DELETE FROM catalogos WHERE tipo = ?", [tipo]);
      } else {
        for (let i = 0; i < filas.length; i += 400) {
          const slice = filas.slice(i, i + 400);
          await connection.query(
            `DELETE FROM catalogos WHERE tipo = ? AND codigo IN (${slice.map(() => "?").join(",")})`,
            [tipo, ...slice.map((fila) => fila.codigo)]
          );
        }
      }
      for (let i = 0; i < filas.length; i += 400) {
        const slice = filas.slice(i, i + 400);
        const marcas = slice.map(() => "(?, ?, ?, ?)").join(",");
        const params = slice.flatMap((fila) => [
          tipo,
          fila.codigo,
          fila.descripcion,
          JSON.stringify({ codigo: fila.codigo, descripcion: fila.descripcion }),
        ]);
        await connection.query(
          `INSERT INTO catalogos (tipo, codigo, nombre, payload) VALUES ${marcas}`,
          params
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    const [conteo] = await pool.query("SELECT COUNT(*) AS total FROM catalogos WHERE tipo = ?", [tipo]);
    res.status(201).json({ tipo, insertados: filas.length, reemplazar, total: Number(conteo[0].total || 0) });
  })
);

module.exports = router;
