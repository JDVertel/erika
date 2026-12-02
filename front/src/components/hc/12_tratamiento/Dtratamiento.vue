<script>
import { camposHc } from "@/hc/camposHc";
import {
    mapActions,
    mapGetters,
    mapState
} from "vuex";
export default {
    mixins: [camposHc],
    data() {
        return {
            planTratamiento: "",
            objetivos: "",
            busquedaCum: "",
            cumsElegidos: [],
            listaCumCompleta: false,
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
            if (!item || this.cumsElegidos.some((entrada) => entrada.codigo === item.codigo)) return;
            this.cumsElegidos = [...this.cumsElegidos, { codigo: item.codigo, descripcion: item.descripcion }];
            this.busquedaCum = "";
            this.listaCumCompleta = false;
        },
        abrirListaCum() {
            this.listaCumCompleta = true;
        },
        quitarCum(index) {
            this.cumsElegidos.splice(index, 1);
        },
        elegirCum() {
            const texto = this.busquedaCum.trim().toLowerCase();
            const item = this.disponiblesCum.find((entrada) => {
                const codigo = String(entrada.codigo || "").toLowerCase();
                return codigo === texto || this.etiqueta(entrada).toLowerCase() === texto;
            });
            if (item && this.etiqueta(item).toLowerCase() === texto) {
                this.agregarCum(item);
            }
        },
        async guardarInfo12() {
            const lineasCum = this.cumsElegidos.map((item) => this.etiqueta(item));
            const escritas = this.planTratamiento.split(/\n/).map((linea) => linea.trim()).filter(Boolean);
            const plan = [
                ...lineasCum,
                ...escritas.filter((linea) => !lineasCum.some((cum) => cum.toLowerCase() === linea.toLowerCase())),
            ].join("\n");
            this.ArraySaveConsulta = {
                planTratamiento: plan,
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
        disponiblesCum() {
            const usados = new Set(this.cumsElegidos.map((item) => String(item.codigo)));
            return this.listaCums.filter((item) => !usados.has(String(item.codigo || "")));
        },
        resultadosCum() {
            if (this.listaCumCompleta) return this.disponiblesCum;
            const termino = this.busquedaCum.trim().toLowerCase();
            if (termino.length < 3) return [];
            return this.disponiblesCum.filter((item) => `${item.codigo || ""} ${item.descripcion || ""}`.toLowerCase().includes(termino)).slice(0, 40);
        },
        estadoCum() {
            const termino = this.busquedaCum.trim();
            if (!this.listaCums.length) return this.catalogoAviso || "No hay CUMS cargados. Créalos en Configuración.";
            if (!this.disponiblesCum.length) return "Los CUMS de este catálogo ya están en el tratamiento.";
            if (termino.length >= 3 && !this.resultadosCum.length) return "Ningún CUMS disponible coincide.";
            return "";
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
        <div class="accordion-body hc-bloque">
            <div class="hc-cum">
                <label for="cum-buscar">Medicamento CUM</label>
                <input id="cum-buscar" name="cum" type="search" class="form-control form-control-sm" v-model="busquedaCum" autocomplete="off" @input="listaCumCompleta = false" @change="elegirCum" @keydown.down.prevent="abrirListaCum" />
                <p v-if="estadoCum" class="hc-cum-vacio">{{ estadoCum }}</p>
                <ul v-if="resultadosCum.length" class="hc-cum-lista">
                    <li v-for="item in resultadosCum" :key="item.codigo">
                        <button type="button" @click="agregarCum(item)">{{ item.codigo }} — {{ item.descripcion }}</button>
                    </li>
                </ul>
            </div>
            <div class="table-shell" tabindex="0" role="region" aria-labelledby="cums-agregados">
                <table>
                    <caption id="cums-agregados">CUM agregados</caption>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descripción</th>
                            <th>Opciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="!cumsElegidos.length">
                            <td colspan="3">Todavía no hay CUM en el tratamiento.</td>
                        </tr>
                        <tr v-for="(item, index) in cumsElegidos" :key="`${item.codigo}-${index}`">
                            <th>{{ item.codigo }}</th>
                            <td>{{ item.descripcion }}</td>
                            <td>
                                <button type="button" class="btn btn-outline-secondary btn-sm" @click="quitarCum(index)">Quitar</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div class="hc-campo">
                <label for="plan-tratamiento">Plan de tratamiento</label>
                <textarea id="plan-tratamiento" name="plan" class="form-control" rows="3" v-model="planTratamiento"></textarea>
            </div>
            <div class="hc-campo">
                <label for="objetivos-tratamiento">Objetivos</label>
                <textarea id="objetivos-tratamiento" name="objetivos" class="form-control" rows="3" v-model="objetivos"></textarea>
            </div>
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
}

.hc-campo label {
  font-size: 0.75rem;
}

.hc-cum {
  display: grid;
  gap: 0.25rem;
  position: relative;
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
