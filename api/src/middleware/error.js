const { ensureDb } = require("../db/state");

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "Ya existe un registro con esos datos" });
  }

  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "La imagen supera el límite de 20 MB" });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    error: err.expose ? err.message : "Error interno del servidor",
  });
}

async function requireDb(req, res, next) {
  try {
    const state = await ensureDb();
    if (!state.ok) {
      return res.status(503).json({ error: state.error || "Base de datos no disponible" });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { errorHandler, requireDb };
