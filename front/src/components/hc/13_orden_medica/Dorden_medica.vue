<script>
import { camposHc } from "@/hc/camposHc";
import { mapActions, mapGetters, mapState } from "vuex";
export default {
    mixins: [camposHc],
  data() {
    return {
      cupsSeleccionado: null,
      cantidad: "",
      frecuencia: "",
      busquedaCUPS: "",
      listaCupsAbierta: false,
      listaCupsCompleta: false,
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
    alEscribirCUPS() {
      this.listaCupsCompleta = false;
      this.listaCupsAbierta = this.busquedaCUPS.trim().length >= 3;
      this.elegirCUPS();
    },
    abrirListaCUPS() {
      this.listaCupsCompleta = true;
      this.listaCupsAbierta = true;
    },
    elegirCUPS() {
      const texto = this.busquedaCUPS.trim().toLowerCase();
      this.cupsSeleccionado = this.disponiblesCups.find((item) => {
        const codigo = String(item.codigo || "").toLowerCase();
        return codigo === texto || this.etiqueta(item).toLowerCase() === texto;
      }) || null;
    },
    seleccionarCUPS(item) {
      this.cupsSeleccionado = item;
      this.busquedaCUPS = this.etiqueta(item);
      this.listaCupsAbierta = false;
      this.listaCupsCompleta = false;
    },
    AddAntec(tipo, cups, cantidad, frecuencia) {
      if (!cups || this.cupsAgregados.has(String(cups.codigo || ""))) return;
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
      this.listaCupsAbierta = false;
      this.listaCupsCompleta = false;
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
    cupsAgregados() {
      return new Set(this.NewAntec.map((item) => String(item.cups?.codigo || "")));
    },
    disponiblesCups() {
      return this.listaCups.filter((item) => !this.cupsAgregados.has(String(item.codigo || "")));
    },
    resultadosCUPS() {
      if (!this.listaCupsAbierta) return [];
      if (this.listaCupsCompleta) return this.disponiblesCups;
      const termino = this.busquedaCUPS.trim().toLowerCase();
      if (termino.length < 3) return [];
      return this.disponiblesCups.filter((item) => `${item.codigo || ""} ${item.descripcion || ""}`.toLowerCase().includes(termino)).slice(0, 40);
    },
    estadoCUPS() {
      const termino = this.busquedaCUPS.trim();
      if (!this.listaCups.length) return this.catalogoAviso || "No hay CUPS cargados. Créalos en Configuración.";
      if (!this.disponiblesCups.length) return "Los CUPS de este catálogo ya están en la orden.";
      if (this.listaCupsAbierta && termino.length >= 3 && !this.resultadosCUPS.length) return "Ningún CUPS disponible coincide.";
      return "";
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
        <div class="hc-bloque">
          <div class="hc-catalogo">
            <div class="hc-cups-controles">
              <div class="hc-campo">
                <label for="cups-buscar">CUPS</label>
                <input
                  id="cups-buscar"
                  name="cups"
                  type="search"
                  class="form-control form-control-sm"
                  v-model="busquedaCUPS"
                  autocomplete="off"
                  @input="alEscribirCUPS"
                  @keydown.down.prevent="abrirListaCUPS"
                />
                <p v-if="estadoCUPS" class="hc-catalogo-estado">{{ estadoCUPS }}</p>
                <ul v-if="resultadosCUPS.length" class="hc-catalogo-lista">
                  <li v-for="item in resultadosCUPS" :key="item.codigo">
                    <button type="button" @click="seleccionarCUPS(item)">
                      {{ item.codigo }} — {{ item.descripcion }}
                    </button>
                  </li>
                </ul>
              </div>
              <div class="hc-campo">
                <label for="cups-cantidad">Cantidad</label>
                <input id="cups-cantidad" name="cantidad" type="number" min="1" class="form-control form-control-sm" v-model="cantidad" />
              </div>
              <div class="hc-campo">
                <label for="cups-frecuencia">Frecuencia (días)</label>
                <input id="cups-frecuencia" name="frecuencia" type="number" min="1" class="form-control form-control-sm" v-model="frecuencia" />
              </div>
              <button
                type="button"
                class="btn btn-warning btn-sm"
                @click="AddAntec('orden_medica', cupsSeleccionado, cantidad, frecuencia)"
                :disabled="!cupsSeleccionado"
              >
                Agregar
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
                  <button type="button" class="btn btn-outline-secondary btn-sm" aria-label="Quitar" @click="eliminarOrden(index)">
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

.hc-cups-controles {
  display: grid;
  gap: 0.3rem;
  align-items: start;
}

@container hc-bloque (inline-size >= 40rem) {
  .hc-cups-controles {
    grid-template-columns: minmax(0, 1.6fr) 6.5rem 8.5rem auto;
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

<!-- hc13_ordenmedica -->
