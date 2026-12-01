const jwt = require("jsonwebtoken");
const config = require("../config");
const pool = require("../db/pool");
const { httpError } = require("../lib/http");

async function loadUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    throw httpError(401, "Token requerido");
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (error) {
    throw httpError(401, "Token inválido o vencido");
  }

  const [rows] = await pool.query(
    "SELECT id, email, rol, id_ips, estado FROM usuarios WHERE id = ? LIMIT 1",
    [payload.uid]
  );
  const user = rows[0];
  if (!user || user.estado !== "activo") {
    throw httpError(401, "Sesión no válida");
  }

  return {
    uid: user.id,
    email: user.email,
    rol: user.rol,
    id_ips: user.id_ips,
  };
}

async function requireAuth(req, res, next) {
  try {
    req.user = await loadUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

async function requireAdmin(req, res, next) {
  try {
    req.user = await loadUser(req);
    if (req.user.rol !== "admin") {
      throw httpError(403, "Solo un administrador puede hacer esta acción");
    }
    next();
  } catch (error) {
    next(error);
  }
}

async function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ") || !header.slice(7).trim()) {
    return next();
  }
  try {
    req.user = await loadUser(req);
    return next();
  } catch (error) {
    if (error.status === 401) {
      return next();
    }
    return next(error);
  }
}

module.exports = { requireAuth, requireAdmin, optionalAuth };
