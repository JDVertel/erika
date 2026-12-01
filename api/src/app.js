const express = require("express");
const cors = require("cors");
const routes = require("./routes");
const { enviarArchivo } = require("./routes/archivos");
const { ensureDb } = require("./db/state");
const { errorHandler, requireDb } = require("./middleware/error");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.get("/uploads/:nombre", requireDb, enviarArchivo);

app.get("/api/health", async (req, res, next) => {
  try {
    const db = await ensureDb();
    res.status(db.ok ? 200 : 503).json({
      ok: db.ok,
      servicio: "fisio-api",
      db: db.ok,
      error: db.error,
    });
  } catch (error) {
    next(error);
  }
});

app.use("/api", requireDb, routes);
app.use(errorHandler);

module.exports = app;
