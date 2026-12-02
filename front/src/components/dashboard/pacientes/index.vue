<script>
import axios from "axios";
import { apiBaseUrl, authHeaders } from "@/api/session";

function pesos(valor) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(valor) || 0);
}

export default {
  name: "PacientesAdmin",
  data: () => ({
    q: "",
    resultados: [],
    expediente: null,
    aviso: "",
    buscando: false,
    cargando: false,
    seccion: "",
    confirmarId: "",
    cancelando: "",
    avisoModal: "",
    okModal: "",
  }),
  computed: {
    hoy() {
      const ahora = new Date();
      return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
    },
    resumen() {
      const e = this.expediente;
      if (!e) return null;
      const planes = e.planes || [];
      const reservas = e.reservas || [];
      const compras = e.compras || [];
      const historias = e.historias || [];
      const proximas = reservas
        .filter((cita) => String(cita.fecha || "").slice(0, 10) >= this.hoy && this.esPendiente(cita.estado))
        .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`));
      return {
        planes: {
          disponibles: planes.reduce((suma, plan) => suma + (Number(plan.disponibles) || 0), 0),
          compradas: planes.reduce((suma, plan) => suma + (Number(plan.compradas) || 0), 0),
        },
        reservas: {
          total: reservas.length,
          asistidas: reservas.filter((cita) => String(cita.estado).toUpperCase() === "SI").length,
          proximas: proximas.length,
          siguiente: proximas[0] || null,
        },
        compras: {
          total: compras.length,
          valor: compras.reduce((suma, compra) => suma + (Number(compra.total) || 0), 0),
          ultima: compras[0]?.fecha || "",
        },
        historias: {
          total: historias.length,
          ultima: historias[0]?.fecha || "",
        },
      };
    },
    tituloSeccion() {
      return {
        datos: "Datos personales",
        planes: "Planes",
        reservas: "Reservas",
        compras: "Compras",
        historias: "Historias clínicas",
      }[this.seccion] || "";
    },
  },
  methods: {
    pesos,
    esPendiente(estado) {
      return !["SI", "NO", "CANCELADA", "CANCELADO"].includes(String(estado || "").trim().toUpperCase());
    },
    textoEstado(estado) {
      const valor = String(estado || "").trim().toUpperCase();
      if (valor === "SI") return "Asistió";
      if (valor === "NO") return "No asistió";
      if (valor === "0" || valor === "RESERVADA") return "Agendada";
      if (valor === "CANCELADA" || valor === "CANCELADO") return "Cancelada";
      return estado || "—";
    },
    textoTipo(tipo) {
      if (tipo === "clases") return "Clase";
      if (tipo === "consulta") return "Consulta";
      if (tipo === "fisioterapia") return "Fisioterapia";
      return tipo || "—";
    },
    fechaCorta(iso) {
      const [anio, mes, dia] = String(iso || "").slice(0, 10).split("-").map(Number);
      if (!anio) return "—";
      return new Date(anio, mes - 1, dia).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
    },
    esAgendada(estado) {
      const valor = String(estado || "").trim().toLowerCase();
      return valor === "0" || valor === "reservada";
    },
    pedirCancelar(cita) {
      this.confirmarId = cita.id;
      this.avisoModal = "";
      this.okModal = "";
    },
    async cancelarReserva(cita) {
      if (this.cancelando) return;
      this.cancelando = cita.id;
      this.avisoModal = "";
      this.okModal = "";
      try {
        await axios.post(
          `${apiBaseUrl}/api/pacientes/${this.expediente.paciente.id}/reservas/${cita.id}/cancelar`,
          {},
          { headers: authHeaders() }
        );
        const { data } = await axios.get(`${apiBaseUrl}/api/pacientes/${this.expediente.paciente.id}/expediente`, {
          headers: authHeaders(),
        });
        this.expediente = data;
        this.okModal = `Reserva del ${this.fechaCorta(cita.fecha)} ${cita.hora || ""} cancelada. La sesión volvió al saldo de ${this.textoTipo(cita.tipo).toLowerCase()}.`;
      } catch (error) {
        this.avisoModal = error?.response?.data?.error || "No se pudo cancelar la reserva.";
      } finally {
        this.cancelando = "";
        this.confirmarId = "";
      }
    },
    abrirSeccion(seccion) {
      this.confirmarId = "";
      this.avisoModal = "";
      this.okModal = "";
      this.seccion = seccion;
      this.$nextTick(() => this.$refs.dialogo?.showModal());
    },
    cerrarSeccion() {
      this.$refs.dialogo?.close();
    },
    nombre(paciente) {
      return [paciente.name1, paciente.name2, paciente.apell1, paciente.apell2].filter(Boolean).join(" ");
    },
    async buscar() {
      this.aviso = "";
      this.expediente = null;
      this.buscando = true;
      try {
        const { data } = await axios.get(`${apiBaseUrl}/api/pacientes/buscar`, {
          params: { q: this.q.trim() },
          headers: authHeaders(),
        });
        this.resultados = data;
        if (!data.length) {
          this.aviso = "No hay pacientes con ese dato.";
        }
      } catch (error) {
        this.resultados = [];
        this.aviso = error?.response?.data?.error || "No se pudo consultar.";
      } finally {
        this.buscando = false;
      }
    },
    async abrir(paciente) {
      this.aviso = "";
      this.cargando = true;
      try {
        const { data } = await axios.get(`${apiBaseUrl}/api/pacientes/${paciente.id}/expediente`, {
          headers: authHeaders(),
        });
        this.expediente = data;
      } catch (error) {
        this.expediente = null;
        this.aviso = error?.response?.data?.error || "No se pudo abrir el paciente.";
      } finally {
        this.cargando = false;
      }
    },
  },
};
</script>

<template>
  <main class="pacientes">
    <h1>Pacientes</h1>
    <p>Consulta un paciente y revisa sus datos, planes, reservas, compras e historias.</p>
    <form class="pacientes-buscar" @submit.prevent="buscar">
      <div>
        <label for="paciente-q">Nombre, documento, correo o celular</label>
        <input id="paciente-q" v-model="q" name="q" type="search" minlength="2" required autocomplete="off" />
      </div>
      <button class="btn btn-primary btn-sm" type="submit" :disabled="buscando">{{ buscando ? "Consultando…" : "Consultar" }}</button>
    </form>
    <p v-if="aviso" class="pacientes-aviso" role="alert">{{ aviso }}</p>
    <ul v-if="resultados.length" class="pacientes-lista">
      <li v-for="paciente in resultados" :key="paciente.id">
        <button type="button" @click="abrir(paciente)">
          <strong>{{ nombre(paciente) }}</strong>
          <span>{{ paciente.numdoc }}</span>
        </button>
      </li>
    </ul>
    <p v-if="cargando">Cargando la información…</p>

    <section v-if="expediente" class="pacientes-ficha" aria-labelledby="paciente-nombre">
      <h2 id="paciente-nombre">{{ nombre(expediente.paciente) }}</h2>
      <p class="pacientes-sub">{{ expediente.paciente.tipo_documento }} {{ expediente.paciente.numdoc }}</p>

      <ul class="pacientes-cards">
        <li>
          <button type="button" class="pacientes-card" data-tono="datos" @click="abrirSeccion('datos')">
            <span class="pacientes-card-cabeza">
              <span class="pacientes-card-icono" aria-hidden="true"><i class="bi bi-person-vcard"></i></span>
              <span class="pacientes-card-titulo">Datos personales</span>
            </span>
            <span class="pacientes-card-linea">{{ expediente.paciente.celular || "Sin celular" }}</span>
            <span class="pacientes-card-linea">{{ expediente.paciente.email || "Sin correo" }}</span>
            <span class="pacientes-card-ver">Ver datos</span>
          </button>
        </li>
        <li>
          <button type="button" class="pacientes-card" data-tono="planes" @click="abrirSeccion('planes')">
            <span class="pacientes-card-cabeza">
              <span class="pacientes-card-icono" aria-hidden="true"><i class="bi bi-clipboard2-check"></i></span>
              <span class="pacientes-card-titulo">Planes</span>
            </span>
            <span class="pacientes-card-numero">{{ resumen.planes.disponibles }}</span>
            <span class="pacientes-card-linea">
              {{ resumen.planes.disponibles === 1 ? "sesión disponible" : "sesiones disponibles" }} de {{ resumen.planes.compradas }}
            </span>
            <span class="pacientes-card-ver">Ver planes</span>
          </button>
        </li>
        <li>
          <button type="button" class="pacientes-card" data-tono="reservas" @click="abrirSeccion('reservas')">
            <span class="pacientes-card-cabeza">
              <span class="pacientes-card-icono" aria-hidden="true"><i class="bi bi-calendar2-check"></i></span>
              <span class="pacientes-card-titulo">Reservas</span>
            </span>
            <span class="pacientes-card-numero">{{ resumen.reservas.total }}</span>
            <span class="pacientes-card-linea">{{ resumen.reservas.asistidas }} asistidas · {{ resumen.reservas.proximas }} próximas</span>
            <span v-if="resumen.reservas.siguiente" class="pacientes-card-linea">
              Siguiente: {{ fechaCorta(resumen.reservas.siguiente.fecha) }} {{ resumen.reservas.siguiente.hora }}
            </span>
            <span class="pacientes-card-ver">Ver reservas</span>
          </button>
        </li>
        <li>
          <button type="button" class="pacientes-card" data-tono="compras" @click="abrirSeccion('compras')">
            <span class="pacientes-card-cabeza">
              <span class="pacientes-card-icono" aria-hidden="true"><i class="bi bi-receipt"></i></span>
              <span class="pacientes-card-titulo">Compras</span>
            </span>
            <span class="pacientes-card-numero">{{ pesos(resumen.compras.valor) }}</span>
            <span class="pacientes-card-linea">
              {{ resumen.compras.total }} {{ resumen.compras.total === 1 ? "factura" : "facturas" }}<template v-if="resumen.compras.ultima"> · última {{ fechaCorta(resumen.compras.ultima) }}</template>
            </span>
            <span class="pacientes-card-ver">Ver compras</span>
          </button>
        </li>
        <li>
          <button type="button" class="pacientes-card" data-tono="historias" @click="abrirSeccion('historias')">
            <span class="pacientes-card-cabeza">
              <span class="pacientes-card-icono" aria-hidden="true"><i class="bi bi-file-earmark-medical"></i></span>
              <span class="pacientes-card-titulo">Historias clínicas</span>
            </span>
            <span class="pacientes-card-numero">{{ resumen.historias.total }}</span>
            <span class="pacientes-card-linea">
              <template v-if="resumen.historias.ultima">Última: {{ fechaCorta(resumen.historias.ultima) }}</template>
              <template v-else>Sin historias</template>
            </span>
            <span class="pacientes-card-ver">Ver historias</span>
          </button>
        </li>
      </ul>
    </section>

    <dialog ref="dialogo" class="pacientes-modal" aria-labelledby="pacientes-modal-titulo" @close="seccion = ''">
      <div v-if="expediente && seccion" class="pacientes-modal-cuerpo">
        <header class="pacientes-modal-cabeza">
          <div>
            <h2 id="pacientes-modal-titulo">{{ tituloSeccion }}</h2>
            <p>{{ nombre(expediente.paciente) }}</p>
          </div>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="cerrarSeccion">Cerrar</button>
        </header>

        <dl v-if="seccion === 'datos'">
          <div><dt>Documento</dt><dd>{{ expediente.paciente.tipo_documento }} {{ expediente.paciente.numdoc }}</dd></div>
          <div><dt>Correo</dt><dd>{{ expediente.paciente.email || "—" }}</dd></div>
          <div><dt>Celular</dt><dd>{{ expediente.paciente.celular || "—" }}</dd></div>
          <div><dt>Dirección</dt><dd>{{ expediente.paciente.dir || "—" }}</dd></div>
          <div><dt>Nacimiento</dt><dd>{{ expediente.paciente.fnacimiento || "—" }}</dd></div>
          <div><dt>Sexo</dt><dd>{{ expediente.paciente.sexo || "—" }}</dd></div>
        </dl>

        <template v-else-if="seccion === 'planes'">
          <p v-if="!expediente.planes.length">No tiene clases, consultas ni fisioterapias compradas.</p>
          <div v-else class="table-shell" tabindex="0" role="region" aria-labelledby="planes-titulo">
            <table style="--tabla-c1: 'Plan'; --tabla-c2: 'Compradas'; --tabla-c3: 'Programadas'; --tabla-c4: 'Disponibles'">
              <caption id="planes-titulo" class="visually-hidden">Planes comprados</caption>
              <thead><tr><th>Plan</th><th>Compradas</th><th>Programadas</th><th>Disponibles</th></tr></thead>
              <tbody>
                <tr v-for="plan in expediente.planes" :key="plan.categoria">
                  <td>{{ plan.nombre }}</td><td>{{ plan.compradas }}</td><td>{{ plan.programadas }}</td><td>{{ plan.disponibles }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-else-if="seccion === 'reservas'">
          <p v-if="okModal" class="pacientes-ok" role="status">{{ okModal }}</p>
          <p v-if="avisoModal" class="pacientes-aviso" role="alert">{{ avisoModal }}</p>
          <p v-if="!expediente.reservas.length">No tiene reservas.</p>
          <div v-else class="table-shell" tabindex="0" role="region" aria-labelledby="reservas-titulo">
            <table style="--tabla-c1: 'Fecha'; --tabla-c2: 'Hora'; --tabla-c3: 'Tipo'; --tabla-c4: 'Estado'; --tabla-c5: 'Profesional'; --tabla-c6: 'Acción'">
              <caption id="reservas-titulo" class="visually-hidden">Reservas</caption>
              <thead><tr><th>Fecha</th><th>Hora</th><th>Tipo</th><th>Estado</th><th>Profesional</th><th>Acción</th></tr></thead>
              <tbody>
                <tr v-for="(cita, indice) in expediente.reservas" :key="cita.id || indice">
                  <td>{{ cita.fecha || "—" }}</td>
                  <td>{{ cita.hora || "—" }}</td>
                  <td>{{ textoTipo(cita.tipo) }}</td>
                  <td>{{ textoEstado(cita.estado) }}</td>
                  <td>{{ cita.profesional || "—" }}</td>
                  <td>
                    <template v-if="esAgendada(cita.estado) && cita.id">
                      <div v-if="confirmarId === cita.id" class="pacientes-confirmar">
                        <span>¿Cancelar?</span>
                        <button type="button" class="btn btn-danger btn-sm" :disabled="!!cancelando" @click="cancelarReserva(cita)">
                          {{ cancelando === cita.id ? "Cancelando…" : "Sí, cancelar" }}
                        </button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!!cancelando" @click="confirmarId = ''">No</button>
                      </div>
                      <button v-else type="button" class="btn btn-outline-danger btn-sm" @click="pedirCancelar(cita)">Cancelar</button>
                    </template>
                    <span v-else aria-hidden="true">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-else-if="seccion === 'compras'">
          <p v-if="!expediente.compras.length">No tiene compras.</p>
          <article v-for="compra in expediente.compras" :key="compra.idfact" class="pacientes-compra">
            <h3>Factura {{ compra.idfact }} · {{ compra.fecha }} · {{ pesos(compra.total) }}</h3>
            <div class="table-shell" tabindex="0" role="region" :aria-label="`Factura ${compra.idfact}`">
              <table style="--tabla-c1: 'Categoría'; --tabla-c2: 'Nombre'; --tabla-c3: 'Cantidad'; --tabla-c4: 'Valor'">
                <caption class="visually-hidden">Detalle de la factura {{ compra.idfact }}</caption>
                <thead><tr><th>Categoría</th><th>Nombre</th><th>Cantidad</th><th>Valor</th></tr></thead>
                <tbody>
                  <tr v-for="(linea, indice) in compra.lineas" :key="indice">
                    <td>{{ linea.categoria || "—" }}</td>
                    <td>{{ linea.nombre }}<template v-if="linea.combo"> · {{ linea.combo }}</template></td>
                    <td>{{ linea.cant }}</td>
                    <td>{{ pesos(linea.subt) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        </template>

        <template v-else-if="seccion === 'historias'">
          <p v-if="!expediente.historias.length">No tiene historias clínicas.</p>
          <ul v-else class="pacientes-historias">
            <li v-for="historia in expediente.historias" :key="historia.id">
              {{ historia.fecha ? fechaCorta(historia.fecha) : "Sin fecha" }} · {{ historia.tipo_c || "Historia" }}
            </li>
          </ul>
        </template>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.pacientes {
  container: pacientes / inline-size;
  display: grid;
  gap: 0.8rem;
  max-inline-size: 64rem;
}

.pacientes h1,
.pacientes h2,
.pacientes h3,
.pacientes h4,
.pacientes p {
  margin: 0;
}

.pacientes-buscar {
  display: grid;
  gap: 0.45rem;
  align-items: end;
}

.pacientes-buscar div {
  display: grid;
  gap: 0.2rem;
  min-inline-size: 0;
}

.pacientes input,
.pacientes-lista button {
  min-block-size: 1.85rem;
  font: inherit;
  font-size: 0.85rem;
}

.pacientes-aviso {
  color: #9b1c1c;
  font-weight: 700;
}

.pacientes-lista {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pacientes-lista button {
  display: flex;
  justify-content: space-between;
  gap: 0.6rem;
  inline-size: 100%;
  padding: 0.35rem 0.55rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, white);
  border-radius: 0.45rem;
  background: #fff;
  text-align: start;
}

.pacientes-ficha,
.pacientes dl {
  display: grid;
  gap: 0.55rem;
}

.pacientes dl {
  grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr));
  margin: 0;
}

.pacientes dl div {
  min-inline-size: 0;
}

.pacientes dt {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-primario);
}

.pacientes dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.pacientes-compra {
  display: grid;
  gap: 0.3rem;
}

.pacientes-compra h3 {
  margin: 0;
  font-size: 0.95rem;
}

.pacientes-sub {
  color: color-mix(in srgb, currentColor 65%, transparent);
  font-size: 0.85rem;
}

.pacientes-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(12.5rem, 100%), 1fr));
  gap: 0.7rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Cada tarjeta toma un tono derivado de la paleta del tema (primario y acento),
   así cambia sola cuando se cambia la apariencia. --tono-texto oscurece el tono
   con el color de texto para que los textos tengan buen contraste. */
.pacientes-card {
  --tono: var(--color-primario);
  --tono-texto: color-mix(in oklab, var(--tono) 62%, var(--color-texto));
  position: relative;
  display: grid;
  align-content: start;
  gap: 0.2rem;
  inline-size: 100%;
  block-size: 100%;
  padding: 0.95rem 0.9rem 0.8rem;
  overflow: hidden;
  border: 1px solid color-mix(in oklab, var(--tono) 26%, white);
  border-radius: 0.7rem;
  background: linear-gradient(to bottom, color-mix(in oklab, var(--tono) 7%, white), #fff 60%);
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
}

.pacientes-card::before {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  block-size: 4px;
  background: var(--tono);
}

.pacientes-card[data-tono="datos"] {
  --tono: var(--color-primario);
}

.pacientes-card[data-tono="planes"] {
  --tono: var(--color-acento);
}

.pacientes-card[data-tono="reservas"] {
  --tono: color-mix(in oklab, var(--color-primario) 50%, var(--color-acento));
}

.pacientes-card[data-tono="compras"] {
  --tono: color-mix(in oklab, var(--color-acento) 70%, var(--color-texto));
}

.pacientes-card[data-tono="historias"] {
  --tono: color-mix(in oklab, var(--color-primario) 70%, var(--color-texto));
}

.pacientes-card:hover {
  border-color: var(--tono);
  box-shadow: 0 0.35rem 1rem color-mix(in oklab, var(--tono) 18%, transparent);
}

@media (prefers-reduced-motion: no-preference) {
  .pacientes-card:hover {
    transform: translateY(-2px);
  }
}

.pacientes-card:focus-visible {
  outline: 2px solid var(--tono-texto);
  outline-offset: 2px;
}

.pacientes-card-cabeza {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-block-end: 0.2rem;
}

.pacientes-card-icono {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 2.1rem;
  block-size: 2.1rem;
  border-radius: 0.55rem;
  background: color-mix(in oklab, var(--tono) 16%, white);
  color: var(--tono-texto);
  font-size: 1.1rem;
}

.pacientes-card-titulo {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--tono-texto);
}

.pacientes-card-numero {
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.pacientes-card-linea {
  font-size: 0.82rem;
  overflow-wrap: anywhere;
}

.pacientes-card-ver {
  margin-block-start: 0.35rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--tono-texto);
}

.pacientes-modal {
  inline-size: min(48rem, calc(100vw - 2rem));
  max-block-size: calc(100dvh - 2rem);
  padding: 0;
  border: 0;
  border-radius: 0.8rem;
  box-shadow: 0 1rem 2.5rem rgb(0 0 0 / 0.25);
}

.pacientes-modal::backdrop {
  background: rgb(0 0 0 / 0.45);
}

.pacientes-modal-cuerpo {
  display: grid;
  gap: 0.7rem;
  padding: 1rem;
}

.pacientes-modal-cabeza {
  position: sticky;
  inset-block-start: -1rem;
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 1rem;
  margin: -1rem -1rem 0;
  padding: 1rem;
  background: #fff;
  border-block-end: 1px solid color-mix(in srgb, var(--color-primario) 15%, white);
}

.pacientes-modal h2 {
  font-size: 1.15rem;
}

.pacientes-ok {
  color: var(--color-primario);
  font-weight: 700;
}

.pacientes-confirmar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
}

.pacientes-historias {
  display: grid;
  gap: 0.3rem;
  margin: 0;
  padding-inline-start: 1.1rem;
}

.pacientes table caption {
  caption-side: top;
  text-align: start;
  font-weight: 700;
  padding-block-end: 0.25rem;
}

@container pacientes (inline-size >= 36rem) {
  .pacientes-buscar {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}

/* Celular: el modal usa casi todo el ancho y el encabezado se compacta. */
@media (max-width: 36rem) {
  .pacientes-modal {
    inline-size: calc(100vw - 1rem);
    max-block-size: calc(100dvh - 1rem);
  }

  .pacientes-modal-cuerpo {
    padding: 0.8rem;
  }

  .pacientes-modal-cabeza {
    inset-block-start: -0.8rem;
    margin: -0.8rem -0.8rem 0;
    padding: 0.8rem;
  }

  .pacientes-cards {
    grid-template-columns: repeat(auto-fill, minmax(min(10rem, 100%), 1fr));
    gap: 0.55rem;
  }

  .pacientes-card {
    padding: 0.8rem 0.75rem 0.7rem;
  }

  .pacientes-card-numero {
    font-size: 1.35rem;
  }
}

@media (pointer: coarse) {
  .pacientes input,
  .pacientes button {
    min-block-size: 2.75rem;
  }
}
</style>
