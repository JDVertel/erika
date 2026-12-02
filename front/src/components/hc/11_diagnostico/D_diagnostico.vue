<script>
import { camposHc } from "@/hc/camposHc";
import { mapActions, mapGetters, mapState } from "vuex";

export default {
    mixins: [camposHc],
  data() {
    return {
      cie10Seleccionado: null,
      tipoDiagnostico: "0",
      busquedaCIE10: "",
      listaCie10Abierta: false,
      listaCie10Completa: false,
      NewAntec: [],
      ArraySaveConsulta: {},
      /*  */
      bd: "hc11_diagnosticos",
      Data_analisis: "{}",
    };
  },

  mounted() {
    // Validar que StateNumRegHC sea un objeto antes de acceder a sus propiedades
    if (
      this.StateNumRegHC &&
      typeof this.StateNumRegHC === "object" &&
      this.StateNumRegHC.idpaciente
    ) {
      this.idPaciente = this.StateNumRegHC.idpaciente;
    }
    this.idhc = this.idfactura;
  },

  methods: {
    ...mapActions("hc", ["SaveDatos11"]),

    etiqueta(item) {
      return `${item.codigo} - ${item.descripcion}`;
    },
    alEscribirCIE10() {
      this.listaCie10Completa = false;
      this.listaCie10Abierta = this.busquedaCIE10.trim().length >= 3;
      this.elegirCIE10();
    },
    abrirListaCIE10() {
      this.listaCie10Completa = true;
      this.listaCie10Abierta = true;
    },
    elegirCIE10() {
      const texto = this.busquedaCIE10.trim().toLowerCase();
      this.cie10Seleccionado = this.disponiblesCie10.find((item) => {
        const codigo = String(item.codigo || "").toLowerCase();
        return codigo === texto || this.etiqueta(item).toLowerCase() === texto;
      }) || null;
    },
    seleccionarCIE10(item) {
      this.cie10Seleccionado = item;
      this.busquedaCIE10 = this.etiqueta(item);
      this.listaCie10Abierta = false;
      this.listaCie10Completa = false;
    },

    AddAntec(tipoAct, enf, tdiagnostico) {
      if (!enf || this.codigosAgregados.has(String(enf.codigo || ""))) return;
      if (this.tiposAgregados.has(tdiagnostico)) return;
      let item = {
        tipoActividad: tipoAct,
        enfermedad: enf,
        tdiagnostico: tdiagnostico,
      };
      this.NewAntec = [...this.NewAntec, item];
      this.limpiarCampos();
    },
    eliminarDiagnostico(index) {
      this.NewAntec.splice(index, 1);
    },

    limpiarCampos() {
      this.cie10Seleccionado = null;
      this.tipoDiagnostico = "0";
      this.busquedaCIE10 = "";
      this.listaCie10Abierta = false;
      this.listaCie10Completa = false;
    },
    guardarInfo11() {
      this.ArraySaveConsulta = {
        idpaciente: this.StateNumRegHC.idpaciente,
        idprofesional: this.StateNumRegHC.idprofesional,
        idips: this.StateNumRegHC.idips,
        idhc: this.StateNumRegHC.idHC,
        fecha: this.StateNumRegHC.fecha,
        bd: this.bd,
        Data_analisis: this.NewAntec,
      };
      this.SaveDatos11(this.ArraySaveConsulta);
    },
  },
  computed: {
    ...mapState("hc", ["StateNumRegHC", "Cie10", "catalogoAviso"]),
    listaCie10() {
      return Array.isArray(this.Cie10) ? this.Cie10 : [];
    },
    codigosAgregados() {
      return new Set(this.NewAntec.map((item) => String(item.enfermedad?.codigo || "")));
    },
    tiposAgregados() {
      return new Set(this.NewAntec.map((item) => item.tdiagnostico));
    },
    tiposDiagnostico() {
      return [
        { value: "Principal", label: "Diagnostico Principal" },
        { value: "Confirmado", label: "Diagnostico Confirmado" },
        { value: "Imp_Diagnostiva", label: "Impresion Diagnostica" },
        { value: "Relacionado", label: "Diagnostico Relacionado" },
      ].filter((opcion) => !this.tiposAgregados.has(opcion.value));
    },
    disponiblesCie10() {
      return this.listaCie10.filter((item) => !this.codigosAgregados.has(String(item.codigo || "")));
    },
    resultadosCIE10() {
      if (!this.listaCie10Abierta) return [];
      if (this.listaCie10Completa) return this.disponiblesCie10;
      const termino = this.busquedaCIE10.trim().toLowerCase();
      if (termino.length < 3) return [];
      return this.disponiblesCie10.filter((item) => `${item.codigo || ""} ${item.descripcion || ""}`.toLowerCase().includes(termino)).slice(0, 40);
    },
    estadoCIE10() {
      const termino = this.busquedaCIE10.trim();
      if (!this.listaCie10.length) return this.catalogoAviso || "No hay CIE-10 cargados. Créalos en Configuración.";
      if (!this.disponiblesCie10.length) return "Los CIE-10 de este catálogo ya están en el diagnóstico.";
      if (this.listaCie10Abierta && termino.length >= 3 && !this.resultadosCIE10.length) return "Ningún CIE-10 disponible coincide.";
      return "";
    },
  },
};
</script>

<template>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button
        class="accordion-button collapsed hc-seccion hc-seccion-diagnostico"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#panelsStayOpen-collapse11"
        aria-expanded="false"
      >
        Diagnostico CIE-10
      </button>
    </h2>
    <div id="panelsStayOpen-collapse11" class="accordion-collapse collapse">
      <div class="accordion-body">
        <div class="hc-bloque">
          <div class="hc-catalogo">
            <div class="hc-dx-controles">
              <div class="hc-campo">
                <label for="cie10-buscar">CIE-10</label>
                <input
                  id="cie10-buscar"
                  name="cie10"
                  type="search"
                  class="form-control form-control-sm"
                  v-model="busquedaCIE10"
                  autocomplete="off"
                  @input="alEscribirCIE10"
                  @keydown.down.prevent="abrirListaCIE10"
                />
                <p v-if="estadoCIE10" class="hc-catalogo-estado">{{ estadoCIE10 }}</p>
                <ul v-if="resultadosCIE10.length" class="hc-catalogo-lista">
                  <li v-for="item in resultadosCIE10" :key="item.codigo">
                    <button type="button" @click="seleccionarCIE10(item)">
                      {{ item.codigo }} — {{ item.descripcion }}
                    </button>
                  </li>
                </ul>
              </div>
              <div class="hc-campo">
                <label for="cie10-tipo">Tipo de diagnóstico</label>
                <select id="cie10-tipo" class="form-select form-select-sm" v-model="tipoDiagnostico">
                  <option value="0">--Tipo de Diagnostico--</option>
                  <option v-for="opcion in tiposDiagnostico" :key="opcion.value" :value="opcion.value">{{ opcion.label }}</option>
                </select>
              </div>
              <button
                type="button"
                class="btn btn-warning btn-sm"
                @click="AddAntec('diagnostico', cie10Seleccionado, tipoDiagnostico)"
                :disabled="!cie10Seleccionado || tipoDiagnostico === '0'"
              >
                Agregar
              </button>
            </div>
          </div>

          <!-- Tabla de diagnósticos -->
          <table class="table table-sm mt-3">
            <thead>
              <tr>
                <th>Tipo diagnóstico</th>
                <th>Código</th>
                <th>Descripción</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in NewAntec" :key="index">
                <td>{{ item.tdiagnostico }}</td>
                <td>{{ item.enfermedad.codigo }}</td>
                <td>{{ item.enfermedad.descripcion }}</td>
                <td>
                  <button class="btn btn-danger" @click="eliminarDiagnostico(index)">
                    <i class="bi bi-trash-fill"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <br />
        <!--             <button class="btn btn-warning" @click="guardarInfo11">+ Guardar</button> -->
      </div>
    </div>
  </div>
</template>

<style>
.hc-bloque {
  container: hc-bloque / inline-size;
  display: grid;
  gap: 0.45rem;
}

.hc-campo {
  display: grid;
  gap: 0.12rem;
  min-inline-size: 0;
}

.hc-dx-controles {
  display: grid;
  gap: 0.3rem;
  align-items: start;
}

@container hc-bloque (inline-size >= 36rem) {
  .hc-dx-controles {
    grid-template-columns: minmax(0, 1.4fr) minmax(11rem, 0.8fr) auto;
  }
}

.hc-catalogo {
  display: grid;
  gap: 0.25rem;
  position: relative;
}

.hc-catalogo label,
.hc-catalogo-estado {
  font-size: 0.75rem;
}

.hc-catalogo-lista {
  max-block-size: 12rem;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, white);
  border-radius: 0.4rem;
  background: #fff;
}

.hc-catalogo-lista button {
  inline-size: 100%;
  min-block-size: 1.85rem;
  padding: 0.25rem 0.45rem;
  border: 0;
  background: transparent;
  text-align: start;
  font: inherit;
  font-size: 0.85rem;
}

.hc-catalogo-lista button[aria-pressed="true"],
.hc-catalogo-lista button:hover,
.hc-catalogo-lista button:focus-visible {
  background: color-mix(in srgb, var(--color-primario) 12%, white);
}
</style>

<!-- hc11_diagnostico -->
