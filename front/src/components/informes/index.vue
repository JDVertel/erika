<script>
import axios from "axios";
import localApi from "@/api/localApi";
import { apiBaseUrl, authHeaders } from "@/api/session";

const http = axios.create({ baseURL: apiBaseUrl });
http.interceptors.request.use((config) => {
  config.headers = { ...config.headers, ...authHeaders() };
  return config;
});

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

function lista(valor) {
  if (Array.isArray(valor)) return valor;
  if (valor && typeof valor === "object") return Object.values(valor);
  return [];
}

function diaDe(valor) {
  return String(valor || "").slice(0, 10);
}

function enRango(fecha, desde, hasta) {
  const dia = diaDe(fecha);
  if (!dia) return false;
  if (desde && dia < desde) return false;
  if (hasta && dia > hasta) return false;
  return true;
}

function nombrePersona(persona) {
  if (!persona) return "";
  return [persona.name1, persona.name2, persona.apell1, persona.apell2].filter(Boolean).join(" ");
}

function textoMomento(valor) {
  const texto = String(valor || "");
  const match = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!match) return texto || "—";
  const fecha = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] || 0), Number(match[5] || 0));
  const opciones = match[4] ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
  return new Intl.DateTimeFormat("es", opciones).format(fecha);
}

function etiquetaEstado(estado) {
  if (estado === "SI") return "Asistió";
  if (estado === "NO") return "No asistió";
  if (estado === "0" || estado === "reservada") return "Reservada";
  return estado || "Sin estado";
}

function esArticulo(linea) {
  return String(linea?.categoria || "").toLowerCase() === "producto";
}

function etiquetaCategoria(categoria) {
  if (categoria === "producto") return "Artículo";
  if (categoria === "clase") return "Clase";
  if (categoria === "servicio" || categoria === "consulta") return "Consulta";
  if (categoria === "fisioterapia" || categoria === "terapia") return "Fisioterapia";
  return categoria || "Sin categoría";
}

function resumir(facturas) {
  const lineas = facturas.flatMap((factura) => lista(factura.detalle));
  const total = lineas.reduce((suma, linea) => suma + Number(linea.subt || 0), 0);
  return {
    facturas: facturas.length,
    lineas: lineas.length,
    total,
    promedio: facturas.length ? total / facturas.length : 0,
  };
}

function facturasPorTipo(facturas, articulos) {
  return facturas
    .map((factura) => ({
      ...factura,
      detalle: lista(factura.detalle).filter((linea) => esArticulo(linea) === articulos),
    }))
    .filter((factura) => factura.detalle.length);
}

export default {
  data: () => ({
    tipo: "facturacion",
    desde: "",
    hasta: "",
    profesional: "",
    generando: false,
    aviso: "",
    tipoListo: "",
    abierta: "",
    paraPdf: false,
    profesionales: [],
    pacientes: [],
    facturas: [],
    agendas: [],
    citas: [],
    movimientos: [],
    abiertos: [],
  }),
  computed: {
    facturasAtencion() {
      return facturasPorTipo(this.facturas, false);
    },
    facturasArticulo() {
      return facturasPorTipo(this.facturas, true);
    },
    resumenFactura() {
      return resumir(this.facturasAtencion);
    },
    resumenArticulo() {
      const base = resumir(this.facturasArticulo);
      const unidades = (tipo) => this.movimientos
        .filter((item) => item.tipo === tipo)
        .reduce((suma, item) => suma + (Number(item.cantidad) || 0), 0);
      const costos = this.facturasArticulo.flatMap((factura) => lista(factura.detalle)).map((linea) => this.costoLinea(linea));
      const conocidos = costos.filter((costo) => costo !== null);
      const compra = conocidos.reduce((suma, costo) => suma + costo, 0);
      const ventaConCosto = this.facturasArticulo.flatMap((factura) => lista(factura.detalle)).reduce((suma, linea) => {
        return this.costoLinea(linea) === null ? suma : suma + Number(linea.subt || 0);
      }, 0);
      return {
        ...base,
        vendidas: unidades("salida"),
        ingresadas: unidades("entrada"),
        compra: conocidos.length ? compra : null,
        ganancia: conocidos.length ? ventaConCosto - compra : null,
      };
    },
    categoriasFactura() {
      const grupos = new Map();
      this.facturasAtencion.flatMap((factura) => lista(factura.detalle)).forEach((linea) => {
        const clave = etiquetaCategoria(linea.categoria);
        const actual = grupos.get(clave) || { nombre: clave, cantidad: 0, total: 0 };
        actual.cantidad += Number(linea.cant || 0);
        actual.total += Number(linea.subt || 0);
        grupos.set(clave, actual);
      });
      return [...grupos.values()].sort((a, b) => b.total - a.total);
    },
    articulosVendidos() {
      const grupos = new Map();
      this.facturasArticulo.flatMap((factura) => lista(factura.detalle)).forEach((linea) => {
        const nombre = linea.nombre || "Artículo";
        const actual = grupos.get(nombre) || { nombre, cantidad: 0, total: 0, compra: null, ganancia: null };
        actual.cantidad += Number(linea.cant || 0);
        actual.total += Number(linea.subt || 0);
        const costo = this.costoLinea(linea);
        if (costo !== null) {
          actual.compra = (actual.compra || 0) + costo;
          actual.ganancia = (actual.ganancia || 0) + Number(linea.subt || 0) - costo;
        }
        grupos.set(nombre, actual);
      });
      return [...grupos.values()].sort((a, b) => b.total - a.total);
    },
    vendedoresFactura() {
      return this.vendedoresDe(this.facturasAtencion);
    },
    vendedoresArticulo() {
      return this.vendedoresDe(this.facturasArticulo);
    },
    diasAgenda() {
      return [...this.agendas]
        .map((agenda) => ({
          ...agenda,
          citas: this.citas.filter((cita) => cita.id_agenda === agenda.id),
        }))
        .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    },
    citasSueltas() {
      const ids = new Set(this.agendas.map((agenda) => agenda.id));
      return this.citas.filter((cita) => !cita.id_agenda || !ids.has(cita.id_agenda));
    },
    resumenAgenda() {
      const citas = this.diasAgenda.reduce((suma, dia) => suma + dia.citas.length, 0) + this.citasSueltas.length;
      const profesionales = new Set(this.diasAgenda.map((dia) => dia.id_profesional).filter(Boolean));
      return { dias: this.diasAgenda.length, profesionales: profesionales.size, citas };
    },
    citasOrdenadas() {
      return [...this.citas].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.hora).localeCompare(String(a.hora)));
    },
    resumenAsistencia() {
      const total = this.citas.length;
      const asistio = this.citas.filter((cita) => cita.estado === "SI").length;
      const noAsistio = this.citas.filter((cita) => cita.estado === "NO").length;
      const reservada = this.citas.filter((cita) => cita.estado === "0" || cita.estado === "reservada").length;
      const otras = total - asistio - noAsistio - reservada;
      const base = asistio + noAsistio;
      return {
        total,
        asistio,
        noAsistio,
        reservada,
        otras,
        porcentaje: base ? Math.round((asistio / base) * 100) : null,
      };
    },
    registrosEntrada() {
      const grupos = new Map();
      this.movimientos
        .filter((item) => item.tipo === "entrada")
        .forEach((item) => {
          const clave = item.numero_ingreso ? `orden-${item.numero_ingreso}` : `mov-${item.id}`;
          if (!grupos.has(clave)) {
            grupos.set(clave, {
              clave,
              cuando: item.ocurrido_en,
              titulo: item.numero_ingreso ? `Orden ${item.numero_ingreso}` : "Entrada",
              quien: item.nombre_usuario || "—",
              total: 0,
              lineas: [],
            });
          }
          const grupo = grupos.get(clave);
          grupo.total += Number(item.cantidad) || 0;
          grupo.lineas.push(item);
          if (String(item.ocurrido_en) > String(grupo.cuando)) grupo.cuando = item.ocurrido_en;
        });
      return [...grupos.values()].sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)));
    },
    salidasSinFactura() {
      const facturas = new Set(this.facturas.map((factura) => String(factura.idfact || "")));
      return this.movimientos.filter((item) => item.tipo === "salida" && !facturas.has(String(item.idfact || "")));
    },
    todasAbiertas() {
      return this.registrosEntrada.length > 0 && this.registrosEntrada.every((registro) => this.abiertos.includes(registro.clave));
    },
  },
  created() {
    this.cargarCatalogos();
  },
  methods: {
    textoMomento,
    etiquetaEstado,
    etiquetaCategoria,
    pesos(valor) {
      return pesos.format(Number(valor || 0));
    },
    totalFactura(factura) {
      return lista(factura.detalle).reduce((suma, linea) => suma + Number(linea.subt || 0), 0);
    },
    nombrePaciente(id) {
      return nombrePersona(this.pacientes.find((paciente) => paciente.id === id)) || "Paciente sin nombre";
    },
    documentoPaciente(id) {
      return this.pacientes.find((paciente) => paciente.id === id)?.numdoc || "—";
    },
    nombreProfesional(id) {
      return nombrePersona(this.profesionales.find((profesional) => profesional.id === id)) || "Profesional";
    },
    vendedoresDe(facturas) {
      const grupos = new Map();
      facturas.forEach((factura) => {
        const nombre = factura.nombre_usuario || "Sin vendedor";
        const total = lista(factura.detalle).reduce((suma, linea) => suma + Number(linea.subt || 0), 0);
        const actual = grupos.get(nombre) || { nombre, facturas: 0, total: 0 };
        actual.facturas += 1;
        actual.total += total;
        grupos.set(nombre, actual);
      });
      return [...grupos.values()].sort((a, b) => b.total - a.total);
    },
    async cargarCatalogos() {
      try {
        const [profesionales, pacientes] = await Promise.all([
          localApi.get("/profesionales.json"),
          localApi.get("/pacientes.json"),
        ]);
        this.profesionales = lista(profesionales.data);
        this.pacientes = lista(pacientes.data);
      } catch (error) {
        this.aviso = error?.response?.data?.error || "";
      }
    },
    async generar() {
      if (this.generando) return;
      if (!this.desde || !this.hasta) {
        this.aviso = "Elige la fecha de inicio y la fecha final.";
        return;
      }
      if (this.desde > this.hasta) {
        this.aviso = "La fecha inicial queda después de la final.";
        return;
      }
      this.generando = true;
      this.aviso = "";
      this.abierta = "";
      this.abiertos = [];
      try {
        if (this.tipo === "facturacion" || this.tipo === "articulos") await this.cargarFacturacion();
        if (this.tipo === "agendamiento") await this.cargarAgendamiento();
        if (this.tipo === "asistencias") await this.cargarAsistencias();
        this.tipoListo = this.tipo;
      } catch (error) {
        this.tipoListo = "";
        this.aviso = error?.response?.data?.error || "No se pudo generar el informe.";
      } finally {
        this.generando = false;
      }
    },
    async cargarFacturacion() {
      const [facturas, inventario] = await Promise.all([
        localApi.get("/facturas.json", {
          params: { fechaInicio: this.desde, fechaFin: this.hasta },
        }),
        http.get("/api/inventario/informe", {
          params: { desde: this.desde, hasta: this.hasta },
        }),
      ]);
      this.facturas = lista(facturas.data).filter((factura) => enRango(factura.fecha, this.desde, this.hasta));
      this.movimientos = lista(inventario.data?.movimientos).filter((item) => enRango(item.ocurrido_en, this.desde, this.hasta));
    },
    costoLinea(linea) {
      if (linea?.precio_compra === null || linea?.precio_compra === undefined || linea?.precio_compra === "") return null;
      const unitario = Number(linea.precio_compra);
      if (!Number.isFinite(unitario)) return null;
      return unitario * Number(linea?.cant || 0);
    },
    gananciaLinea(linea) {
      const costo = this.costoLinea(linea);
      if (costo === null) return null;
      return Number(linea?.subt || 0) - costo;
    },
    salidaDeLinea(factura, linea, indice) {
      if (String(linea?.categoria || "").toLowerCase() !== "producto") return null;
      const nombre = String(linea.nombre || "").trim().toLowerCase();
      const previas = lista(factura.detalle)
        .slice(0, indice)
        .filter((item) => String(item?.categoria || "").toLowerCase() === "producto" && String(item.nombre || "").trim().toLowerCase() === nombre)
        .length;
      const salidas = this.movimientos.filter((item) => item.tipo === "salida" && String(item.idfact) === String(factura.idfact) && String(item.producto || "").trim().toLowerCase() === nombre);
      return salidas[previas] || null;
    },
    async cargarAgendamiento() {
      const paramsAgenda = { fecha_desde: this.desde, fecha_hasta: this.hasta };
      const paramsCita = { fecha_desde: this.desde, fecha_hasta: this.hasta };
      if (this.profesional) {
        paramsAgenda.id_profesional = this.profesional;
        paramsCita.idprofesional = this.profesional;
      }
      const [agendas, citas] = await Promise.all([
        localApi.get("/agendas.json", { params: paramsAgenda }),
        localApi.get("/citas.json", { params: paramsCita }),
      ]);
      this.agendas = lista(agendas.data).filter((agenda) => enRango(agenda.fecha, this.desde, this.hasta) && (!this.profesional || agenda.id_profesional === this.profesional));
      this.citas = lista(citas.data).filter((cita) => enRango(cita.fecha, this.desde, this.hasta) && (!this.profesional || cita.idprofesional === this.profesional));
    },
    async cargarAsistencias() {
      const params = { fecha_desde: this.desde, fecha_hasta: this.hasta };
      if (this.profesional) params.idprofesional = this.profesional;
      const { data } = await localApi.get("/citas.json", { params });
      this.citas = lista(data).filter((cita) => enRango(cita.fecha, this.desde, this.hasta) && (!this.profesional || cita.idprofesional === this.profesional));
    },
    alternar(id) {
      this.abierta = this.abierta === id ? "" : id;
    },
    registroAbierto(clave) {
      return this.abiertos.includes(clave);
    },
    alternarRegistro(clave) {
      this.abiertos = this.registroAbierto(clave)
        ? this.abiertos.filter((id) => id !== clave)
        : [...this.abiertos, clave];
    },
    abrirTodas() {
      this.abiertos = this.todasAbiertas ? [] : this.registrosEntrada.map((registro) => registro.clave);
    },
    nombreArchivo() {
      const nombres = { facturacion: "facturacion", articulos: "articulos", agendamiento: "agendamiento", asistencias: "asistencias" };
      const tipo = nombres[this.tipoListo] || "informe";
      const desde = String(this.desde || "").slice(0, 10);
      const hasta = String(this.hasta || "").slice(0, 10);
      return `informe_${tipo}_${desde}_${hasta}`.replace(/[\\/:*?"<>|\s]/g, "");
    },
    async descargarPdf() {
      const origen = this.$refs.resultado;
      if (!origen || !this.tipoListo) return;
      this.paraPdf = true;
      await this.$nextTick();
      const copia = origen.cloneNode(true);
      this.paraPdf = false;
      copia.querySelectorAll("button").forEach((boton) => {
        const celda = boton.closest("td");
        boton.remove();
        if (celda && !celda.textContent.trim()) celda.remove();
      });
      copia.querySelectorAll("th").forEach((celda) => {
        if (celda.textContent.trim() === "Detalle") celda.remove();
      });
      copia.classList.add("informe-impreso");
      document.body.appendChild(copia);
      const titulo = document.title;
      document.title = this.nombreArchivo();
      const quitar = () => {
        copia.remove();
        document.title = titulo;
        window.removeEventListener("afterprint", quitar);
      };
      window.addEventListener("afterprint", quitar);
      window.print();
    },
  },
};
</script>

<template>
  <div class="container informe">
    <h1>Informes</h1>
    <p class="informe-intro">Elige el tipo y el rango. El informe incluye los totales y el detalle de cada registro.</p>
    <form class="informe-filtros" @submit.prevent="generar">
      <fieldset class="informe-tipos">
        <legend>Tipo de informe</legend>
        <label><input type="radio" name="tipo-informe" value="facturacion" v-model="tipo" /> Facturación</label>
        <label><input type="radio" name="tipo-informe" value="articulos" v-model="tipo" /> Artículos</label>
        <label><input type="radio" name="tipo-informe" value="agendamiento" v-model="tipo" /> Agendamiento</label>
        <label><input type="radio" name="tipo-informe" value="asistencias" v-model="tipo" /> Asistencias</label>
      </fieldset>
      <div class="informe-fila">
        <div class="informe-campo">
          <label for="informe-desde">Desde <span aria-hidden="true">*</span></label>
          <input id="informe-desde" name="desde" type="date" v-model="desde" required />
        </div>
        <div class="informe-campo">
          <label for="informe-hasta">Hasta <span aria-hidden="true">*</span></label>
          <input id="informe-hasta" name="hasta" type="date" v-model="hasta" required />
        </div>
        <div v-if="tipo === 'agendamiento' || tipo === 'asistencias'" class="informe-campo">
          <label for="informe-profesional">Profesional</label>
          <select id="informe-profesional" name="profesional" v-model="profesional">
            <option value="">Todos</option>
            <option v-for="profesionalItem in profesionales" :key="profesionalItem.id" :value="profesionalItem.id">
              {{ nombreProfesional(profesionalItem.id) }}
            </option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-sm" :disabled="generando">
          {{ generando ? "Generando..." : "Generar informe" }}
        </button>
      </div>
    </form>
    <p v-if="aviso" class="informe-aviso" role="status">{{ aviso }}</p>
    <p v-if="tipoListo" class="informe-descarga">
      <button type="button" class="btn btn-outline-secondary btn-sm" @click="descargarPdf">Descargar PDF</button>
    </p>
    <div ref="resultado">

    <section v-if="tipoListo === 'facturacion'" aria-labelledby="informe-facturacion">
      <h2 id="informe-facturacion">Clases y consultas del {{ textoMomento(desde) }} al {{ textoMomento(hasta) }}</h2>
      <ul class="informe-resumen">
        <li><span>Facturas</span><strong>{{ resumenFactura.facturas }}</strong></li>
        <li><span>Líneas</span><strong>{{ resumenFactura.lineas }}</strong></li>
        <li><span>Total</span><strong>{{ pesos(resumenFactura.total) }}</strong></li>
        <li><span>Promedio</span><strong>{{ pesos(resumenFactura.promedio) }}</strong></li>
      </ul>
      <div class="informe-dobles">
        <div class="informe-marco" tabindex="0" role="region" aria-label="Totales por categoría">
          <table class="informe-tabla">
            <caption>Por categoría</caption>
            <thead>
              <tr><th>Categoría</th><th>Cantidad</th><th>Total</th></tr>
            </thead>
            <tbody>
              <tr v-for="categoria in categoriasFactura" :key="categoria.nombre">
                <th scope="row">{{ categoria.nombre }}</th>
                <td>{{ categoria.cantidad }}</td>
                <td>{{ pesos(categoria.total) }}</td>
              </tr>
              <tr v-if="!categoriasFactura.length"><td colspan="3">Sin líneas en ese rango.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="informe-marco" tabindex="0" role="region" aria-label="Totales por vendedor">
          <table class="informe-tabla">
            <caption>Por quien facturó</caption>
            <thead>
              <tr><th>Quién</th><th>Facturas</th><th>Total</th></tr>
            </thead>
            <tbody>
              <tr v-for="vendedor in vendedoresFactura" :key="vendedor.nombre">
                <th scope="row">{{ vendedor.nombre }}</th>
                <td>{{ vendedor.facturas }}</td>
                <td>{{ pesos(vendedor.total) }}</td>
              </tr>
              <tr v-if="!vendedoresFactura.length"><td colspan="3">Sin facturas en ese rango.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="informe-marco" tabindex="0" role="region" aria-label="Detalle de facturas">
        <table class="informe-tabla">
          <caption>Clases y consultas</caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Factura</th>
              <th>Paciente</th>
              <th>Documento</th>
              <th>Quién</th>
              <th>Vendido</th>
              <th>Total</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="factura in facturasAtencion" :key="factura.id">
              <tr>
                <th scope="row">{{ textoMomento(factura.fecha) }}</th>
                <td>{{ factura.idfact }}</td>
                <td>{{ nombrePaciente(factura.idpac) }}</td>
                <td>{{ documentoPaciente(factura.idpac) }}</td>
                <td>{{ factura.nombre_usuario || "—" }}</td>
                <td>{{ textoMomento(factura.vendido_en) }}</td>
                <td>{{ pesos(totalFactura(factura)) }}</td>
                <td>
                  <button type="button" class="btn btn-outline-secondary btn-sm" :aria-expanded="abierta === factura.id ? 'true' : 'false'" @click="alternar(factura.id)">
                    {{ abierta === factura.id ? "Cerrar" : "Abrir" }}
                  </button>
                </td>
              </tr>
              <tr v-if="paraPdf || abierta === factura.id">
                <td colspan="8">
                  <ul class="informe-detalle">
                    <li v-for="linea in factura.detalle" :key="linea.id">
                      {{ etiquetaCategoria(linea.categoria) }} · {{ linea.nombre }}<template v-if="linea.combo"> · {{ linea.combo }}</template>
                      · {{ linea.cant }} × {{ pesos(linea.precio) }} · {{ pesos(linea.subt) }}
                    </li>
                    <li v-if="!factura.detalle?.length">Esta factura no tiene líneas.</li>
                  </ul>
                </td>
              </tr>
            </template>
            <tr v-if="!facturasAtencion.length"><td colspan="8">No hay clases ni consultas en ese rango.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="tipoListo === 'articulos'" aria-labelledby="informe-articulos">
      <h2 id="informe-articulos">Artículos del {{ textoMomento(desde) }} al {{ textoMomento(hasta) }}</h2>
      <ul class="informe-resumen">
        <li><span>Facturas</span><strong>{{ resumenArticulo.facturas }}</strong></li>
        <li><span>Líneas</span><strong>{{ resumenArticulo.lineas }}</strong></li>
        <li><span>Venta</span><strong>{{ pesos(resumenArticulo.total) }}</strong></li>
        <li><span>Compra</span><strong>{{ resumenArticulo.compra === null ? "—" : pesos(resumenArticulo.compra) }}</strong></li>
        <li><span>Ganancia</span><strong>{{ resumenArticulo.ganancia === null ? "—" : pesos(resumenArticulo.ganancia) }}</strong></li>
        <li><span>Promedio</span><strong>{{ pesos(resumenArticulo.promedio) }}</strong></li>
        <li><span>Unidades vendidas</span><strong>{{ resumenArticulo.vendidas }}</strong></li>
        <li><span>Unidades ingresadas</span><strong>{{ resumenArticulo.ingresadas }}</strong></li>
      </ul>
      <div class="informe-dobles">
        <div class="informe-marco" tabindex="0" role="region" aria-label="Artículos vendidos">
          <table class="informe-tabla">
            <caption>Artículos vendidos</caption>
            <thead>
              <tr><th>Artículo</th><th>Cantidad</th><th>Venta</th><th>Compra</th><th>Ganancia</th></tr>
            </thead>
            <tbody>
              <tr v-for="articulo in articulosVendidos" :key="articulo.nombre">
                <th scope="row">{{ articulo.nombre }}</th>
                <td>{{ articulo.cantidad }}</td>
                <td>{{ pesos(articulo.total) }}</td>
                <td>{{ articulo.compra === null ? "—" : pesos(articulo.compra) }}</td>
                <td>{{ articulo.ganancia === null ? "—" : pesos(articulo.ganancia) }}</td>
              </tr>
              <tr v-if="!articulosVendidos.length"><td colspan="5">Sin artículos en ese rango.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="informe-marco" tabindex="0" role="region" aria-label="Totales por vendedor de artículos">
          <table class="informe-tabla">
            <caption>Por quien facturó</caption>
            <thead>
              <tr><th>Quién</th><th>Facturas</th><th>Total</th></tr>
            </thead>
            <tbody>
              <tr v-for="vendedor in vendedoresArticulo" :key="vendedor.nombre">
                <th scope="row">{{ vendedor.nombre }}</th>
                <td>{{ vendedor.facturas }}</td>
                <td>{{ pesos(vendedor.total) }}</td>
              </tr>
              <tr v-if="!vendedoresArticulo.length"><td colspan="3">Sin artículos en ese rango.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="informe-marco" tabindex="0" role="region" aria-label="Facturas de artículos">
        <table class="informe-tabla">
          <caption>Ventas de la vitrina</caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Factura</th>
              <th>Paciente</th>
              <th>Documento</th>
              <th>Quién</th>
              <th>Vendido</th>
              <th>Total</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="factura in facturasArticulo" :key="factura.id">
              <tr>
                <th scope="row">{{ textoMomento(factura.fecha) }}</th>
                <td>{{ factura.idfact }}</td>
                <td>{{ nombrePaciente(factura.idpac) }}</td>
                <td>{{ documentoPaciente(factura.idpac) }}</td>
                <td>{{ factura.nombre_usuario || "—" }}</td>
                <td>{{ textoMomento(factura.vendido_en) }}</td>
                <td>{{ pesos(totalFactura(factura)) }}</td>
                <td>
                  <button type="button" class="btn btn-outline-secondary btn-sm" :aria-expanded="abierta === factura.id ? 'true' : 'false'" @click="alternar(factura.id)">
                    {{ abierta === factura.id ? "Cerrar" : "Abrir" }}
                  </button>
                </td>
              </tr>
              <tr v-if="paraPdf || abierta === factura.id">
                <td colspan="8">
                  <ul class="informe-detalle">
                    <li v-for="(linea, indice) in factura.detalle" :key="linea.id">
                      {{ linea.nombre }}<template v-if="linea.combo"> · {{ linea.combo }}</template>
                      · {{ linea.cant }} × {{ pesos(linea.precio) }} · venta {{ pesos(linea.subt) }} · compra {{ costoLinea(linea) === null ? "—" : pesos(costoLinea(linea)) }} · ganancia {{ gananciaLinea(linea) === null ? "—" : pesos(gananciaLinea(linea)) }}<template v-if="salidaDeLinea(factura, linea, indice)"> · salida {{ salidaDeLinea(factura, linea, indice).cantidad }} · existencia {{ salidaDeLinea(factura, linea, indice).stock }}</template>
                    </li>
                  </ul>
                </td>
              </tr>
            </template>
            <tr v-if="!facturasArticulo.length"><td colspan="8">No hay artículos vendidos en ese rango.</td></tr>
          </tbody>
        </table>
      </div>
      <div v-if="salidasSinFactura.length" class="informe-marco" tabindex="0" role="region" aria-label="Salidas sin factura">
        <table class="informe-tabla">
          <caption>Salidas sin factura en el rango</caption>
          <thead>
            <tr><th>Cuándo</th><th>Producto</th><th>Cantidad</th><th>Existencia</th><th>Factura</th><th>Quién</th></tr>
          </thead>
          <tbody>
            <tr v-for="salida in salidasSinFactura" :key="salida.id">
              <th scope="row">{{ textoMomento(salida.ocurrido_en) }}</th>
              <td>{{ salida.producto || "Producto" }}</td>
              <td>{{ salida.cantidad }}</td>
              <td>{{ salida.stock }}</td>
              <td>{{ salida.idfact || "—" }}</td>
              <td>{{ salida.nombre_usuario || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <button type="button" class="btn btn-outline-secondary btn-sm informe-abrir" :disabled="!registrosEntrada.length" @click="abrirTodas">
        {{ todasAbiertas ? "Cerrar todas" : "Abrir todas las entradas" }}
      </button>
      <div class="informe-marco" tabindex="0" role="region" aria-label="Órdenes de ingreso">
        <table class="informe-tabla">
          <caption>Órdenes de ingreso</caption>
          <thead>
            <tr>
              <th>Cuándo</th>
              <th>Registro</th>
              <th>Total</th>
              <th>Quién</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="registro in registrosEntrada" :key="registro.clave">
              <tr>
                <th scope="row">{{ textoMomento(registro.cuando) }}</th>
                <td>{{ registro.titulo }}</td>
                <td>{{ registro.total }}</td>
                <td>{{ registro.quien }}</td>
                <td>
                  <button type="button" class="btn btn-outline-secondary btn-sm" :aria-expanded="registroAbierto(registro.clave) ? 'true' : 'false'" @click="alternarRegistro(registro.clave)">
                    {{ registroAbierto(registro.clave) ? "Cerrar" : "Abrir" }}
                  </button>
                </td>
              </tr>
              <tr v-if="paraPdf || registroAbierto(registro.clave)">
                <td colspan="5">
                  <ul class="informe-detalle">
                    <li v-for="linea in registro.lineas" :key="linea.id">
                      {{ textoMomento(linea.ocurrido_en) }} · {{ linea.producto || "Producto" }} · {{ linea.cantidad }} · existencia {{ linea.stock }}<template v-if="linea.nota"> · {{ linea.nota }}</template>
                    </li>
                  </ul>
                </td>
              </tr>
            </template>
            <tr v-if="!registrosEntrada.length"><td colspan="5">No hay órdenes de ingreso en ese rango.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="tipoListo === 'agendamiento'" aria-labelledby="informe-agenda">
      <h2 id="informe-agenda">Agendamiento del {{ textoMomento(desde) }} al {{ textoMomento(hasta) }}</h2>
      <ul class="informe-resumen">
        <li><span>Días</span><strong>{{ resumenAgenda.dias }}</strong></li>
        <li><span>Profesionales</span><strong>{{ resumenAgenda.profesionales }}</strong></li>
        <li><span>Citas</span><strong>{{ resumenAgenda.citas }}</strong></li>
      </ul>
      <div class="informe-marco" tabindex="0" role="region" aria-label="Días agendados">
        <table class="informe-tabla">
          <caption>Días programados</caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Profesional</th>
              <th>Tipo</th>
              <th>Citas</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="dia in diasAgenda" :key="dia.id">
              <tr>
                <th scope="row">{{ textoMomento(dia.fecha) }}</th>
                <td>{{ nombreProfesional(dia.id_profesional) }}</td>
                <td>{{ dia.clase || "—" }}</td>
                <td>{{ dia.citas.length }}</td>
                <td>
                  <button type="button" class="btn btn-outline-secondary btn-sm" :aria-expanded="abierta === dia.id ? 'true' : 'false'" @click="alternar(dia.id)">
                    {{ abierta === dia.id ? "Cerrar" : "Abrir" }}
                  </button>
                </td>
              </tr>
              <tr v-if="paraPdf || abierta === dia.id">
                <td colspan="5">
                  <ul class="informe-detalle">
                    <li v-for="cita in dia.citas" :key="cita.id">
                      {{ cita.hora || "Sin hora" }} · {{ cita.paciente || "Sin paciente" }} · {{ cita.numdoc || "—" }} · {{ cita.telpaciente || "—" }} · {{ etiquetaEstado(cita.estado) }}
                    </li>
                    <li v-if="!dia.citas.length">Ese día no tiene citas.</li>
                  </ul>
                </td>
              </tr>
            </template>
            <tr v-if="!diasAgenda.length"><td colspan="5">No hay días programados en ese rango.</td></tr>
          </tbody>
        </table>
      </div>
      <div v-if="citasSueltas.length" class="informe-marco" tabindex="0" role="region" aria-label="Citas sin día programado">
        <table class="informe-tabla">
          <caption>Citas sin día programado</caption>
          <thead>
            <tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Profesional</th><th>Estado</th></tr>
          </thead>
          <tbody>
            <tr v-for="cita in citasSueltas" :key="cita.id">
              <th scope="row">{{ textoMomento(cita.fecha) }}</th>
              <td>{{ cita.hora || "—" }}</td>
              <td>{{ cita.paciente || "Sin paciente" }}</td>
              <td>{{ nombreProfesional(cita.idprofesional) }}</td>
              <td>{{ etiquetaEstado(cita.estado) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="tipoListo === 'asistencias'" aria-labelledby="informe-asistencia">
      <h2 id="informe-asistencia">Asistencias del {{ textoMomento(desde) }} al {{ textoMomento(hasta) }}</h2>
      <ul class="informe-resumen">
        <li><span>Citas</span><strong>{{ resumenAsistencia.total }}</strong></li>
        <li><span>Asistió</span><strong>{{ resumenAsistencia.asistio }}</strong></li>
        <li><span>No asistió</span><strong>{{ resumenAsistencia.noAsistio }}</strong></li>
        <li><span>Reservadas</span><strong>{{ resumenAsistencia.reservada }}</strong></li>
        <li><span>Asistencia</span><strong>{{ resumenAsistencia.porcentaje === null ? "—" : `${resumenAsistencia.porcentaje}%` }}</strong></li>
      </ul>
      <div class="informe-marco" tabindex="0" role="region" aria-label="Detalle de asistencias">
        <table class="informe-tabla">
          <caption>Citas del rango</caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Hora</th>
              <th>Paciente</th>
              <th>Documento</th>
              <th>Teléfono</th>
              <th>Profesional</th>
              <th>Tipo</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cita in citasOrdenadas" :key="cita.id">
              <th scope="row">{{ textoMomento(cita.fecha) }}</th>
              <td>{{ cita.hora || "—" }}</td>
              <td>{{ cita.paciente || "Sin paciente" }}</td>
              <td>{{ cita.numdoc || "—" }}</td>
              <td>{{ cita.telpaciente || "—" }}</td>
              <td>{{ nombreProfesional(cita.idprofesional) }}</td>
              <td>{{ cita.tipo || "—" }}</td>
              <td>{{ etiquetaEstado(cita.estado) }}</td>
            </tr>
            <tr v-if="!citasOrdenadas.length"><td colspan="8">No hay citas en ese rango.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    </div>
  </div>
</template>

<style>
.informe {
  container: informe / inline-size;
  padding-block: 1.2rem 2rem;
}

.informe h1,
.informe h2 {
  font-size: 1.05rem !important;
}

.informe-intro,
.informe-aviso {
  margin: 0 0 0.8rem;
  font-size: 0.85rem;
}

.informe-filtros {
  container: informe-filtros / inline-size;
  margin-block-end: 1rem;
}

.informe-tipos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.9rem;
  margin: 0 0 0.8rem;
  border: 0;
  padding: 0;
}

.informe-tipos legend {
  flex-basis: 100%;
  font-size: 0.75rem;
  font-weight: 700;
}

.informe-tipos label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
}

.informe-tipos input[type="radio"] {
  appearance: auto;
  inline-size: 1rem;
  block-size: 1rem;
  margin: 0;
}

.informe-fila {
  display: grid;
  gap: 0.6rem;
  align-items: end;
}

.informe-campo {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.informe-campo label {
  font-size: 0.75rem;
  font-weight: 700;
}

.informe-campo :is(input, select) {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
  padding-inline: 0.45rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 25%, white);
  border-radius: 0.35rem;
  background: #fff;
}

.informe-campo :is(input, select):focus-visible,
.informe-tipos input:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.informe-resumen {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: 0.5rem;
  margin: 0 0 0.8rem;
  padding: 0;
  list-style: none;
}

.informe-resumen li {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.55rem;
  background: #fff;
}

.informe-resumen span {
  font-size: 0.72rem;
  font-weight: 700;
}

.informe-resumen strong {
  font-size: 1rem;
  color: var(--color-primario);
}

.informe-dobles {
  display: grid;
  gap: 0.8rem;
}

.informe-marco {
  overflow: auto;
  max-block-size: min(28rem, 70dvh);
  margin-block-end: 0.8rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.75rem;
  background: #fff;
}

.informe-tabla {
  inline-size: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.85rem;
}

.informe-tabla caption {
  caption-side: top;
  padding: 0.45rem 0.6rem;
  text-align: start;
  font-weight: 700;
  color: var(--color-primario);
}

.informe-tabla :is(th, td) {
  padding: 0.28rem 0.45rem;
  text-align: start;
  vertical-align: middle;
  border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
  white-space: nowrap;
}

.informe-detalle {
  margin: 0;
  padding-inline-start: 1rem;
  white-space: normal;
}

.informe-abrir {
  margin-block-end: 0.7rem;
}

.informe-descarga {
  margin: 0 0 0.8rem;
}

.informe-impreso {
  display: none;
}

@media print {
  .informe-impreso,
  .informe-impreso * {
    visibility: visible;
  }

  .informe-impreso {
    display: block;
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: 100%;
    background: white;
    color: black;
    font-family: var(--fuente-ui);
  }

  .informe-impreso :is(h1, h2, p, th, td, li, span, caption, strong) {
    font-family: var(--fuente-ui);
  }

  .informe-impreso .informe-marco {
    overflow: visible;
    max-block-size: none;
    border: 0;
  }

  .informe-impreso .informe-tabla :is(th, td) {
    white-space: normal;
  }

  .informe-impreso tr {
    break-inside: avoid;
  }
}

@container informe-filtros (min-inline-size: 46rem) {
  .informe-fila {
    grid-template-columns: 10rem 10rem minmax(12rem, 1fr) auto;
  }
}

@container informe (min-inline-size: 52rem) {
  .informe-dobles {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
