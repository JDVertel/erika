<script>
import axios from "axios";
import { apiBaseUrl } from "@/api/session";

export default {
  data: () => ({
    email: "",
    tipoDocumento: "",
    numero: "",
    paciente: "",
    servicios: [],
    agendas: [],
    aviso: "",
    mensaje: "",
    consultando: false,
    programando: "",
    historial: [],
    tab: "disponibles",
    modal: null,
  }),
  computed: {
    agendasPorServicio() {
      return this.servicios
        .filter((servicio) => servicio.restantes > 0)
        .map((servicio) => ({
          ...servicio,
          agendas: this.agendas.filter((agenda) => agenda.clase === servicio.agenda),
        }));
    },
    agendasModal() {
      if (!this.modal) return [];
      return this.agendas.filter((agenda) => agenda.clase === this.modal.servicio.agenda);
    },
    diasModal() {
      return [...new Set(this.agendasModal.map((agenda) => agenda.fecha))].sort();
    },
    clasesDelDia() {
      if (!this.modal?.dia) return [];
      return this.agendasModal
        .filter((agenda) => agenda.fecha === this.modal.dia)
        .sort((a, b) => a.hora.localeCompare(b.hora));
    },
    agendaModal() {
      return this.clasesDelDia.find((agenda) => agenda.id === this.modal?.agendaId) || null;
    },
    agotados() {
      return this.servicios.filter((servicio) => servicio.restantes <= 0);
    },
  },
  methods: {
    elegirTab(tab) {
      this.tab = tab;
    },
    moverTab(evento) {
      const orden = ["disponibles", "historial"];
      const actual = orden.indexOf(this.tab);
      let siguiente = actual;
      if (evento.key === "ArrowRight") siguiente = (actual + 1) % orden.length;
      else if (evento.key === "ArrowLeft") siguiente = (actual - 1 + orden.length) % orden.length;
      else if (evento.key === "Home") siguiente = 0;
      else if (evento.key === "End") siguiente = orden.length - 1;
      else return;
      evento.preventDefault();
      this.tab = orden[siguiente];
      this.$nextTick(() => document.getElementById(`virtual-tab-${this.tab}`)?.focus());
    },
    marcarTipo(evento) {
      const campo = evento.target;
      const invalido = campo.matches(":user-invalid");
      campo.setAttribute("aria-invalid", invalido ? "true" : "false");
      if (invalido) {
        campo.setAttribute("aria-describedby", "virtual-tipo-error");
      } else {
        campo.removeAttribute("aria-describedby");
      }
    },
    async consultar() {
      this.aviso = "";
      this.mensaje = "";
      this.consultando = true;
      try {
        const { data } = await axios.post(`${apiBaseUrl}/api/reservas-virtuales/consultar`, {
          email: this.email,
          tipo_documento: this.tipoDocumento,
          num_documento: this.numero,
        });
        this.paciente = data.paciente || "";
        this.servicios = data.servicios || [];
        this.agendas = data.agendas || [];
        this.historial = data.historial || [];
        if (!this.servicios.length) {
          this.aviso = "Este documento no tiene clases compradas.";
        }
      } catch (error) {
        this.paciente = "";
        this.servicios = [];
        this.agendas = [];
        this.historial = [];
        this.aviso = error?.response?.data?.error || "No se pudo consultar la disponibilidad.";
      } finally {
        this.consultando = false;
      }
    },
    textoDia(iso) {
      const [anio, mes, dia] = String(iso).split("-").map(Number);
      const fecha = new Date(anio, mes - 1, dia);
      return Number.isNaN(fecha.getTime())
        ? iso
        : fecha.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
    },
    textoHora(agenda) {
      return agenda.profesional ? `${agenda.hora} · ${agenda.profesional}` : agenda.hora;
    },
    abrirModal(servicio) {
      this.modal = { servicio, dia: "", agendaId: "", error: "" };
      this.$nextTick(() => this.$refs.dialogo?.showModal());
    },
    cerrarModal() {
      this.$refs.dialogo?.close();
    },
    alCerrarModal() {
      this.modal = null;
    },
    elegirDia() {
      // Si ese día hay una sola clase, queda elegida de una vez.
      this.modal.agendaId = this.clasesDelDia.length === 1 ? this.clasesDelDia[0].id : "";
      this.modal.error = "";
    },
    async programar() {
      const agenda = this.agendaModal;
      if (!agenda) {
        this.modal.error = this.modal?.dia ? "Elige la hora." : "Elige el día.";
        return;
      }
      if (this.programando) {
        return;
      }
      this.aviso = "";
      this.mensaje = "";
      this.modal.error = "";
      this.programando = agenda.id;
      try {
        const { data } = await axios.post(`${apiBaseUrl}/api/reservas-virtuales`, {
          email: this.email,
          tipo_documento: this.tipoDocumento,
          num_documento: this.numero,
          id_agenda: agenda.id,
        });
        const texto = `Tu clase quedó reservada el ${this.textoDia(data.fecha)} a las ${data.hora}.`;
        this.cerrarModal();
        await this.consultar();
        this.mensaje = texto;
      } catch (error) {
        if (this.modal) {
          this.modal.error = error?.response?.data?.error || "No se pudo programar la sesión.";
        }
      } finally {
        this.programando = "";
      }
    },
  },
};
</script>

<template>
  <main class="virtual">
    <h1>Reservas virtuales</h1>
    <p>Ingresa el correo y el documento de la compra. Puedes reservar las clases que todavía te quedan, cuando exista agenda.</p>
    <form class="virtual-acceso" @submit.prevent="consultar">
      <div class="virtual-campo">
        <label for="virtual-correo">Correo</label>
        <input id="virtual-correo" name="email" type="email" autocomplete="email" required v-model="email" />
      </div>
      <div class="virtual-campo">
        <label for="virtual-tipo">Tipo de documento</label>
        <select id="virtual-tipo" name="tipo_documento" required v-model="tipoDocumento" aria-invalid="false" @change="marcarTipo" @invalid="marcarTipo">
          <option value="" disabled>Selecciona</option>
          <option value="CC">CC</option>
          <option value="TI">TI</option>
          <option value="CE">CE</option>
          <option value="PA">PAS</option>
        </select>
        <p id="virtual-tipo-error" class="virtual-error">Elige el tipo de documento.</p>
      </div>
      <div class="virtual-campo">
        <label for="virtual-numero">Número</label>
        <input id="virtual-numero" name="num_documento" type="text" inputmode="numeric" autocomplete="off" required v-model="numero" />
      </div>
      <button class="btn btn-primary btn-sm" type="submit" :disabled="consultando">{{ consultando ? "Consultando…" : "Consultar" }}</button>
    </form>

    <p v-if="aviso" class="virtual-aviso" role="alert">{{ aviso }}</p>
    <p v-if="mensaje" class="virtual-ok" role="status">{{ mensaje }}</p>

    <section v-if="paciente" aria-labelledby="virtual-disponible">
      <h2 id="virtual-disponible">{{ paciente }}</h2>
      <div class="nav nav-tabs virtual-tabs" role="tablist" aria-label="Reservas del paciente">
        <button
          v-for="opcion in [{ id: 'disponibles', texto: 'Disponibles' }, { id: 'historial', texto: 'Historial' }]"
          :key="opcion.id"
          :id="`virtual-tab-${opcion.id}`"
          type="button"
          role="tab"
          class="nav-link"
          :class="{ active: tab === opcion.id }"
          :aria-selected="tab === opcion.id ? 'true' : 'false'"
          :aria-controls="`virtual-panel-${opcion.id}`"
          :tabindex="tab === opcion.id ? 0 : -1"
          @click="elegirTab(opcion.id)"
          @keydown="moverTab"
        >
          {{ opcion.texto }}
        </button>
      </div>

      <div
        v-show="tab === 'disponibles'"
        id="virtual-panel-disponibles"
        role="tabpanel"
        aria-labelledby="virtual-tab-disponibles"
        tabindex="0"
        class="virtual-panel"
      >
      <p v-if="!agendasPorServicio.length">No hay sesiones disponibles para programar. Revisa el historial.</p>
      <article v-for="servicio in agendasPorServicio" :key="servicio.agenda" class="virtual-servicio">
        <h3>{{ servicio.nombre }}</h3>
        <p>{{ servicio.restantes }} disponibles de {{ servicio.compradas }}. Programadas: {{ servicio.programadas }}.</p>
        <ul v-if="servicio.items && servicio.items.length" class="virtual-items" :aria-label="`${servicio.nombre} compradas`">
          <li v-for="item in servicio.items" :key="item.nombre" class="virtual-item">
            <img v-if="item.img" :src="item.img" alt="" width="64" height="64" loading="lazy" />
            <span v-else class="virtual-item-vacio" aria-hidden="true">{{ item.nombre.charAt(0) }}</span>
            <span><strong>{{ item.nombre }}</strong><br />{{ item.sesiones }} {{ item.sesiones === 1 ? "sesión" : "sesiones" }}</span>
          </li>
        </ul>
        <p v-if="!servicio.agendas.length">Todavía no hay clases publicadas para reservar.</p>
        <button v-else class="btn btn-primary btn-sm virtual-programar" type="button" @click="abrirModal(servicio)">
          Reservar clase
        </button>
      </article>
      </div>

      <div
        v-show="tab === 'historial'"
        id="virtual-panel-historial"
        role="tabpanel"
        aria-labelledby="virtual-tab-historial"
        tabindex="0"
        class="virtual-panel"
      >
        <template v-if="agotados.length">
          <h3>Paquetes agotados</h3>
          <article v-for="servicio in agotados" :key="servicio.agenda" class="virtual-servicio">
            <h4>{{ servicio.nombre }}</h4>
            <p>0 disponibles de {{ servicio.compradas }}. Programadas: {{ servicio.programadas }}.</p>
            <ul v-if="servicio.items && servicio.items.length" class="virtual-items" :aria-label="`${servicio.nombre} compradas`">
              <li v-for="item in servicio.items" :key="item.nombre" class="virtual-item">
                <img v-if="item.img" :src="item.img" alt="" width="64" height="64" loading="lazy" />
                <span v-else class="virtual-item-vacio" aria-hidden="true">{{ item.nombre.charAt(0) }}</span>
                <span><strong>{{ item.nombre }}</strong><br />{{ item.sesiones }} {{ item.sesiones === 1 ? "sesión" : "sesiones" }}</span>
              </li>
            </ul>
          </article>
        </template>

        <h3>Asignaciones</h3>
        <p v-if="!historial.length">Todavía no hay sesiones asignadas.</p>
        <div v-else class="table-shell" tabindex="0" role="region" aria-label="Sesiones asignadas">
          <table class="table table-sm virtual-historial" style="--tabla-c1: 'Fecha'; --tabla-c2: 'Hora'; --tabla-c3: 'Servicio'; --tabla-c4: 'Profesional'; --tabla-c5: 'Estado'">
            <caption class="visually-hidden">Sesiones asignadas al paciente</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Hora</th>
                <th scope="col">Servicio</th>
                <th scope="col">Profesional</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="cita in historial" :key="cita.id">
                <td>{{ cita.fecha }}</td>
                <td>{{ cita.hora }}</td>
                <td>{{ cita.nombre }}</td>
                <td>{{ cita.profesional || "—" }}</td>
                <td>{{ cita.estado || "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <dialog ref="dialogo" class="virtual-modal" aria-labelledby="virtual-modal-titulo" @close="alCerrarModal">
      <form v-if="modal" class="virtual-modal-form" @submit.prevent="programar">
        <h2 id="virtual-modal-titulo">Reservar clase</h2>
        <p>Te quedan {{ modal.servicio.restantes }} de {{ modal.servicio.compradas }}.</p>
        <div class="virtual-campo">
          <label for="virtual-modal-dia">Día</label>
          <select id="virtual-modal-dia" class="form-select form-select-sm" required v-model="modal.dia" @change="elegirDia">
            <option value="" disabled>Selecciona el día</option>
            <option v-for="dia in diasModal" :key="dia" :value="dia">{{ textoDia(dia) }}</option>
          </select>
        </div>
        <div class="virtual-campo">
          <label for="virtual-modal-hora">Hora de inicio</label>
          <select id="virtual-modal-hora" class="form-select form-select-sm" required v-model="modal.agendaId" :disabled="!modal.dia">
            <option value="" disabled>{{ modal.dia ? "Selecciona la hora" : "Primero elige el día" }}</option>
            <option v-for="agenda in clasesDelDia" :key="agenda.id" :value="agenda.id">{{ textoHora(agenda) }}</option>
          </select>
        </div>
        <p v-if="modal.error" class="virtual-aviso" role="alert">{{ modal.error }}</p>
        <div class="virtual-modal-acciones">
          <button class="btn btn-outline-secondary btn-sm" type="button" @click="cerrarModal">Cancelar</button>
          <button class="btn btn-primary btn-sm" type="submit" :disabled="!!programando">
            {{ programando ? "Programando…" : "Programar" }}
          </button>
        </div>
      </form>
    </dialog>
  </main>
</template>

<style scoped>
.virtual {
  container: virtual / inline-size;
  display: grid;
  gap: 0.8rem;
  max-inline-size: 52rem;
  margin: 1rem auto;
  padding: 0 1rem 2rem;
}

.virtual h1,
.virtual h2,
.virtual h3,
.virtual h4,
.virtual p {
  margin: 0;
}

.virtual-acceso,
.virtual-modal-form {
  display: grid;
  gap: 0.45rem;
}

.virtual-programar {
  justify-self: start;
}

.virtual-modal {
  inline-size: min(26rem, calc(100vw - 2rem));
  padding: 1rem;
  border: 0;
  border-radius: 0.7rem;
  box-shadow: 0 1rem 2.5rem rgb(0 0 0 / 0.25);
}

.virtual-modal::backdrop {
  background: rgb(0 0 0 / 0.45);
}

.virtual-modal h2 {
  font-size: 1.15rem;
}

.virtual-modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-block-start: 0.3rem;
}

.virtual-campo {
  display: grid;
  gap: 0.2rem;
  min-inline-size: 0;
}

.virtual-error {
  display: none;
  margin: 0;
  color: #9b1c1c;
  font-size: 0.75rem;
  font-weight: 700;
}

.virtual select:user-invalid {
  border-color: #9b1c1c;
}

.virtual select:user-invalid + .virtual-error {
  display: block;
}

.virtual input,
.virtual select {
  min-block-size: 1.85rem;
  font-size: 0.85rem;
}

.virtual-servicio {
  display: grid;
  gap: 0.35rem;
  padding: 0.6rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
  border-radius: 0.55rem;
}

.virtual-servicio ul {
  display: grid;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.virtual-panel {
  display: grid;
  gap: 0.6rem;
  padding-block-start: 0.4rem;
}

.virtual-tabs .nav-link {
  min-block-size: 2.25rem;
}

.virtual-historial {
  margin: 0;
  font-size: 0.85rem;
}

.virtual-historial td {
  font-variant-numeric: tabular-nums;
}

.virtual-servicio .virtual-items {
  grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr));
}

.virtual-item {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 0.85rem;
  min-inline-size: 0;
}

.virtual-item img,
.virtual-item-vacio {
  flex: none;
  inline-size: 4rem;
  block-size: 4rem;
  border-radius: 0.45rem;
}

.virtual-item img {
  object-fit: cover;
  background: color-mix(in srgb, var(--color-primario) 8%, white);
}

.virtual-item-vacio {
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
  color: var(--color-primario);
  font-size: 1.4rem;
  font-weight: 700;
  text-transform: uppercase;
}

.virtual-aviso {
  color: #9b1c1c;
  font-weight: 700;
}

.virtual-ok {
  color: var(--color-primario);
  font-weight: 700;
}

@container virtual (inline-size >= 36rem) {
  .virtual-acceso {
    grid-template-columns: minmax(0, 1.4fr) minmax(8rem, 0.8fr) minmax(8rem, 0.8fr) auto;
    align-items: end;
  }
}

@media (pointer: coarse) {
  .virtual .btn,
  .virtual input,
  .virtual select {
    min-block-size: 2.75rem;
  }
}
</style>
