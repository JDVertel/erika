<script>
import registroPaciente from "@/components/usuarios/registro.vue";

import {
    mapActions,
    mapState,
    mapGetters
} from "vuex";
import moment from "moment";
import { getCachedUserProfile } from "@/security/accessControl";
export default {
    data: () => ({
        //Auth
        //parametros de consulta de paciente
        B_tipodoc: "",
        B_numdoc: "",
        id: "",
        //formulario de reservas---
        t_reserva: "",
        p_reserva: "",
        f_reserva: "",
        profactivos: "",

        //-----------------------------
        //  list  -  parametro - valor
        //parametros de consulta pacientes
        paramsPaciente: [],
        //parametros para buscar citas por fechas
        paramsFechasCitas: [],
        //--------------agendamiento
        fechasActivas: "",
        //----------------parametros para guardar citas
        params_GuardarFechaCita: [],
        //---variables de fecha
        paramsDelCitas: [],
        listahora: null,
        //---parametros consulta de tabla de citas del dia seleccionado
        params_citasDia: [],
        ListaCitasDia: [],
        desord_ListaCitasDia: [],
        paramsClear: [],
        //aray de parametros de contedo de citas
        paramsCountAgenda: [],
        // adicionar usuario
        name1: "",
        name2: "",
        apell1: "",
        apell2: "",
        celular: "",
        email: "",
        dir: "",
        fnacimiento: "",
        sexo: "",
        paramsGuardarPaciente: [],
        paramsClosetModalPac: [],
        paramsCitasPaciente: [],
        citaspaciente: [],
        idpaciente: "",
        valorSeleccionadoSelect: "",
        btnagendar: false,
        id_agenda: "",
        idprof_agenda: "",
        clase_agenda: "",
        fecha_agenda: "",
        avisoReserva: "",
        buscandoPaciente: false,
        registrandoPaciente: false,
        guardandoCita: false,
        nuevoAgendamiento: false,
        dataagenda_fisioterapias: [],
        dataagenda_consultas: [],
        dataagenda_clases: [],

    }),

    /* --------------------------------------------------------------------------- */

    components: {
        registroPaciente,
    },

    /* ------------------------------------------------------------------------ */

    methods: {
        marcarTipo(evento) {
            const campo = evento.target;
            const invalido = campo.matches(":user-invalid");
            campo.setAttribute("aria-invalid", invalido ? "true" : "false");
            if (invalido) {
                campo.setAttribute("aria-describedby", "reserva-tipo-error");
            } else {
                campo.removeAttribute("aria-describedby");
            }
        },
        ...mapActions("Agendas", [
            "getDatabyParam",
            "getDataByRangoSuperior",
            "getDataUsersbyParam",
            "NewgetDataUsersbyParam",
            "createEntradaCitaNueva",
            "getDatarCitasFecha",
            "DeleteItem",
            "clearDataStoreA",
            "clearStorePaciente",
            "createEntradanewPaciente",
            "ClosetModalNewPaciente",
            "getCountDatabyParam",
        ]),
        ...mapActions("users", [
            "loadUsers",
        ]),

        /* ---------PACIENTES--------------------------------------------------------------------------- */

        async BTN_Buscar_paciente() {
            if (this.buscandoPaciente) return;
            this.buscandoPaciente = true;
            this.avisoReserva = "";
            this.idpaciente = this.B_tipodoc + this.B_numdoc;
            this.paramsPaciente = [{
                bd: "pacientes",
                parametro: "numdoc",
                valor: this.idpaciente,
                rta: "setStatePaciente",
            }, ];
            try {
                await this.getDataUsersbyParam(this.paramsPaciente);
                await this.GetAllcitasToPaciente();
                await this.$nextTick();
                const destino = Number(this.existepaciente) === 1 ? this.$refs.pasoCita : this.$refs.resultadoCliente;
                destino?.focus();
            } catch (error) {
                this.avisoReserva = "No se pudo consultar el paciente. Entra de nuevo e inténtalo.";
            } finally {
                this.buscandoPaciente = false;
            }
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async BTN_registar_Paciente() {
            if (this.registrandoPaciente) return;
            this.registrandoPaciente = true;
            this.idpaciente = this.B_tipodoc + this.B_numdoc;
            this.paramsGuardarPaciente = [{
                numdoc: this.idpaciente,
                tipo_documento: this.B_tipodoc,
                name1: this.name1,
                name2: this.name2,
                apell1: this.apell1,
                apell2: this.apell2,
                celular: this.celular,
                email: this.email,
                dir: this.dir,
                fnacimiento: this.fnacimiento,
                sexo: this.sexo,
                bd: "pacientes",
            }, ];
            try {
                await this.createEntradanewPaciente(this.paramsGuardarPaciente[0]);
                await this.BTN_Buscar_paciente();
            } finally {
                this.registrandoPaciente = false;
            }
        },

        /* ----------------PROFESIONALES------------------------------------------------------------------- */

        nombreProfesional(dataID) {
            if (!dataID || !this.dataprofesionales || this.dataprofesionales.length === 0) {
                return "Profesional no disponible";
            }
            const nombreProf = this.dataprofesionales.filter((prof) => prof.id == dataID);
            const resp = nombreProf[0];
            if (!resp || !resp.name1) {
                return "Profesional no encontrado";
            }
            const nameprofesional = `${resp.name1} ${resp.apell1 || ""}`;
            return nameprofesional;
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        BTN_Reservar_BuscarProfesionales() {
            this.btnagendar = true;
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async GetAllProfesionalesToIPS() {
            // Cargar profesionales del módulo usuarios (nueva fuente)
            await this.loadUsers();
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        filtarProf() {
            this.profactivos = this.dataprofesionales.filter(
                (profesional) => profesional.tipo == this.t_reserva
            );
            console.log("filtrado de profesionales", this.profactivos);
        },

        /* AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  AGENDAS  */

        filtrarFechasByProf() {
            console.log(" datos agendas cargados", this.dataAgendas);

            this.fechasActivas = this.dataAgendas.filter(
                (registro) =>
                registro.id_profesional === this.p_reserva && registro.clase === this.t_reserva
            );
            console.log("Fechas del profesional activas:", this.fechasActivas[0]);
            this.desord_ListaCitasDia = [];
            this.f_reserva = "";
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        Get_Agendamiento_pacientes_fecha() {
            this.paramsFechasCitas = [{
                bd: "agendas",
                parametro: "fecha",
                valor: this.diaformatedfecha,
                rta: "setStateAgendas",
            }, ];
            this.getDataByRangoSuperior(this.paramsFechasCitas);
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        form_nuevoAgendamiento() {
            this.nuevoAgendamiento = !this.nuevoAgendamiento;
            console.log("mostrando form");
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        verListadoReservasByIdAgenda(agenda) {
            this.id_agenda = agenda.id;
            this.clase_agenda = agenda.clase;
            this.fecha_agenda = agenda.fecha;
            this.idprof_agenda = agenda.id_profesional;
            this.VerListadoCitasAsignadasNew(agenda.id);
        },

        /*  CITAS CITAS   CITAS CITAS   CITAS CITAS   CITAS CITAS   CITAS CITAS   CITAS CITAS   CITAS CITAS  */

        filtrarcitasPaciente_reservadas() {
            console.log("ejecutando filtrocitaspaciente");
            this.citaspaciente = this.dataAllCitas.filter(
                (reg) => reg.numdoc == this.idpaciente
            );
            console.log("citas del paciente ", this.citaspaciente);
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async BTN_eliminar_ItemCita(id) {
            this.paramsDelCitas = [{
                id: id,
                bd: "citas",
            }, ];
            await this.DeleteItem(this.paramsDelCitas[0]);
            this.GetAllcitasToPaciente();
            this.Get_Citas_pacientes_fecha();
            this.getDataUsersbyParam(this.paramsPaciente);
            this.GetAllcitasToPaciente();
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async VerListadoCitasAsignadas() {
            this.params_citasDia = [{
                bd: "citas",
                parametro: "id_agenda",
                valor: this.f_reserva,
                rta: "setStateCitas",
            }, ];
            this.desord_ListaCitasDia = await this.getDatabyParam(this.params_citasDia);
            //ordenamos la cita por hora computado
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async VerListadoCitasAsignadasNew(fechaID) {
            this.params_citasDia = [{
                bd: "citas",
                parametro: "id_agenda",
                valor: fechaID,
                rta: "setStateCitas",
            }, ];
            this.desord_ListaCitasDia = await this.getDatabyParam(this.params_citasDia);
            //ordenamos la cita por hora computado
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        async BTN_Guardar_cita() {
            if (this.guardandoCita || !this.datapaciente?.[0]) return;
            this.guardandoCita = true;
            this.btnagendar = false;

            this.params_GuardarFechaCita = [{
                paciente: this.datapaciente[0].name1 + " " + this.datapaciente[0].apell1,
                numdoc: this.datapaciente[0].numdoc,
                telpaciente: this.datapaciente[0].celular,
                estado: "0",
                hora: this.listahora,
                id_agenda: this.id_agenda, //FALTA
                tipo: this.clase_agenda, //FALTA
                fecha: this.fecha_agenda, //FALTA
                idprofesional: this.idprof_agenda, //FALTA
                bd: "citas",
            }, ];

            try {
                await this.createEntradaCitaNueva(this.params_GuardarFechaCita[0]);
                this.listahora = "";
                await this.GetAllcitasToPaciente();
                this.VerListadoCitasAsignadas();
                this.Get_Citas_pacientes_fecha();
            } finally {
                this.guardandoCita = false;
            }
        },
        abrirReserva() {
            this.vaciarformbpaciente();
            this.listahora = "";
            this.$nextTick(() => {
                const dialog = this.$refs.reservaDialog;
                if (dialog && !dialog.open) dialog.showModal();
            });
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */

        async GetAllcitasToPaciente() {
            console.log("ejecutando buscarallcitas pacientes");
            this.paramsCitasPaciente = [{
                bd: "citas",
                parametro1: "fecha",
                valor1: this.diaformatedfecha,
                rta: "setStateAllCitas",
            }, ];

            await this.NewgetDataUsersbyParam(this.paramsCitasPaciente);
            this.filtrarcitasPaciente_reservadas();
            this.VerListadoCitasAsignadas();
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        Get_Citas_pacientes_fecha() {
            this.paramsFechasCitas = [{
                bd: "citas",
                parametro: "fecha",
                valor: this.diaformatedfecha,
                rta: "setStateAllCitas",
            }, ];
            this.getDataByRangoSuperior(this.paramsFechasCitas);
        },
        /* +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */
        contarCitas(data) {
            let cantcitas = this.dataAllCitas.filter((cita) => cita.id_agenda == data);
            let cantidad = cantcitas.length;
            return cantidad;
        },

        /* ------------------SISTEMAS---------------------------------------------------------------------------- */
        capturalabeldeselect() {
            const selectElement = document.getElementById("miSelect");
            if (selectElement && selectElement.options && selectElement.selectedIndex >= 0) {
                this.valorSeleccionadoSelect =
                    selectElement.options[selectElement.selectedIndex].textContent;
            }
        },

        DeleteStore() {
            this.paramsClear[{
                ruta: "DeleteStoreM",
            }];
            this.clearDataStoreA(this.paramsClear);
        },
        /*  */
        vaciarcamposReservas() {
            this.f_reserva = "";
            this.p_reserva = "";
            this.t_reserva = "";
            this.listahora = "";
            console.log("vaciando de campos del formulario de reservas");
        },
        /*  */
        vaciarformbpaciente() {
            this.B_tipodoc = "";
            this.B_numdoc = "";
            // No se puede modificar existepaciente directamente, es una propiedad computada
            this.citaspaciente = [];
            /* this.vaciar_store_dataallcitaspaciente(); */
            this.clearStorePaciente();
        },
        cerrarmodal() {
            this.vaciarformbpaciente();
            this.vaciarcamposReservas();
        },

    },
    /* ==================================================================================== */
    computed: {
        ...mapState("Agendas", [
            "datapaciente",
            "existepaciente",
            "dataCitas",
            "dataAgendas",
            "dataAllCitasPaciente",
            "dataAllCitas",
        ]),
        ...mapState("users", ["users"]),
        ...mapGetters("users", ["getProfessionalsByIps"]),

        perfilLogueado() {
            return getCachedUserProfile() || {};
        },

        id_ips() {
            return this.perfilLogueado.id_ips || "1";
        },

        id_user() {
            return this.perfilLogueado.uid || "";
        },

        dataprofesionales() {
            return this.getProfessionalsByIps(this.id_ips);
        },

        existeprofesionales() {
            return this.dataprofesionales.length;
        },

        sortedListaCitasDia() {
            return this.desord_ListaCitasDia.sort((a, b) => {
                const hourA = a.hora.split(":")[0];
                const hourB = b.hora.split(":")[0];
                return hourA - hourB;
            });
        },

        BuscarP_isButtonDisabled() {
            return !this.B_tipodoc || !this.B_numdoc;
        },

        GuardarR_isButtonDisabled() {
            return !this.t_reserva || !this.p_reserva || !this.listahora || !this.f_reserva;
        },

        Guardar_p_isButtonDisabled() {
            return (
                !this.name1 ||
                !this.apell1 ||
                !this.celular ||
                !this.fnacimiento ||
                !this.sexo ||
                !this.B_tipodoc ||
                !this.B_numdoc
            );
        },

        /*  */
        formattedDate() {
            return moment(this.fecha_agenda).format("YYYY-MM-DD");
        },

        diaformatedfecha() {
            return moment(new Date()).format("YYYY-MM-DD");
        },
        /* Fecha a Dia de semana */

        filtrado_fisio() {
            let rta = this.dataAgendas.filter((reg) => reg.clase == 'fisioterapia');
            return rta
        },

        filtrado_consultas() {
            let rta = this.dataAgendas.filter((reg) => reg.clase == 'consulta');
            return rta
        },

        filtrado_clases() {
            let rta = this.dataAgendas.filter((reg) => reg.clase == 'clases');
            return rta
        },

        /*         async filtrarDataTipoAgendas() {
                    try {
                        // Suponiendo que dataagenda proviene de una función asíncrona
                        const dataagenda = await obtenerDataAgenda(); // Reemplaza con la función real que obtiene los datos

                        this.dataagenda_clases = dataagenda.filter(tipo => tipo.tipo === "clases");
                        this.dataagenda_fisioterapias = dataagenda.filter(tipo => tipo.tipo === "fisioterapia");
                        this.dataagenda_consultas = dataagenda.filter(tipo => tipo.tipo === "consulta");
                        console.log(this.dataagenda_clases);
                        console.log(this.dataagenda_consultas);
                        console.log(this.dataagenda_fisioterapias);
                    } catch (error) {
                        console.error("Error al filtrar datos:", error);
                    }
                } */
    },
    /* ------------------------------------------------------------------------ */

    created() {
        this.DeleteStore();
        this.GetAllProfesionalesToIPS();
        this.Get_Agendamiento_pacientes_fecha();
        this.Get_Citas_pacientes_fecha();

    },
};
</script>

<template>
<div>
    <!--  -------------------------------------------->
    <!--     datos del store auth
    <hr>
    {{ user }}
    <hr>

    <hr>
    id_ips :{{ id_ips }} - id_user: {{ id_user }}- rol: {{ rol }}- info:{{ info }}
    <hr>

    <hr> -->

    <!-- ------------------------------------ -->

    <div class="container">
        <h3>RESERVAR CITAS</h3>
        <p>
            Seleccione la agenda para ver la informacion detallada y reservar sobre el dia
            seleccionado
        </p>
        <!--  -->

        <ul class="nav nav-tabs" id="myTab" role="tablist">
            <li class="nav-item" role="presentation">
                <button class="nav-link active" id="home-tab" data-bs-toggle="tab" data-bs-target="#home-tab-pane" type="button" role="tab" aria-controls="home-tab-pane" aria-selected="true" @click="verListadoReservasByIdAgenda('0')">
                    Fisioterapias
                </button>
            </li>
            <li class="nav-item" role="presentation">
                <button class="nav-link" id="profile-tab" data-bs-toggle="tab" data-bs-target="#profile-tab-pane" type="button" role="tab" aria-controls="profile-tab-pane" aria-selected="false" @click="verListadoReservasByIdAgenda('0')">
                    Consultas
                </button>
            </li>
            <li class="nav-item" role="presentation">
                <button class="nav-link" id="contact-tab" data-bs-toggle="tab" data-bs-target="#contact-tab-pane" type="button" role="tab" aria-controls="contact-tab-pane" aria-selected="false" @click="verListadoReservasByIdAgenda('0')">
                    Clases
                </button>
            </li>
        </ul>
        <div class="tab-content" id="myTabContent">
            <div class="tab-pane fade show active" id="home-tab-pane" role="tabpanel" aria-labelledby="home-tab" tabindex="0">
                <br />
                <div class="row">
                    <div class="col-4 col-md-2 mb-3" v-for="reg in filtrado_fisio" :key="reg.id">
                        <div class="card">
                            <button type="button" class="btn btn-sm" :class="{
                    'btn-primary': reg.clase === 'clases',
                    'btn-success': reg.clase === 'fisioterapia',
                    'btn-warning': reg.clase === 'consulta',
                  }" @click="verListadoReservasByIdAgenda(reg)">
                                <hr>
                                <h5>{{ reg.clase }}</h5>
                                <hr>
                                {{ reg.fecha }}
                                <hr />
                                {{ nombreProfesional(reg.id_profesional) }}

                                <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" v-if="contarCitas(reg.id)">
                                    {{ contarCitas(reg.id) }}
                                    <span class="visually-hidden">Agendados</span>
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="tab-pane fade" id="profile-tab-pane" role="tabpanel" aria-labelledby="profile-tab" tabindex="0">
                <br />
                <div class="row">
                    <div class="col-4 col-md-2 mb-3" v-for="reg in filtrado_consultas" :key="reg.id">
                        <div class="card">
                            <button type="button" class="btn btn-sm" :class="{
                    'btn-primary': reg.clase === 'clases',
                    'btn-success': reg.clase === 'fisioterapia',
                    'btn-warning': reg.clase === 'consulta',
                  }" @click="verListadoReservasByIdAgenda(reg)">
                                <h5>{{ reg.clase }}</h5>
                                <hr>
                                {{ reg.fecha }}
                                <hr>
                                {{ nombreProfesional(reg.id_profesional) }}

                                <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" v-if="contarCitas(reg.id)">
                                    {{ contarCitas(reg.id) }}
                                    <span class="visually-hidden">Agendados</span>
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="tab-pane fade" id="contact-tab-pane" role="tabpanel" aria-labelledby="contact-tab" tabindex="0">
                <br />
                <div class="row">
                    <div class="col-4 col-md-2 mb-3" v-for="reg in filtrado_clases" :key="reg.id">
                        <div class="card">
                            <button type="button" class="btn btn-sm" :class="{
                    'btn-primary': reg.clase === 'clases',
                    'btn-success': reg.clase === 'fisioterapia',
                    'btn-warning': reg.clase === 'consulta',
                  }" @click="verListadoReservasByIdAgenda(reg)">
                                <h5>{{ reg.clase }}</h5>
                                <hr />
                                {{ reg.fecha }}
                                <hr />
                                {{ nombreProfesional(reg.id_profesional) }}
                                <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" v-if="contarCitas(reg.id)">
                                    {{ contarCitas(reg.id) }}
                                    <span class="visually-hidden">Agendados</span>
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!--  -->

        <!--  -->
    </div>

    <br />

    <div class="container">
        <div v-if="sortedListaCitasDia.length > 0">
            <h5>Detalle de Agenda Seleccionada</h5>
        </div>
        <div v-else>
            <h5>Sin registros para mostrar...</h5>
        </div>

        <ol class="list-group list-group" v-for="cita in this.sortedListaCitasDia" :key="cita.id">
            <li class="list-group-item d-flex justify-content-between align-items-start">
                <div class="ms-2 me-auto">
                    <div class="fw-bold">{{ cita.tipo }} / {{ cita.paciente }}</div>
                    {{ cita.telpaciente }}
                </div>

                <span>
                    <strong>{{ cita.hora }}</strong>
                </span>
            </li>

        </ol>
        <br />
        <button type="button" class="btn btn-primary reserva-abrir" v-if="clase_agenda" @click="abrirReserva">
            Reservar o cancelar · {{ clase_agenda }} ({{ fecha_agenda }})
        </button>

        <dialog ref="reservaDialog" class="reserva-dialog" aria-labelledby="reserva-dialog-titulo" aria-describedby="reserva-dialog-contexto" @close="cerrarmodal">
            <header class="reserva-cabecera">
                <div>
                    <h1 id="reserva-dialog-titulo">Reserva o cancelación</h1>
                    <p id="reserva-dialog-contexto">{{ [clase_agenda, fecha_agenda, idprof_agenda ? nombreProfesional(idprof_agenda) : ""].filter(Boolean).join(" · ") }}</p>
                </div>
                <form method="dialog">
                    <button type="submit">Cerrar</button>
                </form>
            </header>
            <div class="reserva-cuerpo">
                <ol class="reserva-pasos">
                    <li :aria-current="Number(existepaciente) === 1 ? null : 'step'">Paciente</li>
                    <li :aria-current="Number(existepaciente) === 1 ? 'step' : null">Cita</li>
                </ol>

                <section class="reserva-bloque" aria-labelledby="reserva-paciente-titulo">
                    <h2 id="reserva-paciente-titulo">Paciente</h2>
                    <search aria-labelledby="reserva-paciente-titulo">
                        <form class="reserva-buscar" aria-labelledby="reserva-paciente-titulo" @submit.prevent="BTN_Buscar_paciente">
                            <div class="reserva-campo">
                                <label for="reserva-tipo">Tipo de documento <span aria-hidden="true">*</span></label>
                                <select id="reserva-tipo" name="tipo_documento" v-model="B_tipodoc" required aria-invalid="false" @change="marcarTipo" @invalid="marcarTipo">
                                    <option value="" disabled>Selecciona</option>
                                    <option value="CC">CC</option>
                                    <option value="TI">TI</option>
                                    <option value="CE">CE</option>
                                    <option value="PA">PAS</option>
                                </select>
                                <p id="reserva-tipo-error" class="reserva-error">Elige el tipo de documento.</p>
                            </div>
                            <div class="reserva-campo">
                                <label for="reserva-numdoc">Número <span aria-hidden="true">*</span></label>
                                <input id="reserva-numdoc" name="numdoc" type="text" inputmode="numeric" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" v-model="B_numdoc" required autofocus>
                            </div>
                            <button type="submit" :disabled="buscandoPaciente">{{ buscandoPaciente ? "Buscando..." : "Buscar paciente" }}</button>
                        </form>
                    </search>
                    <p v-if="avisoReserva" class="reserva-aviso" role="status">{{ avisoReserva }}</p>

                    <form v-if="Number(existepaciente) === 2" class="reserva-crear" @submit.prevent="BTN_registar_Paciente">
                        <h3 id="reserva-resultado" ref="resultadoCliente" tabindex="-1">Paciente no encontrado</h3>
                        <p>Regístralo para poder reservar la cita.</p>
                        <div class="reserva-crear-campos">
                            <div class="reserva-campo"><label for="reserva-nombre1">Primer nombre <span aria-hidden="true">*</span></label><input id="reserva-nombre1" name="nombre" type="text" autocomplete="given-name" enterkeyhint="next" v-model="name1" required></div>
                            <div class="reserva-campo"><label for="reserva-nombre2">Segundo nombre</label><input id="reserva-nombre2" name="segundo_nombre" type="text" autocomplete="additional-name" enterkeyhint="next" v-model="name2"></div>
                            <div class="reserva-campo"><label for="reserva-apellido1">Primer apellido <span aria-hidden="true">*</span></label><input id="reserva-apellido1" name="apellido" type="text" autocomplete="family-name" enterkeyhint="next" v-model="apell1" required></div>
                            <div class="reserva-campo"><label for="reserva-apellido2">Segundo apellido</label><input id="reserva-apellido2" name="segundo_apellido" type="text" autocomplete="family-name" enterkeyhint="next" v-model="apell2"></div>
                            <div class="reserva-campo"><label for="reserva-celular">Celular <span aria-hidden="true">*</span></label><input id="reserva-celular" name="celular" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" v-model="celular" required></div>
                            <div class="reserva-campo"><label for="reserva-correo">Correo</label><input id="reserva-correo" name="email" type="email" inputmode="email" autocomplete="email" enterkeyhint="next" v-model="email"></div>
                            <div class="reserva-campo reserva-campo-ancho"><label for="reserva-direccion">Dirección</label><input id="reserva-direccion" name="direccion" type="text" autocomplete="street-address" enterkeyhint="next" v-model="dir"></div>
                            <fieldset class="reserva-opciones">
                                <legend>Sexo <span aria-hidden="true">*</span></legend>
                                <span class="reserva-opcion"><input id="reserva-femenino" type="radio" name="sexo" value="Femenino" v-model="sexo" required><label for="reserva-femenino">Femenino</label></span>
                                <span class="reserva-opcion"><input id="reserva-masculino" type="radio" name="sexo" value="Masculino" v-model="sexo"><label for="reserva-masculino">Masculino</label></span>
                            </fieldset>
                            <div class="reserva-campo"><label for="reserva-nacimiento">Fecha de nacimiento <span aria-hidden="true">*</span></label><input id="reserva-nacimiento" name="nacimiento" type="date" autocomplete="bday" enterkeyhint="done" v-model="fnacimiento" required></div>
                        </div>
                        <div class="reserva-acciones">
                            <button type="button" @click="vaciarformbpaciente()">Volver a la consulta</button>
                            <button type="submit" :disabled="registrandoPaciente">{{ registrandoPaciente ? "Registrando..." : "Registrar paciente" }}</button>
                        </div>
                    </form>
                </section>

                <section v-if="Number(existepaciente) === 1" class="reserva-bloque" aria-labelledby="reserva-cita-titulo">
                    <h2 id="reserva-cita-titulo" ref="pasoCita" tabindex="-1">Cita</h2>
                    <div class="reserva-hallado">
                        <form class="reserva-hora" @submit.prevent="BTN_Guardar_cita">
                            <p v-for="pac in datapaciente" :key="pac.id" class="reserva-paciente">
                                <strong>{{ pac.name1 }} {{ pac.apell1 }}</strong>
                                <span>{{ pac.numdoc }}</span>
                            </p>
                            <div class="reserva-campo">
                                <label for="reserva-hora">Hora <span aria-hidden="true">*</span></label>
                                <input id="reserva-hora" name="hora" type="time" v-model="listahora" required>
                            </div>
                            <button type="submit" :disabled="guardandoCita">{{ guardandoCita ? "Guardando..." : "Guardar cita" }}</button>
                        </form>
                        <div class="reserva-marco" tabindex="0" role="region" aria-labelledby="reserva-citas-caption">
                            <table class="reserva-tabla">
                                <caption id="reserva-citas-caption">Citas vigentes del paciente</caption>
                                <thead>
                                    <tr>
                                        <th>Fecha</th>
                                        <th>Hora</th>
                                        <th>Tipo</th>
                                        <th>Profesional</th>
                                        <th>Cancelar</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="cita in citaspaciente" :key="cita.id">
                                        <th scope="row">{{ cita.fecha }}</th>
                                        <td>{{ cita.hora }}</td>
                                        <td>{{ cita.tipo }}</td>
                                        <td>{{ nombreProfesional(cita.idprofesional) }}</td>
                                        <td>
                                            <button type="button" @click="BTN_eliminar_ItemCita(cita.id)">Cancelar cita</button>
                                        </td>
                                    </tr>
                                    <tr v-if="!citaspaciente.length">
                                        <td colspan="5">Este paciente no tiene citas vigentes.</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </div>
        </dialog>

        <!--  -->
    </div>
    <br />

    <div class="container home">
        <router-link to="/">Home</router-link>
    </div>
</div>
</template>

<style>
.reserva-abrir {
  min-block-size: 1.85rem;
  margin-block: 0.45rem 0.7rem;
  font-size: 0.85rem;
}

.reserva-dialog {
  inline-size: min(44rem, calc(100vw - 1.5rem));
  max-block-size: calc(100dvh - 1.5rem);
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 0.85rem;
  background: var(--color-superficie);
  color: var(--color-texto);
  font-family: var(--fuente-ui);
  box-shadow: 0 1.2rem 3rem rgb(16 40 32 / 0.28);
  overscroll-behavior: contain;
}

.reserva-dialog[open] {
  display: flex;
  flex-direction: column;
}

.reserva-dialog::backdrop {
  background: color-mix(in srgb, #102820 58%, transparent);
}

.reserva-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  border-block-end: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
}

.reserva-cabecera h1 {
  margin: 0;
  font-size: 1rem !important;
}

.reserva-cabecera p {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
}

.reserva-cabecera button,
.reserva-cuerpo button {
  min-block-size: 1.85rem;
  padding-inline: 0.65rem;
  border: 1px solid var(--color-primario);
  border-radius: 0.4rem;
  background: var(--color-primario);
  color: #fff;
  font: inherit;
  font-size: 0.85rem;
}

.reserva-cabecera button,
.reserva-acciones button[type="button"],
.reserva-tabla button {
  background: #fff;
  color: var(--color-primario);
}

.reserva-cuerpo {
  container: reserva / inline-size;
  overflow: auto;
  padding: 0.6rem 0.75rem 0.75rem;
  overscroll-behavior: contain;
}

.reserva-pasos {
  display: flex;
  gap: 0.55rem;
  margin: 0 0 0.5rem;
  padding: 0;
  list-style: none;
  font-size: 0.78rem;
  font-weight: 700;
}

.reserva-pasos li[aria-current="step"] {
  color: var(--color-primario);
  border-block-end: 2px solid var(--color-primario);
}

.reserva-bloque h2,
.reserva-crear h3 {
  margin: 0 0 0.4rem;
  font-size: 0.9rem !important;
}

.reserva-buscar,
.reserva-crear-campos,
.reserva-hora,
.reserva-hallado {
  display: grid;
  gap: 0.5rem;
}

.reserva-campo {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.25rem;
}

.reserva-campo label,
.reserva-opciones legend {
  font-size: 0.78rem;
  font-weight: 700;
}

.reserva-cuerpo input,
.reserva-cuerpo select {
  inline-size: 100%;
  min-block-size: 1.85rem;
  padding-inline: 0.5rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 28%, white);
  border-radius: 0.4rem;
  background: #fff;
  font: inherit;
  font-size: 0.85rem;
}

.reserva-cuerpo input:focus-visible,
.reserva-cuerpo button:focus-visible {
  outline: 3px solid var(--color-primario);
  outline-offset: 2px;
}

.reserva-cuerpo input:user-invalid,
.reserva-cuerpo select:user-invalid {
  border-color: #9b2c2c;
}

.reserva-error {
  display: none;
  margin: 0;
  color: #9b2c2c;
  font-size: 0.75rem;
  font-weight: 700;
}

.reserva-cuerpo select:user-invalid + .reserva-error {
  display: block;
}

.reserva-opciones {
  margin: 0;
  padding: 0;
  border: 0;
  min-inline-size: 0;
}

.reserva-opciones legend {
  margin-block-end: 0.35rem;
  padding: 0;
}

.reserva-opcion {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-inline-end: 0.65rem;
  min-block-size: 1.85rem;
}

.reserva-opcion input {
  inline-size: 0.9rem;
  min-block-size: 0.9rem;
}

.reserva-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.reserva-aviso {
  margin: 0.7rem 0 0;
  color: #9b2c2c;
  font-weight: 700;
}

.reserva-paciente {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0.4rem 0.55rem;
  font-size: 0.85rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 28%, white);
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-primario) 7%, white);
}

.reserva-marco {
  overflow: auto;
  max-inline-size: 100%;
  max-block-size: min(22rem, 50dvh);
  container: reserva-citas / inline-size;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.6rem;
}

.reserva-tabla {
  --reserva-c2: "Hora";
  --reserva-c3: "Tipo";
  --reserva-c4: "Profesional";
  --reserva-c5: "Cancelar";
  inline-size: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.82rem;
  background: #fff;
}

.reserva-tabla caption {
  caption-side: top;
  padding: 0.35rem 0.55rem;
  font-size: 0.82rem;
  text-align: start;
  font-weight: 700;
  color: var(--color-primario);
}

.reserva-tabla :is(th, td) {
  padding: 0.32rem 0.5rem;
  text-align: start;
  vertical-align: middle;
  border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
  background: #fff;
}

.reserva-tabla thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
}

.reserva-tabla tbody th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  font-weight: 700;
  background: #fff;
}

@container reserva (min-inline-size: 34rem) {
  .reserva-buscar {
    grid-template-columns: minmax(0, 1.3fr) minmax(11rem, 0.7fr) auto;
    align-items: end;
  }

  .reserva-crear-campos {
    grid-template-columns: 1fr 1fr;
  }

  .reserva-campo-ancho,
  .reserva-crear-campos .reserva-opciones {
    grid-column: 1 / -1;
  }

  .reserva-hora {
    grid-template-columns: minmax(12rem, 16rem) minmax(10rem, 14rem) auto;
    align-items: end;
  }
}

@container reserva-citas (inline-size < 36rem) {
  .reserva-tabla,
  .reserva-tabla thead,
  .reserva-tabla tbody,
  .reserva-tabla tr,
  .reserva-tabla th,
  .reserva-tabla td {
    display: block;
  }

  .reserva-tabla thead {
    display: none;
  }

  .reserva-tabla tr {
    margin: 0.55rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
    border-radius: 0.55rem;
  }

  .reserva-tabla tbody th {
    position: sticky;
    inset-block-start: 0;
    inset-inline-start: auto;
    z-index: 2;
    background: color-mix(in srgb, var(--color-primario) 12%, white);
  }

  .reserva-tabla td::before {
    content: var(--reserva-c2);
    display: block;
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--color-primario);
  }

  .reserva-tabla td:nth-child(3)::before { content: var(--reserva-c3); }
  .reserva-tabla td:nth-child(4)::before { content: var(--reserva-c4); }
  .reserva-tabla td:nth-child(5)::before { content: var(--reserva-c5); }
}

@media (pointer: coarse) {
  .reserva-abrir,
  .reserva-cabecera button,
  .reserva-cuerpo button,
  .reserva-cuerpo input:not([type="radio"]),
  .reserva-cuerpo select,
  .reserva-opcion {
    min-block-size: 2.75rem;
  }
}
</style>

<!-- --------------------------------------------------------------------------------------------------- -->
