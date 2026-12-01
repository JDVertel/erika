const express = require("express");
const auth = require("./auth");
const usuarios = require("./usuarios");
const profesionales = require("./profesionales");
const pacientes = require("./pacientes");
const empresa = require("./empresa");
const pagina = require("./pagina");
const agendas = require("./agendas");
const citas = require("./citas");
const vitrina = require("./vitrina");
const facturas = require("./facturas");
const inventario = require("./inventario");
const counters = require("./counters");
const hc = require("./hc");
const catalogos = require("./catalogos");
const archivos = require("./archivos");
const apariencia = require("./apariencia");

const router = express.Router();

router.use("/auth", auth);
router.use("/usuarios", usuarios);
router.use("/profesionales", profesionales);
router.use("/pacientes", pacientes);
router.use("/empresa", empresa);
router.use("/pagina", pagina);
router.use("/agendas", agendas);
router.use("/citas", citas);
router.use("/vitrina", vitrina);
router.use("/facturas", facturas);
router.use("/inventario", inventario);
router.use("/counters", counters);
router.use("/hc", hc);
router.use("/catalogos", catalogos);
router.use("/archivos", archivos);
router.use("/apariencia", apariencia);

module.exports = router;
