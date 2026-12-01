const { migrate } = require("./migrate");

const state = { ok: false, error: "Conectando con MySQL" };
let pending = null;
let lastTry = 0;

async function ensureDb() {
  if (state.ok) {
    return { ...state };
  }
  if (pending) {
    await pending;
    return { ...state };
  }
  if (Date.now() - lastTry < 3000) {
    return { ...state };
  }

  lastTry = Date.now();
  pending = migrate()
    .then(() => {
      state.ok = true;
      state.error = null;
      console.log("MySQL listo");
    })
    .catch((error) => {
      state.ok = false;
      state.error = error.message;
      console.error(error.message);
    })
    .finally(() => {
      pending = null;
    });

  await pending;
  return { ...state };
}

module.exports = { ensureDb };
