export function nombrePersona(persona) {
  if (!persona) {
    return "";
  }
  const partes = [persona.name1, persona.name2, persona.apell1, persona.apell2].map((parte) => String(parte || "").trim()).filter(Boolean);
  if (partes.length) {
    return partes.join(" ");
  }
  return [persona.nombre, persona.apellido].filter(Boolean).join(" ");
}

function limpio(valor) {
  return String(valor || "").trim();
}

export function instantaneaProfesional(persona) {
  if (!persona) {
    return null;
  }
  const tipoDocumento = limpio(persona.tipo_documento);
  const numDocumento = limpio(persona.num_documento);
  return {
    id: persona.id || "",
    name1: limpio(persona.name1 || persona.nombre),
    name2: limpio(persona.name2),
    apell1: limpio(persona.apell1 || persona.apellido),
    apell2: limpio(persona.apell2),
    tipo: limpio(persona.tipo || persona.tipo_consulta),
    doc: limpio(persona.doc) || `${tipoDocumento}${numDocumento}`,
    cel: limpio(persona.cel || persona.telefono),
    correo: limpio(persona.correo || persona.email),
    reg_medico: limpio(persona.reg_medico || persona.tarjeta_profesional),
    tarjeta_profesional: limpio(persona.tarjeta_profesional || persona.reg_medico),
    tipo_documento: tipoDocumento,
    num_documento: numDocumento,
    firma: String(persona.firma || "").startsWith("data:image/png;base64,") ? persona.firma : "",
  };
}

export function instantaneaUsuario(perfil) {
  if (!perfil) {
    return null;
  }
  const tipoDocumento = perfil.tipo_documento || "";
  const numDocumento = perfil.num_documento || "";
  return {
    id: perfil.uid || perfil.id || "",
    nombre: perfil.nombre || "",
    apellido: perfil.apellido || "",
    rol: perfil.rol || "",
    documento: perfil.doc || `${tipoDocumento}${numDocumento}`,
    telefono: perfil.telefono || perfil.cel || "",
    correo: perfil.email || perfil.correo || "",
  };
}

export function profesionalGuardado(registro) {
  const guardado = registro?.profesional;
  if (!guardado || typeof guardado !== "object") {
    return null;
  }
  if (guardado.name1 || guardado.apell1 || guardado.doc || guardado.nombre) {
    return guardado;
  }
  return null;
}
