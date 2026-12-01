const EXCLUIDAS = ".hc-lista, .venta-tabla, .agenda-dias, .reserva-tabla, .inventario-tabla, .default";

function marcoDedicado(padre, tabla) {
  if (!padre) return false;
  if (padre.classList.contains("table-responsive") || padre.classList.contains("table-shell")) return true;
  return [...padre.children].every((hijo) => hijo === tabla);
}

function etiquetar(tabla) {
  if (!(tabla instanceof HTMLTableElement) || tabla.matches(EXCLUIDAS) || !tabla.tHead) return;
  const celdas = tabla.tHead.querySelectorAll("th, td");
  celdas.forEach((celda, indice) => {
    const texto = celda.textContent.replace(/\s+/g, " ").trim();
    if (texto) tabla.style.setProperty(`--tabla-c${indice + 1}`, JSON.stringify(texto));
  });
  const padre = tabla.parentElement;
  if (!marcoDedicado(padre, tabla)) return;
  if (!padre.hasAttribute("tabindex")) padre.tabIndex = 0;
  if (!padre.hasAttribute("role")) padre.setAttribute("role", "region");
  if (!padre.hasAttribute("aria-label") && !padre.hasAttribute("aria-labelledby")) {
    const titulo = tabla.querySelector("caption")?.textContent.replace(/\s+/g, " ").trim();
    padre.setAttribute("aria-label", titulo || "Tabla");
  }
}

function recorrer(nodo) {
  if (!(nodo instanceof Element)) return;
  if (nodo.matches("table")) etiquetar(nodo);
  nodo.querySelectorAll("table").forEach(etiquetar);
}

export function vigilarTablas() {
  const raiz = document.getElementById("app") || document.body;
  recorrer(raiz);
  const observador = new MutationObserver((cambios) => {
    cambios.forEach((cambio) => cambio.addedNodes.forEach(recorrer));
  });
  observador.observe(raiz, { childList: true, subtree: true });
}
