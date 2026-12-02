function vacio(valor) {
  if (Array.isArray(valor)) {
    return valor.length === 0;
  }
  if (valor === null || valor === undefined) {
    return true;
  }
  if (typeof valor === "number") {
    return false;
  }
  const texto = String(valor).trim();
  return texto === "" || texto === "0";
}

export const camposHc = {
  props: {
    obligatorios: {
      type: Array,
      default: () => [],
    },
  },
  methods: {
    faltanObligatorios() {
      return this.obligatorios.filter((clave) => vacio(this[clave]));
    },
  },
};
