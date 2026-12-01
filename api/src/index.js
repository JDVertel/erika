const app = require("./app");
const config = require("./config");
const { ensureDb } = require("./db/state");
const { importarExistentes, recomprimirGuardadas } = require("./domain/archivos");

ensureDb().then(async (state) => {
  if (!state.ok) {
    return;
  }
  const resultado = await importarExistentes();
  const comprimidas = await recomprimirGuardadas();
  console.log(
    `Imágenes en la base de datos: ${resultado.importados} nuevas, ${resultado.omitidos} ya estaban`
  );
  if (comprimidas.procesadas) {
    console.log(
      `Imágenes comprimidas: ${comprimidas.procesadas} (${comprimidas.antes} bytes → ${comprimidas.despues} bytes)`
    );
  }
});

app.listen(config.port, () => {
  console.log(`API escuchando en http://localhost:${config.port}`);
});
