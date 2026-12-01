export const DISCLAIMER_BASE = {
  titulo: "Para quien recibe esta historia clínica",
  queEs: "Es el registro de la atención que recibió en esta institución. Reúne el motivo de consulta, los hallazgos, el diagnóstico y las indicaciones del profesional responsable. La firma certifica que esa persona dejó constancia de lo que aquí se describe.",
  importancia: "Conserva la continuidad de su cuidado. Permite recordar qué se valoró y qué se indicó, en la fecha y con el profesional que aparecen en este documento, sin depender solo de la memoria.",
  uso: "Guárdela completa, sin tachones ni hojas sueltas. Preséntela en los controles y cuando otro profesional continúe su atención. Cuide que otras personas no la lean sin su consentimiento, porque contiene datos de su salud. No la altere ni la use como receta o autorización para tratarse por su cuenta. Si algo no coincide con lo que le explicaron, consúltelo en la institución antes de decidir.",
};

function limpio(valor) {
  return String(valor || "").replace(/\r\n/g, "\n").trim();
}

export function textoDisclaimer(valor) {
  const origen = valor && typeof valor === "object" ? valor : {};
  return {
    titulo: limpio(origen.titulo) || DISCLAIMER_BASE.titulo,
    queEs: limpio(origen.queEs) || DISCLAIMER_BASE.queEs,
    importancia: limpio(origen.importancia) || DISCLAIMER_BASE.importancia,
    uso: limpio(origen.uso) || DISCLAIMER_BASE.uso,
  };
}
