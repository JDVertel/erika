const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAdmin } = require("../middleware/auth");
const { asyncHandler, httpError, newId, requireFields, parseJson } = require("../lib/http");
const { mapUsuario, buildDoc, sanitizeFoto, temporaryPassword, ensureUsuarioColumns } = require("../domain/usuarios");
const { upsertProfesional, removeProfesional } = require("../domain/profesionales");
const hcTipos = require("./hcTipos");

const router = express.Router();
const ROLES = new Set(["admin", "profesional", "usuario"]);

function normalizeModulos(value, rol) {
  const modulos = Array.isArray(value) ? value.map(String) : [];
  if (rol === "profesional" && !modulos.includes("profesional")) {
    modulos.push("profesional");
  }
  if (rol === "admin") {
    return [...new Set([...modulos, "users_admin"])];
  }
  return [...new Set(modulos)];
}

function listaTipos(valor) {
  const tipos = parseJson(valor, []);
  return Array.isArray(tipos) ? tipos.map(String) : [];
}

async function tiposPorProfesional(ids) {
  await hcTipos.ensureHcTipos();
  const unicos = [...new Set(ids.map(String).filter(Boolean))];
  if (!unicos.length) {
    return new Map();
  }
  const [rows] = await pool.query(
    `SELECT id, tipos_hc FROM profesionales WHERE id IN (${unicos.map(() => "?").join(", ")})`,
    unicos
  );
  return new Map(rows.map((row) => [String(row.id), listaTipos(row.tipos_hc)]));
}

function conTipos(user, mapa) {
  return {
    ...user,
    tiposHc: user.rol === "profesional" ? mapa.get(String(user.id)) || [] : [],
  };
}

async function guardarTiposHc(executor, id, tipos) {
  await hcTipos.ensureHcTipos();
  const [existentes] = await executor.query("SELECT id FROM hc_tipos");
  const validos = new Set(existentes.map((tipo) => String(tipo.id)));
  const elegidos = [...new Set((Array.isArray(tipos) ? tipos : []).map(String))].filter((tipo) => validos.has(tipo));
  await executor.query("UPDATE profesionales SET tipos_hc = ? WHERE id = ?", [JSON.stringify(elegidos), id]);
}

router.use(requireAdmin);
router.use((req, res, next) => {
  ensureUsuarioColumns().then(() => next()).catch(next);
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.rol) {
      where.push("rol = ?");
      params.push(req.query.rol);
    }
    if (req.query.id_ips) {
      where.push("id_ips = ?");
      params.push(req.query.id_ips);
    }
    if (req.query.estado) {
      where.push("estado = ?");
      params.push(req.query.estado);
    }
    const sql = `SELECT * FROM usuarios ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY nombre, apellido`;
    const [rows] = await pool.query(sql, params);
    const users = rows.map(mapUsuario);
    const mapa = await tiposPorProfesional(users.filter((user) => user.rol === "profesional").map((user) => user.id));
    res.json(users.map((user) => conTipos(user, mapa)));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Usuario no encontrado");
    }
    const user = mapUsuario(rows[0]);
    const mapa = await tiposPorProfesional(user.rol === "profesional" ? [user.id] : []);
    res.json(conTipos(user, mapa));
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    requireFields(body, ["email"]);
    const email = String(body.email).trim().toLowerCase();
    const password = temporaryPassword();
    const rol = ROLES.has(body.rol) ? body.rol : "usuario";
    const id = newId();
    const record = {
      id,
      email,
      nombre: body.nombre || "",
      apellido: body.apellido || "",
      telefono: body.telefono || "",
      rol,
      id_ips: body.id_ips || "1",
      estado: body.estado || "activo",
      tipo_documento: body.tipo_documento || null,
      num_documento: body.num_documento || null,
      tipo_consulta: body.tipo_consulta || null,
      tarjeta_profesional: body.tarjeta_profesional || null,
      doc: buildDoc(body),
      foto: sanitizeFoto(body.foto),
      modulosPermitidos: normalizeModulos(body.modulosPermitidos, rol),
    };

    const passwordHash = await bcrypt.hash(password, 10);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `INSERT INTO usuarios
          (id, email, password_hash, nombre, apellido, telefono, rol, id_ips, estado,
           tipo_documento, num_documento, tipo_consulta, tarjeta_profesional, doc, foto,
           debe_cambiar_clave, modulos_permitidos)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          record.id,
          record.email,
          passwordHash,
          record.nombre,
          record.apellido,
          record.telefono,
          record.rol,
          record.id_ips,
          record.estado,
          record.tipo_documento,
          record.num_documento,
          record.tipo_consulta,
          record.tarjeta_profesional,
          record.doc,
          record.foto,
          JSON.stringify(record.modulosPermitidos),
        ]
      );
      if (rol === "profesional") {
        await upsertProfesional(connection, record);
        if (Array.isArray(body.tiposHc)) {
          await guardarTiposHc(connection, id, body.tiposHc);
        }
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ?", [id]);
    const user = mapUsuario(rows[0]);
    const mapa = await tiposPorProfesional(user.rol === "profesional" ? [user.id] : []);
    res.status(201).json({ ...conTipos(user, mapa), name: user.id, temporaryPassword: password });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const [currentRows] = await pool.query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [req.params.id]);
    const current = currentRows[0];
    if (!current) {
      throw httpError(404, "Usuario no encontrado");
    }

    const body = req.body || {};
    const rol = body.rol !== undefined ? body.rol : current.rol;
    if (!ROLES.has(rol)) {
      throw httpError(400, "Rol no válido");
    }
    const estado = body.estado !== undefined ? body.estado : current.estado;
    if (!["activo", "inactivo"].includes(estado)) {
      throw httpError(400, "Estado no válido");
    }
    if (estado === "inactivo" && req.user.uid === current.id) {
      throw httpError(400, "No puedes inactivar tu propio usuario");
    }
    if (estado === "inactivo" && current.rol === "admin") {
      const [admins] = await pool.query(
        "SELECT id FROM usuarios WHERE rol = 'admin' AND estado = 'activo' AND id <> ?",
        [current.id]
      );
      if (!admins.length) {
        throw httpError(400, "No se puede inactivar el único administrador activo");
      }
    }

    const next = {
      id: current.id,
      email: body.email ? String(body.email).trim().toLowerCase() : current.email,
      nombre: body.nombre !== undefined ? body.nombre : current.nombre,
      apellido: body.apellido !== undefined ? body.apellido : current.apellido,
      telefono: body.telefono !== undefined ? body.telefono : current.telefono,
      rol,
      id_ips: body.id_ips !== undefined ? body.id_ips : current.id_ips,
      estado,
      foto: body.foto !== undefined ? sanitizeFoto(body.foto) : current.foto || "",
      tipo_documento: body.tipo_documento !== undefined ? body.tipo_documento : current.tipo_documento,
      num_documento: body.num_documento !== undefined ? body.num_documento : current.num_documento,
      tipo_consulta: body.tipo_consulta !== undefined ? body.tipo_consulta : current.tipo_consulta,
      tarjeta_profesional:
        body.tarjeta_profesional !== undefined ? body.tarjeta_profesional : current.tarjeta_profesional,
      doc: buildDoc({
        doc: body.doc,
        tipo_documento: body.tipo_documento !== undefined ? body.tipo_documento : current.tipo_documento,
        num_documento: body.num_documento !== undefined ? body.num_documento : current.num_documento,
      }),
      modulosPermitidos: normalizeModulos(
        body.modulosPermitidos !== undefined ? body.modulosPermitidos : mapUsuario(current).modulosPermitidos,
        rol
      ),
    };

    const passwordHash = current.password_hash;
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `UPDATE usuarios SET
          email = ?, password_hash = ?, nombre = ?, apellido = ?, telefono = ?, rol = ?, id_ips = ?,
          estado = ?, tipo_documento = ?, num_documento = ?, tipo_consulta = ?, tarjeta_profesional = ?,
          doc = ?, foto = ?, modulos_permitidos = ?
         WHERE id = ?`,
        [
          next.email,
          passwordHash,
          next.nombre,
          next.apellido,
          next.telefono,
          next.rol,
          next.id_ips,
          next.estado,
          next.tipo_documento,
          next.num_documento,
          next.tipo_consulta,
          next.tarjeta_profesional,
          next.doc,
          next.foto,
          JSON.stringify(next.modulosPermitidos),
          current.id,
        ]
      );
      if (next.rol === "profesional") {
        await upsertProfesional(connection, next);
        if (Array.isArray(body.tiposHc)) {
          await guardarTiposHc(connection, current.id, body.tiposHc);
        }
      } else {
        await removeProfesional(connection, current.id);
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ?", [current.id]);
    const user = mapUsuario(rows[0]);
    const mapa = await tiposPorProfesional(user.rol === "profesional" ? [user.id] : []);
    res.json(conTipos(user, mapa));
  })
);

router.post(
  "/:id/restablecer",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT id, email FROM usuarios WHERE id = ? LIMIT 1", [req.params.id]);
    if (!rows[0]) {
      throw httpError(404, "Usuario no encontrado");
    }
    const password = temporaryPassword();
    const passwordHash = await bcrypt.hash(password, 10);
    await pool.query(
      "UPDATE usuarios SET password_hash = ?, debe_cambiar_clave = 1 WHERE id = ?",
      [passwordHash, rows[0].id]
    );
    const [updated] = await pool.query("SELECT * FROM usuarios WHERE id = ?", [rows[0].id]);
    res.json({ ...mapUsuario(updated[0]), temporaryPassword: password });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    if (req.user.uid === req.params.id) {
      throw httpError(400, "No puedes eliminar tu propio usuario");
    }
    const [admins] = await pool.query("SELECT id FROM usuarios WHERE rol = 'admin' AND estado = 'activo'");
    const isLastAdmin = admins.length === 1 && admins[0].id === req.params.id;
    if (isLastAdmin) {
      throw httpError(400, "No se puede eliminar el único administrador activo");
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await removeProfesional(connection, req.params.id);
      const [result] = await connection.query("DELETE FROM usuarios WHERE id = ?", [req.params.id]);
      await connection.commit();
      if (result.affectedRows === 0) {
        throw httpError(404, "Usuario no encontrado");
      }
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.status(204).send();
  })
);

module.exports = router;
