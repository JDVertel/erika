const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler, httpError } = require("../lib/http");
const { mapUsuario, sanitizeFoto, ensureUsuarioColumns } = require("../domain/usuarios");

const router = express.Router();

router.use((req, res, next) => {
  ensureUsuarioColumns().then(() => next()).catch(next);
});

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || req.body.user || "").trim().toLowerCase();
    const password = String(req.body.password || req.body.pass || "");
    if (!email || !password) {
      throw httpError(400, "Correo y contraseña son obligatorios");
    }

    const [rows] = await pool.query("SELECT * FROM usuarios WHERE email = ? LIMIT 1", [email]);
    const user = rows[0];
    if (!user) {
      throw httpError(401, "Usuario no encontrado");
    }

    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      throw httpError(401, "Contraseña incorrecta");
    }
    if (user.estado !== "activo") {
      throw httpError(403, "El usuario está inactivo");
    }

    const token = jwt.sign(
      { uid: user.id, email: user.email, rol: user.rol, id_ips: user.id_ips },
      config.jwtSecret,
      { expiresIn: config.jwtExpires }
    );

    res.json({ token, user: mapUsuario(user) });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [req.user.uid]);
    res.json(mapUsuario(rows[0]));
  })
);

router.put(
  "/clave",
  requireAuth,
  asyncHandler(async (req, res) => {
    const actual = String(req.body.actual || "");
    const nueva = String(req.body.nueva || "");
    const confirmacion = String(req.body.confirmacion || "");
    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [req.user.uid]);
    const user = rows[0];
    const temporal = Boolean(user.debe_cambiar_clave);
    if (!nueva || !confirmacion || (!temporal && !actual)) {
      throw httpError(400, temporal ? "Escribe la contraseña nueva dos veces" : "Escribe la contraseña actual y las dos nuevas");
    }
    if (!/^(?=.*\d)(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]).{6,}$/.test(nueva)) {
      throw httpError(400, "La contraseña nueva debe tener al menos 6 caracteres, una letra y un número");
    }
    if (nueva !== confirmacion) {
      throw httpError(400, "Las dos contraseñas nuevas no coinciden");
    }
    if (!temporal && nueva === actual) {
      throw httpError(400, "La contraseña nueva debe ser distinta de la actual");
    }
    if (!temporal) {
      const matches = await bcrypt.compare(actual, user.password_hash);
      if (!matches) {
        throw httpError(401, "La contraseña actual no es correcta");
      }
    }

    const passwordHash = await bcrypt.hash(nueva, 10);
    await pool.query(
      "UPDATE usuarios SET password_hash = ?, debe_cambiar_clave = 0 WHERE id = ?",
      [passwordHash, user.id]
    );
    const [updated] = await pool.query("SELECT * FROM usuarios WHERE id = ?", [user.id]);
    res.json(mapUsuario(updated[0]));
  })
);

router.put(
  "/foto",
  requireAuth,
  asyncHandler(async (req, res) => {
    const foto = sanitizeFoto(req.body.foto);
    await pool.query("UPDATE usuarios SET foto = ? WHERE id = ?", [foto, req.user.uid]);
    const [rows] = await pool.query("SELECT * FROM usuarios WHERE id = ?", [req.user.uid]);
    res.json(mapUsuario(rows[0]));
  })
);

module.exports = router;
