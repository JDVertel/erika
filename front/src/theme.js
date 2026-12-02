import axios from "axios";
import { reactive } from "vue";
import { apiBaseUrl, authHeaders } from "@/api/session";

export const FUENTES = [
  { id: "Source Sans 3", label: "Source Sans 3", fallback: "sans-serif" },
  { id: "Roboto", label: "Roboto", fallback: "sans-serif" },
  { id: "Open Sans", label: "Open Sans", fallback: "sans-serif" },
  { id: "Nunito", label: "Nunito", fallback: "sans-serif" },
  { id: "Work Sans", label: "Work Sans", fallback: "sans-serif" },
  { id: "Lora", label: "Lora", fallback: "serif" },
  { id: "Merriweather", label: "Merriweather", fallback: "serif" },
  { id: "Libre Baskerville", label: "Libre Baskerville", fallback: "serif" },
  { id: "Poppins", label: "Poppins", fallback: "sans-serif" },
];

export const PALETAS = [
  {
    id: "clinica",
    nombre: "Clínica",
    colores: {
      colorPrimario: "#1b6b57",
      colorAcento: "#c4a35a",
      colorSuperficie: "#f6f4ef",
      colorTexto: "#1e2a26",
      colorTitulo: "#145445",
      colorMenu: "#ffffff",
      colorTituloPortada: "#ffffff",
      colorVelo: "#000000",
      opacidadVelo: 40,
      degradado: [],
    },
  },
  {
    id: "mar",
    nombre: "Mar",
    colores: {
      colorPrimario: "#0f5f73",
      colorAcento: "#d08a3a",
      colorSuperficie: "#f2f7f8",
      colorTexto: "#102226",
      colorTitulo: "#0f5f73",
      colorMenu: "#ffffff",
      colorTituloPortada: "#f4fbff",
      colorVelo: "#062028",
      opacidadVelo: 42,
      degradado: ["#f2f7f8", "#d5e8ee"],
    },
  },
  {
    id: "lavanda",
    nombre: "Lavanda",
    colores: {
      colorPrimario: "#56427a",
      colorAcento: "#c4892a",
      colorSuperficie: "#f6f3fa",
      colorTexto: "#241c30",
      colorTitulo: "#56427a",
      colorMenu: "#ffffff",
      colorTituloPortada: "#ffffff",
      colorVelo: "#1a1424",
      opacidadVelo: 38,
      degradado: ["#f6f3fa", "#e4dcef"],
    },
  },
  {
    id: "terra",
    nombre: "Terra",
    colores: {
      colorPrimario: "#8c4a32",
      colorAcento: "#c6a15a",
      colorSuperficie: "#f8f3ec",
      colorTexto: "#2c211b",
      colorTitulo: "#8c4a32",
      colorMenu: "#fffaf5",
      colorTituloPortada: "#fffaf5",
      colorVelo: "#2a160f",
      opacidadVelo: 36,
      degradado: ["#f8f3ec", "#f0dcc4"],
    },
  },
  {
    id: "bosque",
    nombre: "Bosque",
    colores: {
      colorPrimario: "#2f5d3a",
      colorAcento: "#d2a24c",
      colorSuperficie: "#f4f7f2",
      colorTexto: "#1a261c",
      colorTitulo: "#2f5d3a",
      colorMenu: "#f4fff6",
      colorTituloPortada: "#f4fff6",
      colorVelo: "#0e1a12",
      opacidadVelo: 40,
      degradado: ["#f4f7f2", "#d7e4d4", "#f4f7f2"],
    },
  },
  {
    id: "alba",
    nombre: "Alba",
    colores: {
      colorPrimario: "#8d5a2b",
      colorAcento: "#d7b15a",
      colorSuperficie: "#fbf6ee",
      colorTexto: "#2b2118",
      colorTitulo: "#6d431c",
      colorMenu: "#fffaf3",
      colorTituloPortada: "#fff8ee",
      colorVelo: "#2a160c",
      opacidadVelo: 34,
      degradado: ["#fbf6ee", "#f3e2c4"],
    },
  },
  {
    id: "coral",
    nombre: "Coral",
    colores: {
      colorPrimario: "#9a3d45",
      colorAcento: "#e0a15a",
      colorSuperficie: "#fbf4f3",
      colorTexto: "#2c1c1e",
      colorTitulo: "#8a3038",
      colorMenu: "#fff7f6",
      colorTituloPortada: "#fff6f4",
      colorVelo: "#2a1014",
      opacidadVelo: 38,
      degradado: ["#fbf4f3", "#f6d5d2", "#fbf4f3"],
    },
  },
  {
    id: "menta",
    nombre: "Menta",
    colores: {
      colorPrimario: "#1f7a62",
      colorAcento: "#e0b15a",
      colorSuperficie: "#f3faf6",
      colorTexto: "#163028",
      colorTitulo: "#146b55",
      colorMenu: "#f4fff8",
      colorTituloPortada: "#f4fff8",
      colorVelo: "#062018",
      opacidadVelo: 36,
      degradado: ["#f3faf6", "#cfe8db"],
    },
  },
  {
    id: "cielo",
    nombre: "Cielo",
    colores: {
      colorPrimario: "#1d5f86",
      colorAcento: "#d29a45",
      colorSuperficie: "#f3f8fb",
      colorTexto: "#152833",
      colorTitulo: "#1a5678",
      colorMenu: "#f5fbff",
      colorTituloPortada: "#f5fbff",
      colorVelo: "#071824",
      opacidadVelo: 40,
      degradado: ["#f3f8fb", "#d5e7f4", "#f3f8fb"],
    },
  },
  {
    id: "arena",
    nombre: "Arena",
    colores: {
      colorPrimario: "#6d6248",
      colorAcento: "#b9843d",
      colorSuperficie: "#f7f4ec",
      colorTexto: "#2a261e",
      colorTitulo: "#5c5340",
      colorMenu: "#fbf8f1",
      colorTituloPortada: "#fbf8f1",
      colorVelo: "#1c1810",
      opacidadVelo: 34,
      degradado: ["#f7f4ec", "#e7dcc4"],
    },
  },
  {
    id: "grafito",
    nombre: "Grafito",
    colores: {
      colorPrimario: "#2c3840",
      colorAcento: "#c4a15a",
      colorSuperficie: "#f4f6f7",
      colorTexto: "#1c2428",
      colorTitulo: "#243038",
      colorMenu: "#f7f8f8",
      colorTituloPortada: "#f7f8f8",
      colorVelo: "#0c1216",
      opacidadVelo: 46,
      degradado: [],
    },
  },
  {
    id: "noche",
    nombre: "Noche",
    colores: {
      colorPrimario: "#16343a",
      colorAcento: "#d4a24e",
      colorSuperficie: "#10181c",
      colorTexto: "#e7eef0",
      colorTitulo: "#f4f7f5",
      colorMenu: "#f4f7f5",
      colorTituloPortada: "#f7f3ea",
      colorVelo: "#000000",
      opacidadVelo: 55,
      degradado: ["#10181c", "#1c3338", "#10181c"],
    },
  },
];

export const DEFAULT_THEME = {
  colorPrimario: "#1b6b57",
  colorAcento: "#c4a35a",
  colorSuperficie: "#f6f4ef",
  colorTexto: "#1e2a26",
  colorTitulo: "#1b6b57",
  fuente: FUENTES[0].id,
  tamano: 15,
  tamanoTitulo: 22,
  logoMenu: "",
  logoLogin: "",
  fondoPortada: "",
  colorVelo: "#000000",
  opacidadVelo: 40,
  colorTituloPortada: "#ffffff",
  colorMenu: "#ffffff",
  tamanoMenu: 14,
  degradado: [],
  sombraTitulos: true,
  tituloPestana: "OrtoRehabVertel",
  iconoPestana: "",
  segundosImagen: 10,
};

function listaFondos(valor) {
  if (Array.isArray(valor)) {
    return valor.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof valor !== "string" || !valor.trim()) {
    return [];
  }
  const texto = valor.trim();
  if (texto.startsWith("[")) {
    try {
      const parsed = JSON.parse(texto);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch (error) {
      return [texto];
    }
  }
  return [texto];
}

function esVideoPortada(url) {
  return /\.(mp4|webm|mov)(?:$|[?#])/i.test(String(url || ""));
}

function listaDegradado(valor) {
  const colores = listaFondos(valor).filter((item) => /^#[0-9a-fA-F]{6}$/.test(item)).slice(0, 5);
  return colores.length >= 2 ? colores : [];
}

export { listaFondos, esVideoPortada, listaDegradado };

function veilOpacity(value) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_THEME.opacidadVelo;
  }
  return Math.min(80, Math.max(0, Math.round(parsed)));
}

function segundosImagenDe(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_THEME.segundosImagen;
  }
  return Math.min(60, Math.max(2, parsed));
}

function sizeNumber(value, fallback) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  const pixels = String(value).includes("rem") ? parsed * 16 : parsed;
  return Math.min(72, Math.max(10, Math.round(pixels)));
}

function tituloPestanaDe(value) {
  const text = String(value || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 80);
  return text || DEFAULT_THEME.tituloPestana;
}

function iconoPestanaDe(value) {
  const text = String(value || "").trim();
  if (!text || text.startsWith("blob:")) {
    return "";
  }
  if (text.startsWith("/uploads/") || text.startsWith(`${apiBaseUrl}/uploads/`)) {
    return text;
  }
  try {
    const url = new URL(text);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function applyBrowserTab(theme) {
  document.title = tituloPestanaDe(theme.tituloPestana);
  let link = document.getElementById("fisio-favicon");
  if (!link) {
    link = document.createElement("link");
    link.id = "fisio-favicon";
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = iconoPestanaDe(theme.iconoPestana) || "/favicon.ico";
}

function fontStack(family) {
  const known = FUENTES.find((item) => item.id === family) || FUENTES[0];
  return `"${known.id}", ${known.fallback}`;
}

function googleFontsHref() {
  const families = FUENTES.map((fuente) => `family=${fuente.id.replace(/ /g, "+")}:wght@400;600;700`).join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

function loadGoogleFonts() {
  const href = googleFontsHref();
  let link = document.getElementById("fisio-google-font");
  if (!link) {
    link = document.createElement("link");
    link.id = "fisio-google-font";
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

loadGoogleFonts();

const STORAGE_KEY = "fisio_apariencia";

export const apariencia = reactive({ ...DEFAULT_THEME });

export function applyTheme(theme = {}) {
  const fuente = FUENTES.some((item) => item.id === theme.fuente) ? theme.fuente : DEFAULT_THEME.fuente;
  const next = {
    ...DEFAULT_THEME,
    ...theme,
    fuente,
    tamano: sizeNumber(theme.tamano, DEFAULT_THEME.tamano),
    tamanoTitulo: sizeNumber(theme.tamanoTitulo, DEFAULT_THEME.tamanoTitulo),
    colorTituloPortada: theme.colorTituloPortada || DEFAULT_THEME.colorTituloPortada,
    colorVelo: theme.colorVelo || DEFAULT_THEME.colorVelo,
    opacidadVelo: veilOpacity(theme.opacidadVelo),
    fondoPortada: listaFondos(theme.fondoPortada),
    colorMenu: theme.colorMenu || DEFAULT_THEME.colorMenu,
    tamanoMenu: sizeNumber(theme.tamanoMenu, DEFAULT_THEME.tamanoMenu),
    degradado: listaDegradado(theme.degradado),
    sombraTitulos: theme.sombraTitulos === undefined || theme.sombraTitulos === null
      ? DEFAULT_THEME.sombraTitulos
      : theme.sombraTitulos === true || theme.sombraTitulos === 1 || theme.sombraTitulos === "1",
    tituloPestana: tituloPestanaDe(theme.tituloPestana),
    iconoPestana: iconoPestanaDe(theme.iconoPestana),
    segundosImagen: segundosImagenDe(theme.segundosImagen),
  };
  Object.assign(apariencia, next);
  loadGoogleFonts();
  const root = document.documentElement;
  root.style.setProperty("--color-primario", next.colorPrimario);
  root.style.setProperty("--color-acento", next.colorAcento);
  root.style.setProperty("--color-superficie", next.colorSuperficie);
  root.style.setProperty("--color-texto", next.colorTexto);
  root.style.setProperty("--color-titulo", next.colorTitulo);
  root.style.setProperty("--color-titulo-portada", next.colorTituloPortada);
  root.style.setProperty("--color-velo", next.colorVelo);
  root.style.setProperty("--opacidad-velo", String(next.opacidadVelo));
  const portada = next.fondoPortada[0];
  root.style.setProperty("--fondo-portada", portada ? `url("${portada}")` : "none");
  const pilaFuente = fontStack(next.fuente);
  root.style.setProperty("--fuente-ui", pilaFuente);
  root.style.setProperty("--bs-font-sans-serif", pilaFuente);
  root.style.setProperty("--bs-body-font-family", pilaFuente);
  // El texto escala la raíz (todo lo medido en rem lo sigue); los títulos se
  // guardan relativos al texto para que el h1 mida justo lo configurado.
  root.style.setProperty("--tipo-escala", String(next.tamano / 16));
  root.style.setProperty("--titulo-escala", String(next.tamanoTitulo / next.tamano));
  root.style.setProperty("--foto-fundido", `${Math.min(1100, Math.max(450, next.segundosImagen * 180))}ms`);
  root.style.setProperty("--color-menu", next.colorMenu);
  root.style.setProperty("--tamano-menu", `${next.tamanoMenu}px`);
  const fondo = next.degradado.length >= 2
    ? `linear-gradient(to bottom var(--in-oklab), ${next.degradado.join(", ")})`
    : next.colorSuperficie;
  root.style.setProperty("--fondo-pagina", fondo);
  root.style.setProperty(
    "--sombra-titulo",
    next.sombraTitulos ? "0 1px 2px rgb(0 0 0 / 0.9), 0 0 14px rgb(0 0 0 / 0.65)" : "none"
  );
  applyBrowserTab(next);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function loadTheme() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    try {
      applyTheme(JSON.parse(cached));
    } catch (error) {
      applyTheme(DEFAULT_THEME);
    }
  } else {
    applyTheme(DEFAULT_THEME);
  }

  try {
    const { data } = await axios.get(`${apiBaseUrl}/api/apariencia`);
    if (data) {
      applyTheme(data);
    }
  } catch (error) {
    // La interfaz sigue con el último tema guardado en este navegador.
  }
}

export async function saveTheme(theme) {
  const { data } = await axios.put(`${apiBaseUrl}/api/apariencia`, theme, {
    headers: authHeaders(),
  });
  applyTheme(data);
  return data;
}
