import axios from "axios";
import { apiBaseUrl, authHeaders } from "@/api/session";

const http = axios.create({ baseURL: apiBaseUrl });

http.interceptors.request.use((config) => {
  config.headers = { ...config.headers, ...authHeaders() };
  return config;
});

const SIMPLE = {
  datos_empresa: "empresa",
  datos_pagina: "pagina",
  profesionales: "profesionales",
  pacientes: "pacientes",
  agendas: "agendas",
  citas: "citas",
  vitrina: "vitrina",
  usuarios: "usuarios",
};

function unquote(value) {
  if (typeof value !== "string") {
    return value;
  }
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1);
  }
  return value;
}

function isHcSection(name) {
  return /^hc\d+_/.test(name);
}

function parseTarget(url) {
  const clean = String(url || "").split("?")[0].replace(/^\//, "").replace(/\.json$/, "");
  const [collection, id] = clean.split("/");
  return { collection, id: id || null };
}

function toMap(data) {
  if (!data) {
    return {};
  }
  const rows = Array.isArray(data) ? data : [data];
  const map = {};
  rows.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      return;
    }
    const id = item.id || item.uid || item.codigo || String(index);
    map[id] = { ...item, id };
  });
  return map;
}

function applyQuery(map, params = {}) {
  const field = params.orderBy ? unquote(params.orderBy) : null;
  let entries = Object.entries(map);
  if (field && params.equalTo !== undefined) {
    const expected = String(unquote(params.equalTo));
    entries = entries.filter(([, row]) => String(row[field] ?? "") === expected);
  }
  if (field && params.startAt !== undefined) {
    const start = String(unquote(params.startAt));
    entries = entries.filter(([, row]) => String(row[field] ?? "") >= start);
  }
  if (field && params.endAt !== undefined) {
    const end = String(unquote(params.endAt));
    entries = entries.filter(([, row]) => String(row[field] ?? "") <= end);
  }
  return Object.fromEntries(entries);
}

async function read(url) {
  try {
    const response = await http.get(url);
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

function listUrl(collection) {
  if (SIMPLE[collection]) {
    return `/api/${SIMPLE[collection]}`;
  }
  if (collection === "facturas" || collection === "facturasCabecera" || collection === "facturasDetalle") {
    return "/api/facturas";
  }
  if (collection === "counters") {
    return "/api/counters";
  }
  if (collection === "hc_cabeceras") {
    return "/api/hc/cabeceras";
  }
  if (collection === "cie10") {
    return "/api/catalogos/cie10";
  }
  if (collection === "Fcups") {
    return "/api/catalogos/cups";
  }
  if (collection === "cums") {
    return "/api/catalogos/cums";
  }
  if (isHcSection(collection)) {
    return `/api/hc/secciones/${collection}`;
  }
  throw new Error(`Colección no disponible en la API local: ${collection}`);
}

function itemUrl(collection, id) {
  if (SIMPLE[collection]) {
    return `/api/${SIMPLE[collection]}/${id}`;
  }
  if (collection === "facturas" || collection === "facturasCabecera") {
    return `/api/facturas/${id}`;
  }
  if (collection === "counters") {
    return `/api/counters/${id}`;
  }
  if (collection === "hc_cabeceras") {
    return `/api/hc/cabeceras/${id}`;
  }
  if (isHcSection(collection)) {
    return `/api/hc/secciones/${collection}/${id}`;
  }
  throw new Error(`Colección no disponible en la API local: ${collection}`);
}

function createUrl(collection) {
  if (collection === "facturasCabecera") {
    return "/api/facturas/cabecera";
  }
  if (collection === "facturasDetalle") {
    return "/api/facturas/detalle";
  }
  if (collection === "facturas") {
    return "/api/facturas";
  }
  return listUrl(collection);
}

function createdName(data) {
  if (Array.isArray(data)) {
    return data[0]?.name || data[0]?.id || null;
  }
  return data?.name || data?.id || null;
}

async function get(url, config) {
  const { collection, id } = parseTarget(url);
  if (id) {
    const data = await read(itemUrl(collection, id));
    return { data };
  }
  const data = await read(listUrl(collection));
  let rows = data;
  if (collection === "facturasDetalle" && Array.isArray(data)) {
    rows = data.flatMap((factura) =>
      (factura.detalle || []).map((item) => ({ ...item, idfact: factura.idfact, fecha: item.fecha || factura.fecha }))
    );
  }
  return { data: applyQuery(toMap(rows), config?.params || {}) };
}

async function post(url, body) {
  const { collection, id } = parseTarget(url);
  if (isHcSection(collection)) {
    const sectionId = id || body?.idhc;
    const response = await http.put(itemUrl(collection, sectionId), { ...body, idhc: sectionId });
    return { data: { name: sectionId, ...response.data } };
  }
  const response = await http.post(createUrl(collection), body || {});
  const name = createdName(response.data);
  const extra = Array.isArray(response.data) ? {} : response.data;
  return { data: { ...extra, name } };
}

async function put(url, body) {
  const { collection, id } = parseTarget(url);
  if (collection === "hc_cabeceras") {
    return { data: { id, ...body } };
  }
  const response = await http.put(itemUrl(collection, id), body || {});
  return { data: response.data };
}

async function patch(url, body) {
  const { collection, id } = parseTarget(url);
  if (collection === "counters") {
    const response = await http.put(itemUrl(collection, id), body || {});
    return { data: response.data };
  }
  if (collection === "hc_cabeceras") {
    return { data: { id, ...body } };
  }
  const current = (await read(itemUrl(collection, id))) || {};
  const next = { ...current, ...(body || {}), id };
  const response = await http.put(itemUrl(collection, id), next);
  return { data: response.data };
}

async function remove(url) {
  const { collection, id } = parseTarget(url);
  await http.delete(itemUrl(collection, id));
  return { data: null };
}

const localApi = { get, post, put, patch, delete: remove };

export default localApi;
