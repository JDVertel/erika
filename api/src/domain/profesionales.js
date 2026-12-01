const COLUMNS = [
  "id",
  "id_ips",
  "rol",
  "name1",
  "name2",
  "apell1",
  "apell2",
  "tipo",
  "doc",
  "cel",
  "correo",
  "reg_medico",
  "tarjeta_profesional",
  "tipo_documento",
  "num_documento",
  "email",
  "telefono",
  "estado",
];

function mapProfesional(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    id_ips: row.id_ips,
    rol: row.rol,
    name1: row.name1,
    name2: row.name2,
    apell1: row.apell1,
    apell2: row.apell2,
    tipo: row.tipo,
    doc: row.doc,
    cel: row.cel,
    correo: row.correo,
    reg_medico: row.reg_medico,
    tarjeta_profesional: row.tarjeta_profesional,
    tipo_documento: row.tipo_documento,
    num_documento: row.num_documento,
    email: row.email,
    telefono: row.telefono,
    estado: row.estado,
    firma: row.firma || "",
  };
}

function profesionalFromUsuario(user) {
  const tipoDocumento = user.tipo_documento || "";
  const numDocumento = user.num_documento || "";
  return {
    id: user.id,
    id_ips: user.id_ips || "1",
    rol: "profesional",
    name1: user.nombre || "",
    name2: user.name2 || "",
    apell1: user.apellido || "",
    apell2: user.apell2 || "",
    tipo: user.tipo_consulta || user.tipo || "",
    doc: user.doc || `${tipoDocumento}${numDocumento}`,
    cel: user.telefono || user.cel || "",
    correo: user.email || user.correo || "",
    reg_medico: user.tarjeta_profesional || user.reg_medico || "",
    tarjeta_profesional: user.tarjeta_profesional || "",
    tipo_documento: tipoDocumento,
    num_documento: numDocumento,
    email: user.email || "",
    telefono: user.telefono || "",
    estado: user.estado || "activo",
  };
}

async function upsertProfesional(executor, data) {
  const row = profesionalFromUsuario(data);
  const values = COLUMNS.map((column) => row[column] ?? "");
  const updates = COLUMNS.filter((column) => column !== "id")
    .map((column) => `${column} = nuevo.${column}`)
    .join(", ");
  await executor.query(
    `INSERT INTO profesionales (${COLUMNS.join(", ")})
     VALUES (${COLUMNS.map(() => "?").join(", ")}) AS nuevo
     ON DUPLICATE KEY UPDATE ${updates}`,
    values
  );
  return mapProfesional(row);
}

async function removeProfesional(executor, id) {
  await executor.query("DELETE FROM profesionales WHERE id = ?", [id]);
}

module.exports = {
  mapProfesional,
  profesionalFromUsuario,
  upsertProfesional,
  removeProfesional,
};
