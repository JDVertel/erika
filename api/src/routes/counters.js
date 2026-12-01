const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId } = require("../lib/http");

const router = express.Router();
router.use(requireAuth);

function mapCounter(row) {
  return {
    id: row.id,
    idIps: row.id_ips,
    idFact: Number(row.id_fact),
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const idIps = req.query.idIps || req.query.id_ips;
    const params = [];
    let sql = "SELECT * FROM counters";
    if (idIps !== undefined && idIps !== "") {
      sql += " WHERE id_ips = ?";
      params.push(String(idIps));
    }
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(mapCounter));
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const idFact = req.body?.idFact ?? req.body?.id_fact;
    if (idFact === undefined || idFact === null || idFact === "") {
      throw httpError(400, "Falta idFact");
    }
    const [result] = await pool.query("UPDATE counters SET id_fact = ? WHERE id = ?", [Number(idFact), req.params.id]);
    if (result.affectedRows === 0) {
      throw httpError(404, "Contador no encontrado");
    }
    const [rows] = await pool.query("SELECT * FROM counters WHERE id = ?", [req.params.id]);
    res.json(mapCounter(rows[0]));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const idIps = String(req.body?.idIps || req.body?.id_ips || "1");
    const idFact = Number(req.body?.idFact ?? req.body?.id_fact ?? 1);
    const [existing] = await pool.query("SELECT * FROM counters WHERE id_ips = ? LIMIT 1", [idIps]);
    if (existing[0]) {
      return res.json(mapCounter(existing[0]));
    }
    const id = newId();
    await pool.query("INSERT INTO counters (id, id_ips, id_fact) VALUES (?, ?, ?)", [id, idIps, idFact]);
    const [rows] = await pool.query("SELECT * FROM counters WHERE id = ?", [id]);
    res.status(201).json({ ...mapCounter(rows[0]), name: id });
  })
);

module.exports = router;
