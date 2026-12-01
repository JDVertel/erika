const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, dateOrNull, asNumber } = require("../lib/http");
const inventario = require("../domain/inventario");

const router = express.Router();
router.use(requireAuth);

let facturaColumnsReady;

function ensureFacturaColumns() {
  if (!facturaColumnsReady) {
    facturaColumnsReady = (async () => {
      const [columns] = await pool.query("SHOW COLUMNS FROM facturas_cabecera");
      const names = new Set(columns.map((column) => column.Field));
      if (!names.has("id_usuario")) {
        await pool.query("ALTER TABLE facturas_cabecera ADD COLUMN id_usuario VARCHAR(64) NULL");
      }
      if (!names.has("nombre_usuario")) {
        await pool.query("ALTER TABLE facturas_cabecera ADD COLUMN nombre_usuario VARCHAR(180) NOT NULL DEFAULT ''");
      }
      if (!names.has("vendido_en")) {
        await pool.query("ALTER TABLE facturas_cabecera ADD COLUMN vendido_en DATETIME NULL");
      }
      const [detalle] = await pool.query("SHOW COLUMNS FROM facturas_detalle");
      const detalleNombres = new Set(detalle.map((column) => column.Field));
      if (!detalleNombres.has("precio_compra")) {
        await pool.query("ALTER TABLE facturas_detalle ADD COLUMN precio_compra DECIMAL(12,2) NULL");
      }
      await inventario.ensureInventario();
    })();
  }
  return facturaColumnsReady;
}

router.use((req, res, next) => {
  ensureFacturaColumns().then(() => next()).catch(next);
});

function mapDetalle(row) {
  return {
    id: row.id,
    idpac: row.idpac,
    idfact: row.idfact,
    idips: row.idips,
    categoria: row.categoria,
    nombre: row.nombre,
    combo: row.combo,
    precio: Number(row.precio),
    precio_compra: row.precio_compra === null || row.precio_compra === undefined ? null : Number(row.precio_compra),
    cant: Number(row.cant),
    subt: Number(row.subt),
    fecha: row.fecha,
  };
}

function mapCabecera(row, detalle) {
  return {
    id: row.id,
    idpac: row.idpac,
    idfact: row.idfact,
    idips: row.idips,
    fecha: row.fecha,
    id_usuario: row.id_usuario || "",
    nombre_usuario: row.nombre_usuario || "",
    vendido_en: row.vendido_en,
    detalle,
  };
}

async function attachDetalles(cabeceras) {
  if (cabeceras.length === 0) {
    return [];
  }
  const ids = cabeceras.map((row) => row.id);
  const [detalles] = await pool.query(
    `SELECT * FROM facturas_detalle WHERE cabecera_id IN (${ids.map(() => "?").join(", ")}) ORDER BY created_at`,
    ids
  );
  const byCabecera = new Map();
  for (const detalle of detalles) {
    const list = byCabecera.get(detalle.cabecera_id) || [];
    list.push(mapDetalle(detalle));
    byCabecera.set(detalle.cabecera_id, list);
  }
  return cabeceras.map((row) => mapCabecera(row, byCabecera.get(row.id) || []));
}

function facturaFilters(query) {
  const params = [];
  const where = [];
  if (query.fecha) {
    where.push("fecha = ?");
    params.push(dateOrNull(query.fecha));
  }
  if (query.fechaInicio || query.fecha_desde) {
    where.push("fecha >= ?");
    params.push(dateOrNull(query.fechaInicio || query.fecha_desde));
  }
  if (query.fechaFin || query.fecha_hasta) {
    where.push("fecha <= ?");
    params.push(dateOrNull(query.fechaFin || query.fecha_hasta));
  }
  if (query.idips || query.id_ips) {
    where.push("idips = ?");
    params.push(query.idips || query.id_ips);
  }
  if (query.idfact) {
    where.push("idfact = ?");
    params.push(query.idfact);
  }
  if (query.idpac) {
    where.push("idpac = ?");
    params.push(query.idpac);
  }
  return { where, params };
}

async function compraAlFacturar(executor, item) {
  if (Object.prototype.hasOwnProperty.call(item, "precio_compra")) {
    if (item.precio_compra === null || item.precio_compra === "") return null;
    return asNumber(item.precio_compra, null);
  }
  if (String(item.categoria || "").toLowerCase() !== "producto") return null;
  const idProducto = String(item.id_producto || "").trim();
  const idIps = item.idips || "1";
  const [rows] = idProducto
    ? await executor.query("SELECT precio_compra FROM vitrina WHERE id = ? LIMIT 1", [idProducto])
    : await executor.query(
        "SELECT precio_compra FROM vitrina WHERE tipo = 'producto' AND nombre = ? AND id_ips = ? LIMIT 1",
        [item.nombre || "", idIps]
      );
  const valor = rows[0]?.precio_compra;
  return valor === null || valor === undefined ? null : Number(valor);
}

async function insertDetalle(executor, cabecera, item) {
  const id = newId();
  const compra = await compraAlFacturar(executor, item);
  await executor.query(
    `INSERT INTO facturas_detalle
      (id, cabecera_id, idpac, idfact, idips, categoria, nombre, combo, precio, precio_compra, cant, subt, fecha)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      cabecera.id,
      item.idpac || cabecera.idpac,
      item.idfact || cabecera.idfact,
      item.idips || cabecera.idips,
      item.categoria || "",
      item.nombre || "",
      item.combo || "",
      asNumber(item.precio, 0),
      compra,
      asNumber(item.cant, 1),
      asNumber(item.subt, 0),
      dateOrNull(item.fecha || cabecera.fecha),
    ]
  );
  return id;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { where, params } = facturaFilters(req.query);
    const sql = `SELECT * FROM facturas_cabecera ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY fecha DESC, created_at DESC`;
    const [rows] = await pool.query(sql, params);
    res.json(await attachDetalles(rows));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM facturas_cabecera WHERE id = ? OR idfact = ? ORDER BY created_at DESC", [
      req.params.id,
      req.params.id,
    ]);
    if (!rows[0]) {
      throw httpError(404, "Factura no encontrada");
    }
    const facturas = await attachDetalles(rows);
    res.json(facturas.length === 1 ? facturas[0] : facturas);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["idpac", "idfact", "fecha"]);
    const cabecera = {
      id: newId(),
      idpac: body.idpac,
      idfact: String(body.idfact),
      idips: body.idips || body.id_ips || "1",
      fecha: dateOrNull(body.fecha),
    };
    const detalles = Array.isArray(body.detalle) ? body.detalle : [];
    const vendedor = await inventario.vendedorDe(req.user);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `INSERT INTO facturas_cabecera
          (id, idpac, idfact, idips, fecha, id_usuario, nombre_usuario, vendido_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [cabecera.id, cabecera.idpac, cabecera.idfact, cabecera.idips, cabecera.fecha, vendedor.id, vendedor.nombre]
      );
      for (const item of detalles) {
        await inventario.registrarSalidaVenta(connection, item, cabecera, vendedor);
        await insertDetalle(connection, cabecera, item);
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    const [rows] = await pool.query("SELECT * FROM facturas_cabecera WHERE id = ?", [cabecera.id]);
    const [factura] = await attachDetalles(rows);
    res.status(201).json({ ...factura, name: factura.id });
  })
);

router.post(
  "/cabecera",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["idpac", "idfact", "fecha"]);
    const id = newId();
    const vendedor = await inventario.vendedorDe(req.user);
    await pool.query(
      `INSERT INTO facturas_cabecera
        (id, idpac, idfact, idips, fecha, id_usuario, nombre_usuario, vendido_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [id, body.idpac, String(body.idfact), body.idips || body.id_ips || "1", dateOrNull(body.fecha), vendedor.id, vendedor.nombre]
    );
    res.status(201).json({ id, name: id, idpac: body.idpac, idfact: String(body.idfact) });
  })
);

router.post(
  "/detalle",
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body) ? req.body : [req.body];
    const vendedor = await inventario.vendedorDe(req.user);
    const created = [];
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const item of items) {
        if (!item || !item.idpac || !item.idfact) {
          continue;
        }
        const [cabeceras] = await connection.query(
          "SELECT * FROM facturas_cabecera WHERE idfact = ? ORDER BY created_at DESC LIMIT 1",
          [String(item.idfact)]
        );
        const cabecera = cabeceras[0] || {
          id: null,
          idpac: item.idpac,
          idfact: String(item.idfact),
          idips: item.idips || "1",
          fecha: dateOrNull(item.fecha),
        };
        await inventario.registrarSalidaVenta(connection, item, cabecera, vendedor);
        const id = await insertDetalle(connection, cabecera, item);
        await inventario.marcarVendedor(connection, cabecera.id, vendedor);
        created.push({ id, name: id });
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.status(201).json(created);
  })
);

module.exports = router;
