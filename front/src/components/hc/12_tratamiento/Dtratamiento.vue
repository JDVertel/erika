<script>
import {
    mapActions,
    mapGetters,
    mapState
} from "vuex";
export default {
    data() {
        return {
            planTratamiento: "",
            objetivos: "",
            busquedaCum: "",
            ArraySaveConsulta: {},
            /*  */
            idPaciente: "",
            idhc: "",
            bd: "hc12_tratamiento",
        };
    },

    mounted() {
        this.idPaciente = this.idpaciente;
        this.idhc = this.idfactura;
    },
    methods: {
        ...mapActions("hc", ["SaveDatos12"]),

        etiqueta(item) {
            return `${item.codigo} - ${item.descripcion}`;
        },
        agregarCum(item) {
            const linea = this.etiqueta(item);
            const actual = this.planTratamiento.trim();
            this.planTratamiento = actual ? `${actual}\n${linea}` : linea;
            this.busquedaCum = "";
        },
        elegirCum() {
            const texto = this.busquedaCum.trim().toLowerCase();
            const item = this.listaCums.find((entrada) => {
                const codigo = String(entrada.codigo || "").toLowerCase();
                return codigo === texto || this.etiqueta(entrada).toLowerCase() === texto;
            });
            if (item && this.etiqueta(item).toLowerCase() === texto) {
                this.agregarCum(item);
            }
        },
        async guardarInfo12() {
            this.ArraySaveConsulta = {
                planTratamiento: this.planTratamiento,
                objetivos: this.objetivos,
                idpaciente: this.StateNumRegHC.idpaciente,
                idprofesional: this.StateNumRegHC.idprofesional,
                idips: this.StateNumRegHC.idips,
                idhc: this.StateNumRegHC.idHC,
                fecha: this.StateNumRegHC.fecha,
                bd: this.bd,
            };
            this.SaveDatos12(this.ArraySaveConsulta);
        },
    },
    computed: {
        ...mapState("hc", ["StateNumRegHC", "Cums", "catalogoAviso"]),
        listaCums() {
            return Array.isArray(this.Cums) ? this.Cums : [];
        },
        resultadosCum() {
            const termino = this.busquedaCum.trim().toLowerCase();
            const coinciden = this.listaCums.filter((item) => {
                if (!termino) return true;
                return `${item.codigo || ""} ${item.descripcion || ""}`.toLowerCase().includes(termino);
            });
            return coinciden.slice(0, 40);
        },
        estadoCum() {
            const total = this.listaCums.length;
            if (!total) return this.catalogoAviso || "No hay CUMS cargados. Créalos en Configuración.";
            if (this.busquedaCum.trim() && !this.resultadosCum.length) return "Ningún CUMS coincide con esa búsqueda.";
            if (this.resultadosCum.length < total) return `Mostrando ${this.resultadosCum.length} de ${total} CUMS cargados en Configuración.`;
            return `${total} CUMS cargados desde Configuración.`;
        },
    },
};
</script>

<template>
<div class="accordion-item">
    <h2 class="accordion-header">
        <button class="accordion-button collapsed hc-seccion hc-seccion-tratamiento" type="button" data-bs-toggle="collapse" data-bs-target="#panelsStayOpen-collapse12" aria-expanded="false" aria-controls="panelsStayOpen-collapse12">
            Tratamiento
        </button>
    </h2>
    <div id="panelsStayOpen-collapse12" class="accordion-collapse collapse">
        <div class="accordion-body">
            <div class="mb-3 hc-cum">
                <label for="cum-buscar">Medicamento CUM</label>
                <input id="cum-buscar" name="cum" type="search" class="form-control form-control-sm" list="cums-opciones" v-model="busquedaCum" autocomplete="off" @change="elegirCum" />
                <datalist id="cums-opciones">
                    <option v-for="item in resultadosCum" :key="item.codigo" :value="etiqueta(item)"></option>
                </datalist>
                <p class="hc-cum-vacio">{{ estadoCum }}</p>
                <ul v-if="resultadosCum.length" class="hc-cum-lista">
                    <li v-for="item in resultadosCum" :key="item.codigo">
                        <button type="button" @click="agregarCum(item)">{{ item.codigo }} — {{ item.descripcion }}</button>
                    </li>
                </ul>
            </div>
            <div class="mb-3">
                <textarea class="form-control textarea" id="exampleFormControlTextarea1" rows="3" v-model="planTratamiento" placeholder="Describa el plan de tratamiento"></textarea>
            </div>
            <div class="mb-3">
                <textarea class="form-control textarea" id="exampleFormControlTextarea1" rows="3" v-model="objetivos" placeholder="Describa los objetivos del plan"></textarea>
            </div>
            <!--   <button class="btn btn-warning" @click="guardarInfo12">+ Guardar</button> -->
        </div>
    </div>
</div>
</template>

<style>
.hc-cum {
  display: grid;
  gap: 0.25rem;
}

.hc-cum label,
.hc-cum-vacio {
  font-size: 0.75rem;
}

.hc-cum-lista {
  max-block-size: 12rem;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, white);
  border-radius: 0.4rem;
  background: #fff;
}

.hc-cum-lista button {
  inline-size: 100%;
  min-block-size: 1.85rem;
  padding: 0.25rem 0.45rem;
  border: 0;
  background: transparent;
  text-align: start;
  font: inherit;
  font-size: 0.85rem;
}

.hc-cum-lista button:hover,
.hc-cum-lista button:focus-visible {
  background: color-mix(in srgb, var(--color-primario) 12%, white);
}
</style>

<!-- hc12_tratamiento -->
