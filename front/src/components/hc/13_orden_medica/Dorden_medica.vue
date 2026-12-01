<script>
import { mapActions, mapGetters, mapState } from "vuex";
export default {
  data() {
    return {
      cupsSeleccionado: null,
      cantidad: "",
      frecuencia: "",
      busquedaCUPS: "",
      NewAntec: [],
      ArraySaveConsulta: [],
      /*  */
      idPaciente: "1",
      idhc: "111",
      bd: "hc13_ordenmedica",
    };
  },

  mounted() {
    this.idPaciente = this.idpaciente;
    this.idhc = this.idfactura;
  },

  methods: {
    ...mapActions("hc", ["SaveDatos13"]),

    etiqueta(item) {
      return `${item.codigo} - ${item.descripcion}`;
    },
    elegirCUPS() {
      const texto = this.busquedaCUPS.trim().toLowerCase();
      this.cupsSeleccionado = this.listaCups.find((item) => {
        const codigo = String(item.codigo || "").toLowerCase();
        return codigo === texto || this.etiqueta(item).toLowerCase() === texto;
      }) || null;
    },
    seleccionarCUPS(item) {
      this.cupsSeleccionado = item;
      this.busquedaCUPS = this.etiqueta(item);
    },
    AddAntec(tipo, cups, cantidad, frecuencia) {
      let item = {
        tipo: tipo,
        cups: cups,
        cantidad: cantidad,
        frecuencia: frecuencia,
      };
      this.NewAntec = [...this.NewAntec, item];
      this.limpiarCampos();
    },

    limpiarCampos() {
      this.cupsSeleccionado = null;
      this.busquedaCUPS = "";
      this.cantidad = "";
      this.frecuencia = "";
    },
    eliminarOrden(index) {
      this.NewAntec.splice(index, 1);
    },
    guardarInfo13() {
      this.ArraySaveConsulta = {
        idpaciente: this.StateNumRegHC.idpaciente,
        idprofesional: this.StateNumRegHC.idprofesional,
        idips: this.StateNumRegHC.idips,
        idhc: this.StateNumRegHC.idHC,
        fecha: this.StateNumRegHC.fecha,
        bd: this.bd,
        DataOMedica: this.NewAntec,
      };

      this.SaveDatos13(this.ArraySaveConsulta);

      console.log("Datos guardados:", this.ArraySaveConsulta);
    },
  },
  computed: {
    ...mapState("hc", ["StateNumRegHC", "Cups", "catalogoAviso"]),
    listaCups() {
      return Array.isArray(this.Cups) ? this.Cups : [];
    },
    resultadosCUPS() {
      const termino = this.busquedaCUPS.trim().toLowerCase();
      const coinciden = this.listaCups.filter((item) => {
        if (!termino) return true;
        return `${item.codigo || ""} ${item.descripcion || ""}`.toLowerCase().includes(termino);
      });
      return coinciden.slice(0, 40);
    },
    estadoCUPS() {
      const total = this.listaCups.length;
      if (!total) return this.catalogoAviso || "No hay CUPS cargados. Créalos en Configuración.";
      if (this.busquedaCUPS.trim() && !this.resultadosCUPS.length) return "Ningún CUPS coincide con esa búsqueda.";
      if (this.resultadosCUPS.length < total) return `Mostrando ${this.resultadosCUPS.length} de ${total} CUPS cargados en Configuración.`;
      return `${total} CUPS cargados desde Configuración.`;
    },
  },
};
</script>

<template>
  <div class="accordion-item">
    <h2 class="accordion-header">
      <button
        class="accordion-button collapsed hc-seccion hc-seccion-orden"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#panelsStayOpen-collapse13"
        aria-expanded="false"
      >
        Orden medica CUPS
      </button>
    </h2>
    <div id="panelsStayOpen-collapse13" class="accordion-collapse collapse">
      <div class="accordion-body">
        <div class="container">
          <div class="row mt-3">
            <div class="col-12">
              <div class="hc-catalogo">
                <label for="cups-buscar">CUPS</label>
                <input
                  id="cups-buscar"
                  name="cups"
                  type="search"
                  class="form-control form-control-sm"
                  list="cups-opciones"
                  v-model="busquedaCUPS"
                  autocomplete="off"
                  @input="elegirCUPS"
                  @change="elegirCUPS"
                />
                <datalist id="cups-opciones">
                  <option v-for="item in resultadosCUPS" :key="item.codigo" :value="etiqueta(item)"></option>
                </datalist>
                <p class="hc-catalogo-estado">{{ estadoCUPS }}</p>
                <ul v-if="resultadosCUPS.length" class="hc-catalogo-lista">
                  <li v-for="item in resultadosCUPS" :key="item.codigo">
                    <button
                      type="button"
                      :aria-pressed="cupsSeleccionado && cupsSeleccionado.codigo === item.codigo"
                      @click="seleccionarCUPS(item)"
                    >
                      {{ item.codigo }} — {{ item.descripcion }}
                    </button>
                  </li>
                </ul>
              </div>
            </div>
            <div class="col-4 col-md-3">
              <label for="cups-cantidad">Cantidad</label>
              <input id="cups-cantidad" name="cantidad" type="number" class="form-control" v-model="cantidad" />
            </div>
            <div class="col-4 col-md-3">
              <label for="cups-frecuencia">Frecuencia (días)</label>
              <input id="cups-frecuencia" name="frecuencia" type="number" class="form-control" v-model="frecuencia" />
            </div>
            <div class="col-4 col-md-3">
              <button
                class="btn btn-warning"
                @click="AddAntec('orden_medica', cupsSeleccionado, cantidad, frecuencia)"
                :disabled="!cupsSeleccionado"
              >
                agregar
              </button>
            </div>
          </div>

          <table class="table table-sm mt-3">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descripción</th>
                <th>Cantidad</th>
                <th>Frecuencia</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in NewAntec" :key="index">
                <td>{{ item.cups.codigo }}</td>
                <td>{{ item.cups.descripcion }}</td>
                <td>{{ item.cantidad }}</td>
                <td>{{ item.frecuencia }}</td>
                <td>
                  <button class="btn btn-danger" @click="eliminarOrden(index)">
                    <i class="bi bi-trash-fill"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!--       <button class="btn btn-warning" @click="guardarInfo13">+ Guardar</button> -->
      </div>
    </div>
  </div>
</template>

<style>
.hc-catalogo {
  display: grid;
  gap: 0.25rem;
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

<!-- hc13_ordenmedica -->
