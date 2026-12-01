const pool = require("../db/pool");
const { httpError, newId } = require("../lib/http");

let ready;

function ensureInventario() {
  if (!ready) {
    ready = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS inventario_movimientos (
      id VARCHAR(64) NOT NULL,
      id_producto VARCHAR(64) NOT NULL,
      id_ips VARCHAR(64) NOT NULL DEFAULT '1',
      tipo ENUM('entrada','salida') NOT NULL,
      cantidad INT NOT NULL,
      stock_resultante INT NOT NULL,
      origen VARCHAR(40) NOT NULL DEFAULT 'manual',
      numero_ingreso VARCHAR(40) NOT NULL DEFAULT '',
      idfact VARCHAR(64) NULL,
      id_usuario VARCHAR(64) NOT NULL,
      nombre_usuario VARCHAR(180) NOT NULL DEFAULT '',
      nota VARCHAR(240) NOT NULL DEFAULT '',
      ocurrido_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_inv_producto (id_producto),
      KEY idx_inv_fecha (ocurrido_en),
      KEY idx_inv_tipo (tipo)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      const [columnas] = await pool.query("SHOW COLUMNS FROM inventario_movimientos LIKE 'numero_ingreso'");
      if (!columnas.length) {
        await pool.query("ALTER TABLE inventario_movimientos ADD COLUMN numero_ingreso VARCHAR(40) NOT NULL DEFAULT '' AFTER origen");
      }
      const [contador] = await pool.query("SHOW COLUMNS FROM counters LIKE 'id_ingreso'");
      if (!contador.length) {
        await pool.query("ALTER TABLE counters ADD COLUMN id_ingreso INT NOT NULL DEFAULT 0");
      }
    })();
  }
  return ready;
}

function cantidadEntera(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 100000) {
    throw httpError(400, "La cantidad debe ser un entero entre 1 y 100000.");
  }
  return number;
}

async function vendedorDe(user) {
  const id = user?.uid || "";
  if (!id) {
    throw httpError(401, "Sesión no válida");
  }
  const [rows] = await pool.query("SELECT nombre, apellido, email FROM usuarios WHERE id = ? LIMIT 1", [id]);
  const persona = rows[0];
  const nombre = persona ? `${persona.nombre || ""} ${persona.apellido || ""}`.trim() : "";
  return { id, nombre: nombre || persona?.email || user.email || "Usuario" };
}

async function listarProductos() {
  await ensureInventario();
  const [rows] = await pool.query(
    "SELECT id, id_ips, nombre, precio, cant FROM vitrina WHERE tipo = 'producto' ORDER BY nombre"
  );
  return rows.map((row) => ({
    id: row.id,
    id_ips: row.id_ips,
    nombre: row.nombre,
    precio: row.precio === null || row.precio === undefined ? null : Number(row.precio),
    cant: Number(row.cant || 0),
  }));
}

async function registrarEntrada(usuario, body) {
  await ensureInventario();
  const idProducto = String(body?.id_producto || "").trim();
  if (!idProducto) {
    throw httpError(400, "Faltan campos: id_producto");
  }
  const cantidad = cantidadEntera(body.cantidad);
  const nota = String(body.nota || "").trim().slice(0, 240);
  const vendedor = await vendedorDe(usuario);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      "SELECT id, id_ips, nombre, cant, tipo FROM vitrina WHERE id = ? LIMIT 1 FOR UPDATE",
      [idProducto]
    );
    const producto = rows[0];
    if (!producto || producto.tipo !== "producto") {
      throw httpError(404, "Ese producto no está en la pestaña Productos.");
    }
    const restante = Number(producto.cant || 0) + cantidad;
    await connection.query("UPDATE vitrina SET cant = ? WHERE id = ?", [restante, producto.id]);
    const id = newId();
    await connection.query(
      `INSERT INTO inventario_movimientos
        (id, id_producto, id_ips, tipo, cantidad, stock_resultante, origen, numero_ingreso, idfact, id_usuario, nombre_usuario, nota, ocurrido_en)
       VALUES (?, ?, ?, 'entrada', ?, ?, 'entrada', ?, NULL, ?, ?, ?, NOW())`,
      [id, producto.id, producto.id_ips, cantidad, restante, String(body.numero_ingreso || "").trim().slice(0, 40), vendedor.id, vendedor.nombre, nota]
    );
    await connection.commit();
    return {
      id,
      id_producto: producto.id,
      nombre: producto.nombre,
      cantidad,
      stock: restante,
      nombre_usuario: vendedor.nombre,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function registrarSalidaVenta(connection, item, cabecera, vendedor) {
  if (String(item?.categoria || "").toLowerCase() !== "producto") {
    return;
  }
  const cantidad = cantidadEntera(item.cant);
  const idProducto = String(item.id_producto || "").trim();
  let rows;
  if (idProducto) {
    [rows] = await connection.query(
      "SELECT id, id_ips, nombre, cant, tipo FROM vitrina WHERE id = ? LIMIT 1 FOR UPDATE",
      [idProducto]
    );
  } else {
    [rows] = await connection.query(
      "SELECT id, id_ips, nombre, cant, tipo FROM vitrina WHERE tipo = 'producto' AND nombre = ? AND id_ips = ? LIMIT 1 FOR UPDATE",
      [item.nombre || "", item.idips || cabecera.idips || "1"]
    );
  }
  const producto = rows[0];
  if (!producto || producto.tipo !== "producto") {
    throw httpError(404, "Ese artículo no está entre los productos creados.");
  }
  const stock = Number(producto.cant || 0);
  if (stock < cantidad) {
    throw httpError(409, `No hay existencias suficientes de ${producto.nombre}. Disponible: ${stock}.`);
  }
  const restante = stock - cantidad;
  await connection.query("UPDATE vitrina SET cant = ? WHERE id = ?", [restante, producto.id]);
  await connection.query(
    `INSERT INTO inventario_movimientos
      (id, id_producto, id_ips, tipo, cantidad, stock_resultante, origen, idfact, id_usuario, nombre_usuario, nota, ocurrido_en)
     VALUES (?, ?, ?, 'salida', ?, ?, 'venta', ?, ?, ?, '', NOW())`,
    [
      newId(),
      producto.id,
      producto.id_ips,
      cantidad,
      restante,
      String(item.idfact || cabecera.idfact || ""),
      vendedor.id,
      vendedor.nombre,
    ]
  );
}

async function marcarVendedor(executor, cabeceraId, vendedor) {
  if (!cabeceraId || !vendedor) {
    return;
  }
  await executor.query(
    `UPDATE facturas_cabecera
     SET id_usuario = ?, nombre_usuario = ?, vendido_en = IFNULL(vendido_en, NOW())
     WHERE id = ?`,
    [vendedor.id, vendedor.nombre, cabeceraId]
  );
}

function mapMovimiento(row) {
  return {
    id: row.id,
    id_producto: row.id_producto,
    producto: row.producto || "",
    tipo: row.tipo,
    cantidad: Number(row.cantidad),
    stock: Number(row.stock_resultante),
    origen: row.origen,
    numero_ingreso: row.numero_ingreso || "",
    idfact: row.idfact || "",
    id_usuario: row.id_usuario,
    nombre_usuario: row.nombre_usuario,
    nota: row.nota || "",
    ocurrido_en: row.ocurrido_en,
  };
}

async function informe(query = {}) {
  await ensureInventario();
  const where = [];
  const params = [];
  const desde = String(query.desde || "").slice(0, 10);
  const hasta = String(query.hasta || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(desde)) {
    where.push("m.ocurrido_en >= ?");
    params.push(`${desde} 00:00:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    where.push("m.ocurrido_en < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(hasta);
  }
  if (query.tipo === "entrada" || query.tipo === "salida") {
    where.push("m.tipo = ?");
    params.push(query.tipo);
  }
  const producto = String(query.id_producto || "").trim().slice(0, 64);
  if (producto) {
    where.push("m.id_producto = ?");
    params.push(producto);
  }
  const [rows] = await pool.query(
    `SELECT m.*, v.nombre AS producto
     FROM inventario_movimientos m
     LEFT JOIN vitrina v ON v.id = m.id_producto
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY m.ocurrido_en DESC, m.created_at DESC`,
    params
  );
  const movimientos = rows.map(mapMovimiento);
  const totales = movimientos.reduce(
    (acc, item) => {
      if (item.tipo === "entrada") {
        acc.entradas += item.cantidad;
      }
      if (item.tipo === "salida") {
        acc.salidas += item.cantidad;
      }
      return acc;
    },
    { entradas: 0, salidas: 0 }
  );
  return { movimientos, totales };
}

async function siguienteNumeroIngreso(connection) {
  const [rows] = await connection.query(
    "SELECT id, id_ingreso FROM counters WHERE id_ips = '1' LIMIT 1 FOR UPDATE"
  );
  let fila = rows[0];
  if (!fila) {
    const id = newId();
    await connection.query(
      "INSERT INTO counters (id, id_ips, id_fact, id_ingreso) VALUES (?, '1', 1, 0)",
      [id]
    );
    const [creada] = await connection.query(
      "SELECT id, id_ingreso FROM counters WHERE id = ? LIMIT 1 FOR UPDATE",
      [id]
    );
    fila = creada[0];
  }
  const siguiente = Number(fila.id_ingreso || 0) + 1;
  await connection.query("UPDATE counters SET id_ingreso = ? WHERE id = ?", [siguiente, fila.id]);
  return String(siguiente);
}

async function registrarIngreso(usuario, body) {
  await ensureInventario();
  const observaciones = String(body?.observaciones || "").trim().slice(0, 240);
  const lineas = Array.isArray(body?.lineas) ? body.lineas : [];
  if (!lineas.length || lineas.length > 100) {
    throw httpError(400, "El ingreso debe tener entre 1 y 100 productos.");
  }
  const vendedor = await vendedorDe(usuario);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const numero = await siguienteNumeroIngreso(connection);
    const [marca] = await connection.query("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s') AS fecha");
    const ocurridoEn = marca[0].fecha;
    const guardadas = [];
    for (const linea of lineas) {
      const idProducto = String(linea?.id_producto || "").trim();
      if (!idProducto) {
        throw httpError(400, "Falta un producto del ingreso.");
      }
      const cantidad = cantidadEntera(linea.cantidad);
      const [rows] = await connection.query(
        "SELECT id, id_ips, nombre, cant, tipo FROM vitrina WHERE id = ? LIMIT 1 FOR UPDATE",
        [idProducto]
      );
      const producto = rows[0];
      if (!producto || producto.tipo !== "producto") {
        throw httpError(404, "Uno de los productos no está en la pestaña Productos.");
      }
      const restante = Number(producto.cant || 0) + cantidad;
      await connection.query("UPDATE vitrina SET cant = ? WHERE id = ?", [restante, producto.id]);
      const id = newId();
      await connection.query(
        `INSERT INTO inventario_movimientos
          (id, id_producto, id_ips, tipo, cantidad, stock_resultante, origen, numero_ingreso, idfact, id_usuario, nombre_usuario, nota, ocurrido_en)
         VALUES (?, ?, ?, 'entrada', ?, ?, 'entrada', ?, NULL, ?, ?, ?, ?)`,
        [id, producto.id, producto.id_ips, cantidad, restante, numero, vendedor.id, vendedor.nombre, observaciones, ocurridoEn]
      );
      guardadas.push({ id, nombre: producto.nombre, cantidad, stock: restante });
    }
    await connection.commit();
    return {
      numero,
      observaciones,
      nombre_usuario: vendedor.nombre,
      ocurrido_en: ocurridoEn,
      lineas: guardadas,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  ensureInventario,
  vendedorDe,
  listarProductos,
  registrarEntrada,
  registrarIngreso,
  registrarSalidaVenta,
  marcarVendedor,
  informe,
};
