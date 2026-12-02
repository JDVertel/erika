<script>
import { mapActions, mapGetters, mapState } from "vuex";
import moment from "moment";
import localApi from "@/api/localApi";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function hoyPlano() {
  if (typeof Temporal !== "undefined" && Temporal.Now) {
    return Temporal.Now.plainDateISO();
  }
  const ahora = new Date();
  return { year: ahora.getFullYear(), month: ahora.getMonth() + 1, day: ahora.getDate() };
}

function isoDe(fecha) {
  return `${fecha.year}-${String(fecha.month).padStart(2, "0")}-${String(fecha.day).padStart(2, "0")}`;
}

function fechaIso(year, month, day) {
  if (typeof Temporal !== "undefined" && Temporal.PlainDate) {
    return Temporal.PlainDate.from({ year, month, day });
  }
  return { year, month, day };
}

function sumarDias(fecha, dias) {
  if (typeof fecha.add === "function") {
    return fecha.add({ days: dias });
  }
  const local = new Date(fecha.year, fecha.month - 1, fecha.day + dias);
  return { year: local.getFullYear(), month: local.getMonth() + 1, day: local.getDate() };
}

function diaSemana(fecha) {
  if (typeof fecha.dayOfWeek === "number") {
    return fecha.dayOfWeek;
  }
  return ((new Date(fecha.year, fecha.month - 1, fecha.day).getDay() + 6) % 7) + 1;
}

function fechaTexto(iso) {
  const texto = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return iso || "";
  }
  const [anio, mes, dia] = texto.split("-").map(Number);
  return new Intl.DateTimeFormat("es", { dateStyle: "long" }).format(new Date(anio, mes - 1, dia));
}
export default {
  /* --------------------------------------------------------------------------------------------------- */
  data: () => ({
    t_reserva: "",
    horaInicio: "",
    profactivos: "",
    paramsgetAllAgendas: [],
    p_reserva: "",
    fechasActivas: "",
    fecha_agenda: "",
    fechasPorGuardar: [],
    mesAnio: hoyPlano().year,
    mesNumero: hoyPlano().month,
    agendasConCita: {},
    profesionalProgramado: "",
    citasDelProgramado: {},
    avisoProgramadas: "",
    cargandoDiasProgramados: false,
    avisoAgenda: "",
    guardandoFechas: false,
    params_GuardarFechaAgenda: [],
    params_Agendas_Dia: [],
    paramsFechasAgendas: [],
    AgendasOrdenadas: [],
    FVerAgenda: "",
    ListVerAgenda: [],
    CantAgendadDia: "",
    paramsDelAgendas: [],
    paramsAgenda: [],
    // -------------------------------
    reservadas: "",
    asistidas: "",
    noasistidas: "",
  }),
  /* --------------------------------------------------------------------------------------------------- */

  methods: {
    ...mapActions("Agendas", [
      "getDataByRangoSuperior",
      "CreateAgendaNueva",
      "getDatabyParam",
      "DeleteItem",
      "GetAgendasSelectAct",
    ]),
    ...mapActions("users", [
      "loadUsers",
    ]),

    async BuscarProfesionales() {
      // Cargar usuarios del módulo nuevo
      await this.loadUsers();
      await this.GetListadoAgendas();
      this.fijarfechadia();
      await this.FiltrarAgendaDia();
    },

    async GetCitasAgendaSeleccionada(id) {
      this.paramsAgenda = [
        {
          bd: "citas",
          param: id_agenda,
          valor: id,
        },
      ];
      await this.getDatabyParam(this.paramsAgenda);
    },

    async GetListadoAgendas() {
      const fecha = this.diaformatedfecha;
      console.log(fecha);
      this.paramsFechasAgendas = [
        {
          bd: "agendas",
          parametro: "fecha",
          valor: fecha,
          rta: "setStateAgendas",
        },
      ];
      await this.getDataByRangoSuperior(this.paramsFechasAgendas);
      this.filtrarFechasByProf();
    },

    filtarProf() {
      this.profactivos = this.dataprofesionales.filter(
        (profesional) => profesional.tipo == this.t_reserva
      );
      this.fechasPorGuardar = [];
      this.avisoAgenda = "";
    },
    /* ---------------------------------------------------------- */

    async filtrarFechasByProf() {
      this.fechasActivas = this.dataAgendas
        .filter(
          (registro) =>
            registro.id_profesional === this.p_reserva && registro.clase === this.t_reserva
        )
        .slice()
        .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      this.fechasPorGuardar = [];
      this.avisoAgenda = "";
      await this.cargarCitasDelProfesional();
    },
    diaIso(valor) {
      return String(valor || "").slice(0, 10);
    },
    moverMes(delta) {
      const destino = sumarDias(fechaIso(this.mesAnio, this.mesNumero, 1), delta > 0 ? 32 : -1);
      this.mesAnio = destino.year;
      this.mesNumero = destino.month;
    },
    agendaGuardada(iso) {
      const lista = Array.isArray(this.fechasActivas) ? this.fechasActivas : [];
      return lista.find((agenda) => this.diaIso(agenda.fecha) === iso) || null;
    },
    alternarDia(iso) {
      const guardada = this.agendaGuardada(iso);
      // Un día puede tener varias clases si empiezan a horas distintas.
      const mismaClase = this.esClase
        ? (Array.isArray(this.fechasActivas) ? this.fechasActivas : []).find(
            (agenda) => this.diaIso(agenda.fecha) === iso && agenda.hora_inicio === this.horaInicio
          )
        : null;
      if (this.esClase && guardada && !mismaClase) {
        if (!this.horaInicio) {
          this.avisoAgenda = "Primero escribe la hora de inicio para agregar otra clase ese día.";
          return;
        }
      } else if (this.esClase ? mismaClase : guardada) {
        if (this.esClase) {
          this.avisoAgenda = `Ese día ya tiene una clase a las ${this.horaInicio}.`;
          return;
        }
        this.avisoAgenda = this.diaTieneCita(guardada.id)
          ? "Ese día ya tiene una cita y no se puede quitar."
          : "Ese día ya está agendado. Quítalo desde el listado si no tiene citas.";
        return;
      }
      if (this.fechasPorGuardar.includes(iso)) {
        this.fechasPorGuardar = this.fechasPorGuardar.filter((dia) => dia !== iso);
      } else {
        this.fechasPorGuardar = [...this.fechasPorGuardar, iso].sort();
      }
      this.avisoAgenda = "";
    },
    diaTieneCita(id) {
      return Boolean(this.agendasConCita[id]);
    },
    async cargarCitasDe(idProfesional) {
      if (!idProfesional) {
        return {};
      }
      try {
        const response = await localApi.get("/citas.json", {
          params: {
            orderBy: '"idprofesional"',
            equalTo: `"${idProfesional}"`,
          },
        });
        const mapa = {};
        Object.values(response.data || {}).forEach((cita) => {
          if (cita?.id_agenda) {
            mapa[cita.id_agenda] = true;
          }
        });
        return mapa;
      } catch (error) {
        return {};
      }
    },
    async cargarCitasDelProfesional() {
      this.agendasConCita = await this.cargarCitasDe(this.p_reserva);
    },
    async alElegirProfesionalProgramado() {
      this.avisoProgramadas = "";
      if (!this.profesionalProgramado) {
        this.citasDelProgramado = {};
        this.cargandoDiasProgramados = false;
        return;
      }
      this.cargandoDiasProgramados = true;
      this.citasDelProgramado = await this.cargarCitasDe(this.profesionalProgramado);
      this.cargandoDiasProgramados = false;
    },
    diaTieneCitaProgramada(id) {
      return Boolean(this.citasDelProgramado[id]);
    },
    etiquetaClase(clase) {
      if (clase === "clases") return "Clase";
      if (clase === "consulta") return "Consulta";
      if (clase === "fisioterapia") return "Fisioterapia";
      return clase || "";
    },
    textoFecha(iso) {
      return fechaTexto(iso);
    },
    async editarAgendamiento(agenda) {
      this.t_reserva = agenda.clase;
      this.filtarProf();
      this.p_reserva = agenda.id_profesional;
      await this.filtrarFechasByProf();
      const pestana = document.getElementById("profile-tab");
      if (pestana && window.bootstrap?.Tab) {
        window.bootstrap.Tab.getOrCreateInstance(pestana).show();
      }
    },
    /* -------------------------------------------------------------------------------------------------------------------------------------- */
    async GuardarAgenda() {
      if (!this.t_reserva || !this.p_reserva || !this.fechasPorGuardar.length || this.guardandoFechas) {
        this.avisoAgenda = "Elige el tipo, el profesional y al menos una fecha.";
        return;
      }
      if (this.esClase && !this.horaInicio) {
        this.avisoAgenda = "Escribe la hora de inicio de la clase.";
        return;
      }
      this.guardandoFechas = true;
      this.avisoAgenda = "";
      try {
        for (const fecha of this.fechasPorGuardar) {
          await this.CreateAgendaNueva({
            id_profesional: this.p_reserva,
            fecha,
            id_ips: this.id_ips,
            clase: this.t_reserva,
            hora_inicio: this.esClase ? this.horaInicio : undefined,
            bd: "agendas",
          });
        }
        this.fechasPorGuardar = [];
        await this.GetListadoAgendas();
        this.avisoAgenda = "Las fechas quedaron agendadas.";
      } catch (error) {
        this.avisoAgenda = error?.response?.data?.error || "No se pudieron guardar todas las fechas.";
      } finally {
        this.guardandoFechas = false;
      }
    },

    fijarfechadia() {
      const ListAgendas = this.diaformatedfecha;
      this.FVerAgenda = ListAgendas;
      return ListAgendas;
    },

    FiltrarAgendaDia() {
      let rta = this.dataAgendas.filter((agenda) => agenda.fecha == this.FVerAgenda);
      this.ListVerAgenda = rta;
      console.log("estos son mis datos", this.ListVerAgenda);
      return rta;
    },

    nombreProfesional(dataID) {
      const lista = Array.isArray(this.dataprofesionales) ? this.dataprofesionales : [];
      const nombreProf = lista.find((prof) => prof.id == dataID);
      if (!nombreProf) {
        return "Profesional";
      }
      return `${nombreProf.name1 || ""} ${nombreProf.apell1 || ""}`.trim() || "Profesional";
    },

    async BTN_eliminar_ItemAgenda(id, destino = "crear") {
      const avisar = (texto) => {
        if (destino === "programadas") {
          this.avisoProgramadas = texto;
        } else {
          this.avisoAgenda = texto;
        }
      };
      const bloqueado = destino === "programadas" ? this.diaTieneCitaProgramada(id) : this.diaTieneCita(id);
      if (bloqueado) {
        avisar("No se puede eliminar un día que ya tiene una cita agendada.");
        return;
      }
      this.paramsDelAgendas = [
        {
          id: id,
          bd: "agendas",
        },
      ];
      try {
        await this.DeleteItem(this.paramsDelAgendas[0]);
        await this.GetListadoAgendas();
        if (destino === "programadas") {
          this.citasDelProgramado = await this.cargarCitasDe(this.profesionalProgramado);
        }
        avisar("El día se eliminó del agendamiento.");
      } catch (error) {
        avisar(error?.response?.data?.error || "No se puede eliminar un día que ya tiene una cita agendada.");
      }
    },

    async GetAgendaSelect(value) {
      const bd = "citas";
      const parametro = "id_agenda";
      const datasalida = [];
      const response = await localApi.get(`/${bd}.json`, {
        params: {
          orderBy: `"${parametro}"`,
          equalTo: `"${value}"`,
        },
      });

      const { data } = response;

      for (let id of Object.keys(data)) {
        datasalida.push({
          id,
          ...data[id],
        });
      }
      this.calculos(datasalida);
    },
  },

  /* --------------------------------------------------------------------------------------------------- */
  computed: {
    ...mapState("Auth", ["user", "id_ips", "rol", "info"]),
    ...mapState("Agendas", ["dataAgendas"]),
    ...mapState("users", ["users"]),
    ...mapGetters("users", ["getProfessionalsByIps"]),

    dataprofesionales() {
      // Usar el getter para obtener profesionales de la IPS actual
      return this.getProfessionalsByIps(this.id_ips);
    },

    formattedDate() {
      return moment(this.fecha_agenda).format("YYYY-MM-DD");
    },

    diaformatedfecha() {
      return moment(new Date()).format("YYYY-MM-DD");
    },

    esClase() {
      return this.t_reserva === "clases";
    },
    isButtonDisabled() {
      return !this.t_reserva || !this.p_reserva || !this.fechasPorGuardar.length || this.guardandoFechas || (this.esClase && !this.horaInicio);
    },
    tituloMes() {
      return `${MESES[this.mesNumero - 1] || ""} ${this.mesAnio}`;
    },
    diasCalendario() {
      const primero = fechaIso(this.mesAnio, this.mesNumero, 1);
      const inicio = sumarDias(primero, 1 - diaSemana(primero));
      const hoy = isoDe(hoyPlano());
      return Array.from({ length: 42 }, (_, indice) => {
        const fecha = sumarDias(inicio, indice);
        const iso = isoDe(fecha);
        const guardada = this.agendaGuardada(iso);
        return {
          iso,
          day: fecha.day,
          fuera: fecha.month !== this.mesNumero,
          hoy: iso === hoy,
          elegida: this.fechasPorGuardar.includes(iso),
          guardada: Boolean(guardada),
          conCita: guardada ? this.diaTieneCita(guardada.id) : false,
          etiqueta: fechaTexto(iso),
        };
      });
    },
    sortedListaAgendasProfesional() {
      this.fechasActivas.sort((a, b) => new Date(a.date) - new Date(b.date));
    },
    cantAgendasDia() {
      const cant = this.ListVerAgenda.length;
      return cant;
    },
    profesionalesProgramados() {
      const agendas = Array.isArray(this.dataAgendas) ? this.dataAgendas : [];
      const vistos = new Map();
      agendas.forEach((agenda) => {
        if (!agenda?.id_profesional || vistos.has(agenda.id_profesional)) {
          return;
        }
        vistos.set(agenda.id_profesional, this.nombreProfesional(agenda.id_profesional));
      });
      return [...vistos.entries()]
        .map(([id, nombre]) => ({ id, nombre }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    },
    diasProgramados() {
      if (!this.profesionalProgramado) {
        return [];
      }
      const agendas = Array.isArray(this.dataAgendas) ? this.dataAgendas : [];
      return agendas
        .filter((agenda) => agenda.id_profesional === this.profesionalProgramado)
        .slice()
        .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.clase).localeCompare(String(b.clase)));
    },
    nombreProgramado() {
      return this.profesionalesProgramados.find((prof) => prof.id === this.profesionalProgramado)?.nombre || "";
    },

    calculos(datasalida) {
      this.reservadas = datasalida.filter((elemento) => elemento.estado === "0").length;
      this.asistidos = datasalida.filter((elemento) => elemento.estado === "SI").length;
      this.noasistidos = datasalida.filter((elemento) => elemento.estado === "NO").length;
      return reservadas, no_asistidos, si_asistidos;
    },
  },
  /* --------------------------------------------------------------------------------------------------- */
  created() {
    this.BuscarProfesionales();
  },
  /* --------------------------------------------------------------------------------------------------- */
};
</script>

<template>
  <!-- <hr>
    datos de store
{{ id_ips }}-----{{ rol }}---{{ info }}
{{ dataprofesionales }}
<hr>
{{ dataCitas }} -->

  <!-- Para ajustar
dejar vacios los campos tiporeserva y profesional al momento de abrir la pestaña
actualizar agerndas del dia al seleccionar la pestaña tambien ya que nop carga los valores si no actualizas
organizar las fechas(reservar cita)  en orden ya que aparecen desordenadas
-->

  <div class="container">
    <div class="body">
      <div class="container centrado mt-5">
        <h1>Agendamiento</h1>
      </div>

      <ul class="nav nav-tabs" id="myTab" role="tablist">
        <li class="nav-item" role="presentation">
          <button
            class="nav-link active"
            id="home-tab"
            data-bs-toggle="tab"
            data-bs-target="#home-tab-pane"
            type="button"
            role="tab"
            aria-controls="home-tab-pane"
            aria-selected="true"
          >
            Programadas
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button
            class="nav-link"
            id="profile-tab"
            data-bs-toggle="tab"
            data-bs-target="#profile-tab-pane"
            type="button"
            role="tab"
            aria-controls="profile-tab-pane"
            aria-selected="false"
          >
            Crear/Eliminar
          </button>
        </li>
      </ul>
      <div class="container">
        <div class="tab-content" id="myTabContent">
          <div
            class="tab-pane fade show active"
            id="home-tab-pane"
            role="tabpanel"
            aria-labelledby="home-tab"
            tabindex="0"
          >
            <!--  -->

            <!--       <div class="input-group input-group-sm mb-3">
                <span class="input-group-text" id="inputGroup-sizing-sm">Fecha</span>
                <input
                  type="date"
                  class="form-control"
                  aria-label="Sizing example input"
                  aria-describedby="inputGroup-sizing-sm"
                  v-model="FVerAgenda"
                  @change="this.FiltrarAgendaDia()"
                />
              </div> -->

            <search class="agenda-programadas" aria-labelledby="programadas-titulo">
              <h2 id="programadas-titulo" class="agenda-programadas-titulo">Días programados</h2>
              <div class="agenda-campo">
                <label for="programadas-profesional">Profesional</label>
                <select
                  id="programadas-profesional"
                  class="form-select form-select-sm"
                  v-model="profesionalProgramado"
                  @change="alElegirProfesionalProgramado"
                >
                  <option value="">Selecciona</option>
                  <option
                    v-for="prof in profesionalesProgramados"
                    :key="prof.id"
                    :value="prof.id"
                  >
                    {{ prof.nombre }}
                  </option>
                </select>
              </div>
            </search>
            <p v-if="!profesionalProgramado" class="agenda-programadas-vacio">Elige un profesional para ver sus días.</p>
            <p v-else-if="!diasProgramados.length" class="agenda-programadas-vacio" role="status">Este profesional no tiene días programados.</p>
            <div
              v-else
              class="agenda-dias-marco"
              tabindex="0"
              role="region"
              aria-labelledby="programadas-caption"
            >
              <table class="agenda-dias">
                <caption id="programadas-caption">Días de {{ nombreProgramado }}</caption>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Opciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="dia in diasProgramados" :key="dia.id">
                    <th scope="row">{{ textoFecha(dia.fecha) }}</th>
                    <td>{{ etiquetaClase(dia.clase) }}<template v-if="dia.hora_inicio"> · {{ dia.hora_inicio }}</template></td>
                    <td>
                      <div class="agenda-dias-opciones">
                        <button type="button" class="btn btn-sm btn-outline-secondary" @click="editarAgendamiento(dia)">
                          Días
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm btn-danger"
                          :disabled="cargandoDiasProgramados || diaTieneCitaProgramada(dia.id)"
                          @click="BTN_eliminar_ItemAgenda(dia.id, 'programadas')"
                        >
                          {{ cargandoDiasProgramados ? "Revisando..." : diaTieneCitaProgramada(dia.id) ? "Tiene citas" : "Quitar día" }}
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="avisoProgramadas" class="agenda-aviso" role="status">{{ avisoProgramadas }}</p>
          </div>
          <div
            class="tab-pane fade"
            id="profile-tab-pane"
            role="tabpanel"
            aria-labelledby="profile-tab"
            tabindex="0"
          >
            <br />
            <h1 class="display-6">Adicionar un Nueva agenda</h1>
            <div class="agenda-formulario">
              <form class="agenda-sesiones" @submit.prevent="GuardarAgenda">
                <fieldset class="agenda-sesion">
                  <legend>Tipo y profesional</legend>
                  <div class="agenda-campo">
                    <label for="agenda-tipo">Tipo de reserva</label>
                    <select
                      id="agenda-tipo"
                      class="form-select form-select-sm"
                      v-model="t_reserva"
                      @change="filtarProf()"
                    >
                      <option value="">Selecciona</option>
                      <option value="fisioterapia">fisioterapia</option>
                      <option value="consulta">Consulta</option>
                      <option value="clases">Clase</option>
                    </select>
                  </div>
                  <div class="agenda-campo">
                    <label for="agenda-profesional">Profesional</label>
                    <select
                      id="agenda-profesional"
                      class="form-select form-select-sm"
                      v-model="p_reserva"
                      @change="filtrarFechasByProf()"
                    >
                      <option value="">Selecciona</option>
                      <option
                        v-for="profactivo in this.profactivos"
                        :key="profactivo.id"
                        :value="profactivo.id"
                      >
                        {{ profactivo.name1 }} {{ profactivo.apell1 }}
                      </option>
                    </select>
                  </div>
                  <div v-if="esClase" class="agenda-campo">
                    <label for="agenda-hora-inicio">Hora de inicio de la clase</label>
                    <input
                      id="agenda-hora-inicio"
                      type="time"
                      class="form-control form-control-sm"
                      required
                      v-model="horaInicio"
                    />
                  </div>
                </fieldset>
                <fieldset class="agenda-sesion">
                  <legend>Calendario</legend>
                  <section class="agenda-mes" aria-labelledby="agenda-cal-titulo">
                    <div class="agenda-mes-nav">
                      <button type="button" aria-label="Mes anterior" @click="moverMes(-1)">‹</button>
                      <p id="agenda-cal-titulo">{{ tituloMes }}</p>
                      <button type="button" aria-label="Mes siguiente" @click="moverMes(1)">›</button>
                    </div>
                    <div class="agenda-mes-semana" aria-hidden="true">
                      <span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span>
                    </div>
                    <div class="agenda-mes-dias" role="group" aria-labelledby="agenda-cal-titulo">
                      <button
                        v-for="dia in diasCalendario"
                        :key="dia.iso"
                        type="button"
                        :aria-pressed="dia.elegida ? 'true' : 'false'"
                        :aria-current="dia.hoy ? 'date' : undefined"
                        :aria-label="dia.conCita ? `${dia.etiqueta}, con citas` : dia.guardada ? `${dia.etiqueta}, ya agendado` : dia.elegida ? `${dia.etiqueta}, seleccionado` : dia.etiqueta"
                        :data-fuera="dia.fuera ? 'true' : undefined"
                        :data-guardada="dia.guardada ? 'true' : undefined"
                        :data-cita="dia.conCita ? 'true' : undefined"
                        @click="alternarDia(dia.iso)"
                      >{{ dia.day }}</button>
                    </div>
                    <p class="agenda-mes-leyenda">Pulsa los días que quieres agendar. Otro clic los quita. Los días ya guardados quedan marcados.</p>
                    <p v-if="fechasPorGuardar.length" class="agenda-mes-cuenta">{{ fechasPorGuardar.length }} {{ fechasPorGuardar.length === 1 ? "día seleccionado" : "días seleccionados" }}</p>
                  </section>
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm"
                    :disabled="isButtonDisabled"
                  >
                    {{ guardandoFechas ? "Guardando..." : "Guardar fechas" }}
                  </button>
                  <p v-if="avisoAgenda" class="agenda-aviso" role="status">{{ avisoAgenda }}</p>
                </fieldset>
              </form>
            </div>
            <hr />
            <h3 class="display-6">Listado de agendas del profesional</h3>

            <table class="table table-sm table-striped">
              <thead class="table-danger">
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <!--       <th>Asig</th> -->
                  <th>Opciones</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="fecha in fechasActivas" :key="fecha.id">
                  <td>{{ fecha.fecha }}</td>
                  <td>{{ fecha.clase }}<template v-if="fecha.hora_inicio"> · {{ fecha.hora_inicio }}</template></td>
                  <!-- <td></td> -->

                  <td>
                    <div
                      class="btn-group btn-group-sm"
                      role="group"
                      aria-label="Small button group"
                    >
                      <button
                        type="button"
                        class="btn btn-danger btn-sm"
                        :disabled="diaTieneCita(fecha.id)"
                        @click="BTN_eliminar_ItemAgenda(fecha.id)"
                      >
                        {{ diaTieneCita(fecha.id) ? "Tiene citas" : "Quitar día" }}
                      </button>
                      <!--  <button type="button" class="btn btn-warning">Edit</button>
                                        <button type="button" class="btn btn-success">Reasig</button> -->
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <br />
      </div>
    </div>
    <br />
    <div class="container home">
      <router-link to="/">Home</router-link>
    </div>
  </div>
</template>

<style>
.agenda-formulario {
  container: agenda-form / inline-size;
  margin-block: 0.6rem 1rem;
}

.agenda-sesiones {
  display: grid;
  gap: 1rem;
  align-items: start;
}

@container agenda-form (min-inline-size: 46rem) {
  .agenda-sesiones {
    grid-template-columns: minmax(14rem, 18rem) minmax(0, 22rem);
  }
}

.agenda-sesion {
  min-inline-size: 0;
  margin: 0;
  padding: 0.7rem 0.85rem 0.9rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 35%, white);
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-primario) 6%, white);
}

.agenda-sesion legend {
  float: none;
  width: auto;
  padding-inline: 0.35rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-primario);
}

.agenda-campo {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.2rem;
  margin-block-end: 0.75rem;
}

.agenda-campo label {
  font-size: 0.75rem;
  font-weight: 700;
}

.agenda-campo select {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
}

.agenda-mes {
  display: grid;
  gap: 0.25rem;
  max-inline-size: 22rem;
  margin: 0 0 0.7rem;
  font-size: 0.78rem;
}

.agenda-mes-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.agenda-mes-nav p {
  margin: 0;
  font-weight: 800;
  text-transform: capitalize;
}

.agenda-mes-nav button,
.agenda-mes-dias button {
  border: 0;
  border-radius: 0.4rem;
  background: color-mix(in srgb, var(--color-primario) 10%, white);
  color: var(--color-texto);
  font: inherit;
  cursor: pointer;
}

.agenda-mes-nav button {
  min-inline-size: 1.6rem;
  min-block-size: 1.6rem;
  font-size: 1rem;
}

.agenda-mes-nav button:focus-visible,
.agenda-mes-dias button:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.agenda-mes-semana,
.agenda-mes-dias {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.12rem;
}

.agenda-mes-semana {
  font-size: 0.68rem;
  font-weight: 700;
  text-align: center;
}

.agenda-mes-dias button {
  min-block-size: 1.7rem;
  padding: 0;
}

.agenda-mes-dias button[data-fuera="true"] {
  opacity: 0.45;
}

.agenda-mes-dias button[aria-current="date"] {
  text-decoration: underline;
  text-underline-offset: 0.15rem;
}

.agenda-mes-dias button[aria-pressed="true"] {
  outline: 2px solid var(--color-primario);
  outline-offset: 1px;
  font-weight: 800;
  background: color-mix(in srgb, var(--color-primario) 28%, white);
}

.agenda-mes-dias button[data-guardada="true"] {
  background: color-mix(in srgb, var(--color-primario) 55%, white);
  color: #fff;
  color: contrast-color(var(--color-primario));
}

.agenda-mes-dias button[data-cita="true"] {
  box-shadow: inset 0 -0.28rem 0 color-mix(in srgb, var(--color-primario) 70%, black);
}

.agenda-mes-leyenda,
.agenda-mes-cuenta {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
}

.agenda-mes-cuenta {
  font-weight: 700;
  color: var(--color-primario);
}

.agenda-aviso {
  margin: 0.55rem 0 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-primario);
}

.agenda-programadas {
  display: grid;
  justify-items: start;
  gap: 0.35rem;
  margin-block: 0.8rem 0.6rem;
}

.agenda-programadas-titulo {
  margin: 0;
  font-size: 1.05rem !important;
  font-weight: 700;
  color: var(--color-primario);
}

.agenda-programadas .agenda-campo {
  inline-size: min(100%, 18rem);
  margin-block-end: 0;
}

.agenda-programadas-vacio {
  margin: 0.2rem 0 0.8rem;
  font-size: 0.85rem;
}

.agenda-dias-marco {
  overflow: auto;
  max-inline-size: 100%;
  max-block-size: min(32rem, 70dvh);
  margin-block-end: 0.8rem;
  container: agenda-dias / inline-size;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.75rem;
  background: #fff;
}

.agenda-dias {
  --etiqueta-tipo: "Tipo";
  --etiqueta-opciones: "Opciones";
  inline-size: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.85rem;
  background: #fff;
}

.agenda-dias caption {
  caption-side: top;
  padding: 0.55rem 0.75rem;
  text-align: start;
  font-weight: 700;
  color: var(--color-primario);
  background: #fff;
}

.agenda-dias :is(th, td) {
  padding: 0.45rem 0.7rem;
  text-align: start;
  vertical-align: middle;
  border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
  background: #fff;
  white-space: nowrap;
}

.agenda-dias thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
  font-weight: 700;
}

.agenda-dias tbody th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  font-weight: 700;
}

.agenda-dias-opciones {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 0.3rem;
}

.agenda-dias .btn {
  min-block-size: 1.7rem;
}

.agenda-dias .btn-danger {
  background: var(--color-primario);
  border: 1px solid var(--color-primario);
  color: #fff;
  color: contrast-color(var(--color-primario));
}

.agenda-dias .btn-outline-secondary {
  background: #fff;
  border: 1px solid color-mix(in srgb, var(--color-primario) 45%, white);
  color: var(--color-primario);
}

.agenda-dias .btn:disabled {
  opacity: 0.55;
}

@container agenda-dias (inline-size < 42rem) {
  .agenda-dias,
  .agenda-dias thead,
  .agenda-dias tbody,
  .agenda-dias tr,
  .agenda-dias th,
  .agenda-dias td {
    display: block;
  }

  .agenda-dias thead {
    display: none;
  }

  .agenda-dias tr {
    margin: 0.55rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
    border-radius: 0.55rem;
  }

  .agenda-dias tbody th {
    position: sticky;
    inset-block-start: 0;
    inset-inline-start: auto;
    z-index: 2;
    background: color-mix(in srgb, var(--color-primario) 12%, white);
  }

  .agenda-dias td::before {
    display: block;
    margin-block-end: 0.1rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--color-primario);
  }

  .agenda-dias td:nth-child(2)::before {
    content: var(--etiqueta-tipo);
  }

  .agenda-dias td:nth-child(3)::before {
    content: var(--etiqueta-opciones);
  }

  .agenda-dias :is(th, td) {
    white-space: normal;
  }
}
</style>

<!-- ======================================================================================== -->
