const pool = require("../db/pool");

let columnasListas;

// Las agendas de clases guardan la hora en que empieza la clase.
function asegurarColumnasAgenda() {
  if (!columnasListas) {
    columnasListas = (async () => {
      const [columnas] = await pool.query("SHOW COLUMNS FROM agendas");
      const nombres = new Set(columnas.map((columna) => columna.Field));
      if (!nombres.has("hora_inicio")) {
        await pool.query("ALTER TABLE agendas ADD COLUMN hora_inicio VARCHAR(5) NULL AFTER fecha");
      }
    })().catch((error) => {
      columnasListas = null;
      throw error;
    });
  }
  return columnasListas;
}

// Devuelve "HH:MM" válida o "" si el valor no es una hora.
function horaValida(valor) {
  const texto = String(valor || "").trim().slice(0, 5);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(texto) ? texto : "";
}

module.exports = { asegurarColumnasAgenda, horaValida };
