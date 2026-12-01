<script>
import HCdetallada from "./h_clinica.vue";
import localApi from "@/api/localApi";
import { getCachedUserProfile } from "@/security/accessControl";
import { instantaneaProfesional, instantaneaUsuario, nombrePersona } from "./personas";

import {
    mapState,
    mapActions
} from "vuex";

function fechaLocal() {
    const ahora = new Date();
    const mes = String(ahora.getMonth() + 1).padStart(2, "0");
    const dia = String(ahora.getDate()).padStart(2, "0");
    return `${ahora.getFullYear()}-${mes}-${dia}`;
}

export default {
    data: () => ({
        idpaciente: "",
        idips: "",
        idprofesional: "",
        tipoC: "",
        profesionales: [],
        paciente: null,
        aviso: "",
    }),

    components: {
        C_Hc: HCdetallada,
    },
    async mounted() {
        this.idpaciente = this.$route.params.idpaciente;
        this.idips = this.$route.params.idips;
        this.idprofesional = this.$route.params.idprofesional;
        this.tipoC = this.$route.params.tipoC;
        await this.cargarContexto();
    },
    methods: {
        ...mapActions("hc", ["SaveHCcabecera","loadCIE10","loadCUPS","loadCUMS"]),
        nombrePersona,

        async cargarContexto() {
            const [{ data: profesionales }, { data: pacientes }] = await Promise.all([
                localApi.get("/profesionales.json"),
                localApi.get("/pacientes.json", {
                    params: { orderBy: '"numdoc"', equalTo: `"${this.idpaciente}"` },
                }),
            ]);
            this.profesionales = Object.values(profesionales || {});
            this.paciente = Object.values(pacientes || {})[0] || null;
            const pedido = String(this.idprofesional || "");
            const coincide = this.profesionales.find((persona) => String(persona.id) === pedido);
            const perfil = getCachedUserProfile() || {};
            const propio = this.profesionales.find((persona) => String(persona.id) === String(perfil.uid || perfil.id || ""));
            if (coincide) {
                this.idprofesional = coincide.id;
            } else if (propio) {
                this.idprofesional = propio.id;
            } else if (this.profesionales.length === 1) {
                this.idprofesional = this.profesionales[0].id;
            } else {
                this.idprofesional = "";
            }
        },

        async crearNuevoRegistro() {
            const profesional = this.profesionales.find((persona) => String(persona.id) === String(this.idprofesional));
            if (!profesional) {
                this.aviso = "Selecciona el profesional que atiende esta historia.";
                return;
            }
            this.aviso = "";
            let firma = profesional.firma || "";
            try {
                const { data } = await localApi.get(`/profesionales/${profesional.id}.json`);
                firma = data?.firma || firma;
            } catch (error) {
                firma = profesional.firma || "";
            }
            const perfil = getCachedUserProfile() || {};
            this.SaveHCcabecera({
                idpaciente: this.idpaciente,
                idprofesional: profesional.id,
                idips: this.idips || perfil.id_ips || "1",
                tipoC: this.tipoC || "",
                fecha: fechaLocal(),
                profesional: instantaneaProfesional({ ...profesional, firma }),
                usuario: instantaneaUsuario(perfil),
            });
        },

    },
    computed: {
        ...mapState("hc", ["StateNumRegHC"]),

        idfactura() {
            const reg = this.StateNumRegHC;
            if (!reg) return null;
            if (Array.isArray(reg)) {
                return reg.length > 0 && reg[0] && reg[0].idHC ? reg[0].idHC : null;
            }
            return reg.idHC ? reg.idHC : null;
        },
        perfilUsuario() {
            return getCachedUserProfile() || {};
        },
        profesionalElegido() {
            return this.profesionales.find((persona) => String(persona.id) === String(this.idprofesional)) || null;
        },
        nombreUsuario() {
            return nombrePersona(this.perfilUsuario) || this.perfilUsuario.email || "Sin usuario";
        },
    },

    created() {
        this.loadCIE10();
        this.loadCUPS();
        this.loadCUMS();
    },
};
</script>

<template>
<div>
    <div class="container-fluid Cont_hc">
        <div class="container-fluid">
            <h6 class="display-6">Registrar actividades realizadas al paciente</h6>
            <p v-if="idfactura">Historia {{ idfactura }}</p>

            <div class="row">
                <div class="col-12 col-md-2 relleno1">
                    <h5 id="hc-atencion-titulo">Datos de la Atencion</h5>
                </div>
                <div class="col-6 col-md-2"><strong>Ips:</strong> {{ idips }}</div>
                <div class="col-6 col-md-2"><strong>Usuario:</strong> {{ nombreUsuario }}</div>
                <div class="col-6 col-md-2">
                    <strong>Profesional:</strong> {{ nombrePersona(profesionalElegido) || "Sin profesional" }}
                </div>
                <div class="col-6 col-md-2"><strong>Registro:</strong> {{ profesionalElegido?.tarjeta_profesional || profesionalElegido?.reg_medico || "Sin registro" }}</div>
                <div class="col-6 col-md-2"><strong>Tipo cita:</strong> {{ tipoC }}</div>
            </div>
            <hr />
            <div class="row">
                <div class="col-12 col-md-2 relleno1">
                    <h5>Datos Personales</h5>
                </div>

                <div class="col-6 col-md-2"><strong>Nombres:</strong> {{ [paciente?.name1, paciente?.name2].filter(Boolean).join(" ") }}</div>
                <div class="col-6 col-md-2">
                    <strong>Apellidos:</strong> {{ [paciente?.apell1, paciente?.apell2].filter(Boolean).join(" ") }}
                </div>

                <div class="col-6 col-md-2"><strong>Documento:</strong> {{ paciente?.numdoc || idpaciente }}</div>
                <div class="col-3 col-md-1"><strong>Sexo:</strong> {{ paciente?.sexo || "" }}</div>
                <div class="col-6 col-md-2"><strong>Nacimiento:</strong> {{ paciente?.fnacimiento || "" }}</div>
            </div>
        </div>
        <br />
        <form class="hc-profesional" aria-labelledby="hc-atencion-titulo" @submit.prevent="crearNuevoRegistro" v-if="!StateNumRegHC">
            <label for="hc-profesional">Profesional <span aria-hidden="true">*</span></label>
            <select id="hc-profesional" name="profesional" v-model="idprofesional" required>
                <option value="" disabled>Selecciona el profesional</option>
                <option v-for="persona in profesionales" :key="persona.id" :value="persona.id">{{ nombrePersona(persona) }}</option>
            </select>
            <p v-if="aviso">{{ aviso }}</p>
            <button class="btn btn-primary" type="submit">+ Crear nuevo registro en la Historia Clinica</button>
        </form>

        <br />
        <div class="container-fluid" v-if="idpaciente && idprofesional && idips && this.StateNumRegHC">
            <C_Hc />
        </div>
    </div>
</div>
</template>

<style scoped>
.Cont_hc,
.Cont_hc :is(h1, h2, h3, h4, h5, h6, p, th, td, button, input, select, textarea, label) {
    font-family: var(--fuente-ui);
}

.hc-profesional {
    display: grid;
    gap: 0.35rem;
    justify-items: start;
    margin: 0.8rem 0 1rem;
}

.hc-profesional label {
    font-weight: 700;
}

.hc-profesional select {
    min-width: min(100%, 22rem);
}
</style>

<!-- hc00_detalle -->
