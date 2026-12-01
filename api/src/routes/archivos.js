const path = require("path");
const express = require("express");
const multer = require("multer");
const { newId } = require("../lib/http");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler } = require("../lib/http");
const archivos = require("../domain/archivos");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const ok =
      file.mimetype.startsWith("image/") ||
      file.mimetype === "video/mp4" ||
      file.mimetype === "video/webm" ||
      file.mimetype === "video/quicktime";
    cb(ok ? null : new Error("Solo se permiten imágenes o un video corto"), ok);
  },
});

router.post(
  "/",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No se recibió ningún archivo" });
    }
    const nombre = `${newId()}${path.extname(req.file.originalname || "").toLowerCase()}`;
    if (!archivos.esNombre(nombre)) {
      return res.status(400).json({ error: "El archivo no tiene una extensión válida" });
    }
    await archivos.guardar({
      nombre,
      mime: req.file.mimetype,
      contenido: req.file.buffer,
    });
    return res.status(201).json({
      nombre,
      url: `/uploads/${nombre}`,
    });
  })
);

async function enviarArchivo(req, res, next) {
  try {
    const nombre = path.basename(String(req.params.nombre || ""));
    const row = await archivos.obtener(nombre);
    if (row && row.contenido) {
      res.set("Content-Type", row.mime || "application/octet-stream");
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      res.set("Content-Length", String(row.contenido.length));
      return res.send(row.contenido);
    }
    const disco = archivos.archivoEnDisco(nombre);
    if (disco) {
      return res.sendFile(disco);
    }
    return res.status(404).json({ error: "Archivo no encontrado" });
  } catch (error) {
    return next(error);
  }
}

module.exports = router;
module.exports.enviarArchivo = enviarArchivo;
