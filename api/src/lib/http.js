const crypto = require("crypto");

function newId() {
  return crypto.randomUUID();
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function requireFields(body, fields) {
  const missing = fields.filter((field) => {
    const value = body?.[field];
    return value === undefined || value === null || String(value).trim() === "";
  });
  if (missing.length) {
    throw httpError(400, `Faltan campos: ${missing.join(", ")}`);
  }
}

function dateOrNull(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return String(value).slice(0, 10);
}

function parseJson(value, fallback) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  if (typeof value === "object") {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function asNumber(value, fallback = 0) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function boolFrom(value) {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value === 1;
  }
  const text = String(value).toLowerCase();
  return text === "1" || text === "true" || text === "si";
}

module.exports = {
  newId,
  httpError,
  asyncHandler,
  requireFields,
  dateOrNull,
  parseJson,
  asNumber,
  boolFrom,
};
