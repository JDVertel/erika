<script>
import { mapActions, mapState } from "vuex";
import localApi from "@/api/localApi";
import { getCachedUserProfile } from "@/security/accessControl";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function fechaPlana(valor) {
  const texto = String(valor || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return null;
  }
  if (typeof Temporal !== "undefined" && Temporal.PlainDate) {
    try {
      return Temporal.PlainDate.from(texto);
    } catch (error) {
      return null;
    }
  }
  const [anio, mes, dia] = texto.split("-").map(Number);
  return { year: anio, month: mes, day: dia };
}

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

function isoHoy() {
  return isoDe(hoyPlano());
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
  const fecha = fechaPlana(iso);
  if (!fecha) {
    return "";
  }
  return new Intl.DateTimeFormat("es", { dateStyle: "long" }).format(new Date(fecha.year, fecha.month - 1, fecha.day));
}

export default {
  components: {},
  data: () => ({
    fechaHoy: isoHoy(),
    fechaVista: isoHoy(),
    mesAnio: hoyPlano().year,
    mesNumero: hoyPlano().month,
    idAgenda: "",
    ParamsActualizarCita: "",
    citasProfesional: [],
    tipoC: "",
    isLoading: true,
  }),
  methods: {
    ...mapActions("Agendas", ["getDatabyParam", "updateReserva"]),

    async cargarCitas() {
      if (this.rolUsuario === "profesional" && !this.idprofesionalLogueado) {
        this.citasProfesional = [];
        return;
      }
      const params = this.rolUsuario === "profesional"
        ? { orderBy: '"idprofesional"', equalTo: `"${this.idprofesionalLogueado}"` }
        : {};
      const { data } = await localApi.get("/citas.json", { params });
      this.citasProfesional = Object.values(data || {});
    },
    moverMes(delta) {
      const destino = sumarDias(fechaIso(this.mesAnio, this.mesNumero, 1), delta > 0 ? 32 : -1);
      this.mesAnio = destino.year;
      this.mesNumero = destino.month;
    },
    elegirDia(iso) {
      const fecha = fechaPlana(iso);
      if (!fecha) {
        return;
      }
      this.fechaVista = isoDe(fecha);
      this.mesAnio = fecha.year;
      this.mesNumero = fecha.month;
    },
    textoAsistencia(estado) {
      if (estado == "SI") {
        return "Asistió";
      }
      if (estado == "NO") {
        return "No asistió";
      }
      return estado || "";
    },

    async ActualizaEstadoCita(rta, Dcita) {
      if (this.fechaVista !== this.fechaHoy) {
        return;
      }
      this.ParamsActualizarCita = {
        id: Dcita.id,
        estado: rta,
        bd: "citas",
      };

      await this.updateReserva(this.ParamsActualizarCita);
      await this.cargarCitas();
    },

    async GetAllAgendas() {
      // Obtiene todas las agendas asignadas al profesional logueado
      const paramsAgendas = [
        {
          bd: "agendas",
          parametro: "id_profesional",
          valor: this.idprofesionalLogueado,
          rta: "setStateAgendas",
        },
      ];
      await this.getDatabyParam(paramsAgendas);
    },
  },
  computed: {
    ...mapState("Agendas", ["dataCitas", "dataAgendas"]),
    ...mapState("Auth", ["id_ips"]),

    // Perfil del usuario logueado desde caché
    perfilLogueado() {
      return getCachedUserProfile() || {};
    },

    // UID del profesional logueado (desde el perfil cacheado)
    idprofesionalLogueado() {
      return this.perfilLogueado.uid || "";
    },

    // Nombre completo del profesional logueado
    nombreProfesional() {
      const nombre = this.perfilLogueado.nombre || "";
      const apellido = this.perfilLogueado.apellido || "";
      return `${nombre} ${apellido}`.trim() || "Profesional";
    },

    // Tipo de consulta del profesional logueado
    tipoCita() {
      return this.perfilLogueado.tipo_consulta || "";
    },

    rolUsuario() {
      return this.perfilLogueado.rol || "";
    },

    idIPS() {
      return this.perfilLogueado.id_ips || this.id_ips || "1";
    },

    tituloMes() {
      return `${MESES[this.mesNumero - 1] || ""} ${this.mesAnio}`;
    },
    fechaVistaTexto() {
      return fechaTexto(this.fechaVista);
    },
    esDiaEnCurso() {
      return this.fechaVista === this.fechaHoy;
    },
    citasDelDia() {
      return this.citasProfesional.filter((cita) => String(cita.fecha || "").slice(0, 10) === this.fechaVista);
    },
    citasPendientes() {
      // Pendiente es toda cita sin asistencia registrada ni cancelada
      // (las reservas internas usan "0"; las antiguas virtuales, "reservada").
      const cerradas = ["SI", "NO", "CANCELADA", "CANCELADO"];
      return this.citasDelDia
        .filter((cita) => !cerradas.includes(String(cita.estado || "").trim().toUpperCase()))
        .slice()
        .sort((a, b) => String(a.hora || "").localeCompare(String(b.hora || ""), "es"));
    },
    diasConCita() {
      return new Set(this.citasProfesional.map((cita) => String(cita.fecha || "").slice(0, 10)).filter(Boolean));
    },
    diasCalendario() {
      const primero = fechaIso(this.mesAnio, this.mesNumero, 1);
      const inicio = sumarDias(primero, 1 - diaSemana(primero));
      return Array.from({ length: 42 }, (_, indice) => {
        const fecha = sumarDias(inicio, indice);
        const iso = isoDe(fecha);
        return {
          iso,
          day: fecha.day,
          fuera: fecha.month !== this.mesNumero,
          hoy: iso === this.fechaHoy,
          tiene: this.diasConCita.has(iso),
          etiqueta: fechaTexto(iso) || iso,
        };
      });
    },
    citasRegistradas() {
      return this.citasDelDia
        .filter((cita) => cita.estado == "SI" || cita.estado == "NO")
        .slice()
        .sort((a, b) => String(a.hora || "").localeCompare(String(b.hora || ""), "es"));
    },
  },

  created() {
    this.fechaHoy = isoHoy();
    this.fechaVista = this.fechaHoy;
    const hoy = hoyPlano();
    this.mesAnio = hoy.year;
    this.mesNumero = hoy.month;
    Promise.all([this.cargarCitas(), this.GetAllAgendas()]).then(() => {
      this.isLoading = false;
    });
  },
};
</script>

<template>
  <div>
    <!-- {{ dataprofesionales }} -->
    <div class="container-fluid navbarprof">
      <div class="row">
        <div class="col-5">
          <h5>Agenda del dia</h5>
        </div>
        <div class="col-7" style="text-align: right">
          Profesional:
          <span>{{ nombreProfesional }}</span>
          <br />
          Consulta
          <span>{{ tipoCita || "—" }}</span>
          / <small> {{ fechaVistaTexto }}</small> <br />
          <small>Rol: {{ rolUsuario }}</small> &nbsp; <small>IPS: {{ idIPS }}</small>
        </div>
    </div>
  </div>

  <div class="container-fluid">
      <div class="agenda-dia-cabeza">
      <section class="agenda-cal" aria-labelledby="agenda-cal-titulo">
        <div class="agenda-cal-nav">
          <button type="button" aria-label="Mes anterior" @click="moverMes(-1)">‹</button>
          <p id="agenda-cal-titulo">{{ tituloMes }}</p>
          <button type="button" aria-label="Mes siguiente" @click="moverMes(1)">›</button>
        </div>
        <div class="agenda-cal-semana" aria-hidden="true">
          <span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span>
        </div>
        <div class="agenda-cal-dias" role="group" aria-labelledby="agenda-cal-titulo">
          <button
            v-for="dia in diasCalendario"
            :key="dia.iso"
            type="button"
            :aria-pressed="dia.iso === fechaVista ? 'true' : 'false'"
            :aria-current="dia.hoy ? 'date' : undefined"
            :aria-label="dia.tiene ? `${dia.etiqueta}, con citas` : dia.etiqueta"
            :data-fuera="dia.fuera ? 'true' : undefined"
            :data-cita="dia.tiene ? 'true' : undefined"
            @click="elegirDia(dia.iso)"
          >{{ dia.day }}</button>
        </div>
      </section>
      <article class="agenda-resumen">
        <p class="agenda-resumen-numero">{{ isLoading ? "…" : citasDelDia.length }}</p>
        <p>citas del día</p>
      </article>
      </div>
      <p v-if="esDiaEnCurso">Día en curso: {{ fechaVistaTexto }}. Los días con punto tienen citas agendadas.</p>
      <p v-else>Consultando {{ fechaVistaTexto }}. La asistencia solo se registra el día en curso.</p>

      <h5 class="card-title">Citas</h5>

      <div v-if="isLoading" class="alert alert-info">Cargando citas...</div>

      <div v-else class="table-shell" tabindex="0" role="region" aria-label="Citas pendientes del día">
      <table class="table table-striped table-sm" style="--tabla-c1: 'Hora'; --tabla-c2: 'Paciente'; --tabla-c3: 'Celular'; --tabla-c4: 'Asistencia'">
        <thead class="table-dark">
          <tr>
            <th scope="col">Hora</th>
            <th scope="col">Paciente</th>
            <th scope="col">Celular</th>
            <th scope="col">Asistencia</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!citasPendientes.length">
            <td colspan="4">No hay citas pendientes en este día.</td>
          </tr>
          <tr v-for="cita in citasPendientes" :key="cita.id">
            <td>{{ cita.hora }}</td>
            <td>{{ cita.paciente }}</td>
            <td>{{ cita.telpaciente }}</td>
            <td>
              <template v-if="esDiaEnCurso">
                <button
                  type="button"
                  class="btn btn-danger btn-sm"
                  @click="ActualizaEstadoCita('NO', cita)"
                >
                  <i class="bi bi-x-circle"></i> No Asistió
                </button>
                <router-link
                  :to="{
                    name: 'hc',
                    params: {
                      idpaciente: cita.numdoc,
                      idprofesional: idprofesionalLogueado,
                      idips: idIPS,
                      tipoC: tipoCita,
                    },
                  }"
                >
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    @click="ActualizaEstadoCita('SI', cita)"
                  >
                    <i class="bi bi-check-circle"></i> Asistió
                  </button>
                </router-link>
              </template>
              <span v-else>Pendiente</span>
            </td>
          </tr>
        </tbody>
      </table>
      </div>

      <p class="d-inline-flex gap-1">
        <a
          class="btn btn-primary btn-sm"
          data-bs-toggle="collapse"
          href="#collapseExample"
          role="button"
          aria-expanded="false"
          aria-controls="collapseExample"
        >
          Historial diario
        </a>
      </p>
      <div class="collapse" id="collapseExample">
        <div class="card card-body">
          <div class="table-shell" tabindex="0" role="region" aria-labelledby="historial-dia-titulo">
            <table class="table table-striped table-sm" style="--tabla-c1: 'Hora'; --tabla-c2: 'Paciente'; --tabla-c3: 'Celular'; --tabla-c4: 'Asistencia'">
              <caption id="historial-dia-titulo">Asistencias e inasistencias del {{ fechaVistaTexto }}</caption>
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Paciente</th>
                  <th scope="col">Celular</th>
                  <th scope="col">Asistencia</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="cita in citasRegistradas" :key="cita.id">
                  <td>{{ cita.hora }}</td>
                  <td>{{ cita.paciente }}</td>
                  <td>{{ cita.telpaciente }}</td>
                  <td>{{ textoAsistencia(cita.estado) }}</td>
                </tr>
                <tr v-if="!citasRegistradas.length">
                  <td colspan="4">No hay asistencias ni inasistencias en este día.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <br /><br />

      <h5 class="card-title">Agendas Asignadas</h5>
      <div v-if="dataAgendas && dataAgendas.length > 0" class="table-shell" tabindex="0" role="region" aria-label="Agendas asignadas">
        <table class="table table-striped table-sm" style="--tabla-c1: 'Fecha'; --tabla-c2: 'Tipo'; --tabla-c3: 'Hora de inicio'">
          <thead class="table-secondary">
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Tipo</th>
              <th scope="col">Hora de inicio</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="agenda in dataAgendas" :key="agenda.id">
              <td>{{ agenda.fecha }}</td>
              <td>{{ agenda.clase === "clases" ? "Clase" : agenda.clase === "fisioterapia" ? "Fisioterapia" : agenda.clase === "consulta" ? "Consulta" : agenda.clase || "—" }}</td>
              <td>{{ agenda.hora_inicio || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="alert alert-info">No hay agendas asignadas</div>
      <br /><br />
    </div>
  </div>
</template>

<style scoped>
.agenda-dia-cabeza {
  container: agenda-dia / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: stretch;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}

.agenda-cal {
  display: grid;
  gap: 0.25rem;
  min-inline-size: 0;
  font-size: 0.78rem;
}

.agenda-resumen {
  display: grid;
  align-content: center;
  justify-items: center;
  min-inline-size: 0;
  margin: 0;
  padding: 0.55rem 0.7rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, transparent);
  border-radius: 0.7rem;
  background: color-mix(in srgb, var(--color-superficie) 88%, white);
  text-align: center;
}

.agenda-resumen-numero {
  margin: 0;
  color: var(--color-primario);
  font-size: 2.75rem;
  font-weight: 800;
  line-height: 1;
}

.agenda-resumen p:last-child {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
}

.agenda-cal-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.agenda-cal-nav p {
  margin: 0;
  font-weight: 800;
  text-transform: capitalize;
}

.agenda-cal-nav button,
.agenda-cal-dias button {
  border: 0;
  border-radius: 0.4rem;
  background: color-mix(in srgb, var(--color-primario) 10%, white);
  color: var(--color-texto);
  font: inherit;
  cursor: pointer;
}

.agenda-cal-nav button {
  min-inline-size: 1.6rem;
  min-block-size: 1.6rem;
  font-size: 1rem;
}

.agenda-cal-nav button:focus-visible,
.agenda-cal-dias button:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.agenda-cal-semana,
.agenda-cal-dias {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.12rem;
}

.agenda-cal-semana {
  font-size: 0.68rem;
  font-weight: 700;
  text-align: center;
}

.agenda-cal-dias button {
  min-block-size: 1.6rem;
  padding: 0;
}

.agenda-cal-dias button[data-fuera="true"] {
  opacity: 0.45;
}

.agenda-cal-dias button[data-cita="true"] {
  font-weight: 800;
  box-shadow: inset 0 -0.28rem 0 color-mix(in srgb, var(--color-primario) 70%, black);
}

.agenda-cal-dias button[aria-current="date"] {
  text-decoration: underline;
  text-underline-offset: 0.15rem;
}

.agenda-cal-dias button[aria-pressed="true"] {
  outline: 2px solid var(--color-primario);
  outline-offset: 1px;
  background: color-mix(in srgb, var(--color-primario) 28%, white);
}

.agenda-cal-dias button[aria-pressed="true"]:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 3px;
}

/* Celular: calendario y resumen apilados; desde 40rem, lado a lado. */
@container pagina (inline-size >= 40rem) {
  .agenda-dia-cabeza {
    grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  }
}

@container agenda-dia (inline-size < 36rem) {
  .agenda-cal {
    font-size: 0.85rem;
  }

  .agenda-resumen-numero {
    font-size: 1.6rem;
  }
}

@media (pointer: coarse) {
  .agenda-cal-dias button,
  .agenda-cal-nav button {
    min-block-size: 2.4rem;
  }
}
</style>
