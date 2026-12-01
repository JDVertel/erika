const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler } = require("../lib/http");
const inventario = require("../domain/inventario");

const router = express.Router();
router.use(requireAuth);

router.get(
  "/productos",
  asyncHandler(async (req, res) => {
    res.json(await inventario.listarProductos());
  })
);

router.get(
  "/informe",
  asyncHandler(async (req, res) => {
    res.json(await inventario.informe(req.query));
  })
);

router.post(
  "/entradas",
  asyncHandler(async (req, res) => {
    const cuerpo = req.body || {};
    const entrada = Array.isArray(cuerpo.lineas)
      ? await inventario.registrarIngreso(req.user, cuerpo)
      : await inventario.registrarEntrada(req.user, cuerpo);
    res.status(201).json(entrada);
  })
);

module.exports = router;
