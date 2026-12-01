<script>
import axios from "axios";
import { apiBaseUrl, authHeaders, uploadImage } from "@/api/session";
import { getCachedUserProfile } from "@/security/accessControl";

const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
const http = axios.create({ baseURL: apiBaseUrl });
http.interceptors.request.use((config) => {
  config.headers = { ...config.headers, ...authHeaders() };
  return config;
});

function textoMomento(valor) {
  const texto = String(valor || "");
  const match = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!match) {
    return texto;
  }
  const fecha = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] || 0),
    Number(match[5] || 0)
  );
  const opciones = match[4] ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
  return new Intl.DateTimeFormat("es", opciones).format(fecha);
}

export default {
  data: () => ({
    pestana: "ingreso",
    productos: [],
    observaciones: "",
    lineaProducto: "",
    lineaCantidad: "",
    lineas: [],
    guardando: false,
    aviso: "",
    filtro: "",
    filtroAplicado: "",
    ordenCampo: "nombre",
    ordenDireccion: "ascending",
    avisoOrden: "",
    productoAbierto: "",
    ingresosDe: {},
    cargandoIngresos: "",
    tipoInforme: "entrada",
    abiertos: [],
    pagina: 1,
    porPagina: 8,
    desde: "",
    hasta: "",
    movimientos: [],
    totales: { entradas: 0, salidas: 0 },
    cargando: false,
    nuevoNombre: "",
    nuevoDetalle: "",
    nuevoPrecio: "",
    nuevoPrecioCompra: "",
    nuevasFotos: [],
    creandoProducto: false,
    avisoProducto: "",
  }),
  computed: {
    productosFiltrados() {
      const texto = this.filtroAplicado.trim().toLowerCase();
      const lista = texto
        ? this.productos.filter((producto) => producto.nombre.toLowerCase().includes(texto))
        : this.productos;
      const factor = this.ordenDireccion === "ascending" ? 1 : -1;
      return [...lista].sort((a, b) => (
        this.ordenCampo === "cant"
          ? factor * (Number(a.cant) - Number(b.cant))
          : factor * collator.compare(a.nombre || "", b.nombre || "")
      ));
    },
    totalPaginas() {
      return Math.max(1, Math.ceil(this.productosFiltrados.length / this.porPagina));
    },
    paginaSegura() {
      return Math.min(this.pagina, this.totalPaginas);
    },
    productosPagina() {
      const inicio = (this.paginaSegura - 1) * this.porPagina;
      return this.productosFiltrados.slice(inicio, inicio + this.porPagina);
    },
    responsable() {
      const perfil = getCachedUserProfile();
      if (!perfil) return "";
      return `${perfil.nombre || ""} ${perfil.apellido || ""}`.trim() || perfil.email || "";
    },
    fechaHoy() {
      return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date());
    },
    registrosInforme() {
      const grupos = new Map();
      this.movimientos
        .filter((item) => item.tipo === this.tipoInforme)
        .forEach((item) => {
          const clave = this.tipoInforme === "entrada"
            ? (item.numero_ingreso ? `orden-${item.numero_ingreso}` : `mov-${item.id}`)
            : (item.idfact ? `venta-${item.idfact}` : `mov-${item.id}`);
          if (!grupos.has(clave)) {
            grupos.set(clave, {
              clave,
              cuando: item.ocurrido_en,
              titulo: this.tipoInforme === "entrada"
                ? (item.numero_ingreso ? `Orden ${item.numero_ingreso}` : "Entrada")
                : (item.idfact ? `Venta ${item.idfact}` : "Salida"),
              quien: item.nombre_usuario,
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
    todasAbiertas() {
      return this.registrosInforme.length > 0 && this.registrosInforme.every((registro) => this.abiertos.includes(registro.clave));
    },
  },
  created() {
    this.cargar();
  },
  mounted() {
    if (!Object.hasOwn(HTMLElement.prototype, "focusGroup")) {
      import("@microsoft/focusgroup-polyfill").then(({ polyfill }) => polyfill());
    }
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      this.$refs.existencias?.querySelectorAll('button[command="--sort"]').forEach((button) => {
        button.addEventListener("click", () => this.ordenar(button));
      });
    }
  },
  methods: {
    textoMomento,
    async cargar() {
      this.cargando = true;
      this.aviso = "";
      try {
        await Promise.all([this.cargarProductos(), this.cargarInforme()]);
      } catch (error) {
        this.aviso = error?.response?.data?.error || "No se pudo cargar el inventario.";
      } finally {
        this.cargando = false;
      }
    },
    async cargarProductos() {
      const { data } = await http.get("/api/inventario/productos");
      this.productos = Array.isArray(data) ? data : [];
    },
    async cargarInforme() {
      const { data } = await http.get("/api/inventario/informe", {
        params: {
          desde: this.desde || undefined,
          hasta: this.hasta || undefined,
        },
      });
      this.movimientos = Array.isArray(data?.movimientos) ? data.movimientos : [];
      this.totales = data?.totales || { entradas: 0, salidas: 0 };
    },
    seleccionar(id) {
      this.pestana = id;
      this.$nextTick(() => {
        const grupo = this.$refs.pestanas;
        if (!grupo) return;
        grupo.querySelectorAll("button").forEach((tab) => {
          const activa = tab.id === `${id}-tab`;
          tab.setAttribute("aria-selected", activa ? "true" : "false");
          tab.toggleAttribute("focusgroupstart", activa);
          if (activa) {
            tab.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
          }
        });
      });
    },
    agregarLinea() {
      const producto = this.productos.find((item) => item.id === this.lineaProducto);
      const cantidad = Number(this.lineaCantidad);
      if (!producto || !Number.isInteger(cantidad) || cantidad < 1) {
        this.aviso = "Elige un producto y una cantidad entera.";
        return;
      }
      const existente = this.lineas.find((linea) => linea.id_producto === producto.id);
      if (existente) {
        existente.cantidad += cantidad;
      } else {
        this.lineas.push({ id_producto: producto.id, nombre: producto.nombre, cantidad });
      }
      this.lineaCantidad = "";
      this.aviso = "";
    },
    quitarLinea(indice) {
      this.lineas.splice(indice, 1);
    },
    abrirProducto() {
      this.avisoProducto = "";
      this.nuevoNombre = "";
      this.nuevoDetalle = "";
      this.nuevoPrecio = "";
      this.nuevoPrecioCompra = "";
      this.revocarFotosNuevas();
      this.$refs.productoDialog?.showModal();
    },
    elegirFotos(evento) {
      const elegidas = [...(evento.target.files || [])];
      evento.target.value = "";
      const cupo = 3 - this.nuevasFotos.length;
      elegidas.slice(0, cupo).forEach((file) => {
        this.nuevasFotos.push({ file, preview: URL.createObjectURL(file) });
      });
    },
    quitarFotoNueva(indice) {
      const [item] = this.nuevasFotos.splice(indice, 1);
      if (item?.preview) URL.revokeObjectURL(item.preview);
    },
    revocarFotosNuevas() {
      this.nuevasFotos.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
      this.nuevasFotos = [];
    },
    cerrarProducto() {
      this.$refs.productoDialog?.close();
    },
    async guardarProducto() {
      if (this.creandoProducto) return;
      this.avisoProducto = "";
      this.creandoProducto = true;
      try {
        const imagenes = [];
        for (const item of this.nuevasFotos) {
          imagenes.push(await uploadImage(item.file));
        }
        const creado = await this.$store.dispatch("vitrina/createEntradaVitrina", {
          id_ips: "1",
          tipo: "producto",
          nombre: this.nuevoNombre.trim(),
          desc: this.nuevoDetalle.trim(),
          precio: this.nuevoPrecio === "" ? null : Number(this.nuevoPrecio),
          precio_compra: this.nuevoPrecioCompra === "" ? null : Number(this.nuevoPrecioCompra),
          cant: 0,
          img: imagenes[0] || "",
          imagenes,
          publicado: true,
        });
        await this.cargarProductos();
        this.lineaProducto = creado?.id || "";
        this.aviso = `${creado?.nombre || "El producto"} quedó en la lista con existencia 0. Elige la cantidad y agrégalo al ingreso.`;
        this.cerrarProducto();
      } catch (error) {
        this.avisoProducto = error?.response?.data?.error || "No se pudo crear el producto.";
      } finally {
        this.creandoProducto = false;
      }
    },
    async guardarIngreso() {
      if (this.guardando || !this.lineas.length) return;
      this.aviso = "";
      this.guardando = true;
      try {
        const { data } = await http.post("/api/inventario/entradas", {
          observaciones: this.observaciones.trim(),
          lineas: this.lineas.map((linea) => ({
            id_producto: linea.id_producto,
            cantidad: linea.cantidad,
          })),
        });
        const existencias = (data.lineas || []).map((linea) => `${linea.nombre} ${linea.stock}`).join(", ");
        this.aviso = `Orden ${data.numero} guardada por ${data.nombre_usuario} el ${textoMomento(data.ocurrido_en)}. Las unidades se sumaron a la existencia: ${existencias}.`;
        this.lineas = [];
        this.observaciones = "";
        this.lineaProducto = "";
        this.lineaCantidad = "";
        await Promise.all([this.cargarProductos(), this.cargarInforme()]);
      } catch (error) {
        this.aviso = error?.response?.data?.error || "No se pudo registrar el ingreso.";
      } finally {
        this.guardando = false;
      }
    },
    alComando(evento) {
      if (evento.command === "--sort") this.ordenar(evento.source);
    },
    ordenar(boton) {
      const th = boton.closest("th");
      const campo = th?.dataset.campo;
      if (!campo) return;
      const direccion = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
      this.ordenCampo = campo;
      this.ordenDireccion = direccion;
      this.pagina = 1;
      const sentido = direccion === "ascending" ? "ascendente" : "descendente";
      this.avisoOrden = `Ordenado por ${boton.textContent.trim()}, ${sentido}, ${this.productosFiltrados.length} productos`;
    },
    async verIngresos(producto) {
      if (this.productoAbierto === producto.id) {
        this.productoAbierto = "";
        return;
      }
      this.productoAbierto = producto.id;
      if (this.ingresosDe[producto.id]) return;
      this.cargandoIngresos = producto.id;
      try {
        const { data } = await http.get("/api/inventario/informe", {
          params: { id_producto: producto.id, tipo: "entrada" },
        });
        const lista = (Array.isArray(data?.movimientos) ? data.movimientos : [])
          .filter((item) => item.id_producto === producto.id && item.tipo === "entrada");
        this.ingresosDe = { ...this.ingresosDe, [producto.id]: lista };
      } catch (error) {
        this.ingresosDe = { ...this.ingresosDe, [producto.id]: [] };
        this.aviso = error?.response?.data?.error || "No se pudieron cargar los ingresos del producto.";
      } finally {
        this.cargandoIngresos = "";
      }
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
      this.abiertos = this.todasAbiertas ? [] : this.registrosInforme.map((registro) => registro.clave);
    },
    aplicarFiltro() {
      this.filtroAplicado = this.filtro.trim();
      this.pagina = 1;
    },
    moverPagina(delta) {
      const siguiente = this.paginaSegura + delta;
      this.pagina = Math.min(this.totalPaginas, Math.max(1, siguiente));
    },
    async verInforme() {
      this.aviso = "";
      try {
        await this.cargarInforme();
      } catch (error) {
        this.aviso = error?.response?.data?.error || "No se pudo generar el informe.";
      }
    },
    etiquetaMovimiento(tipo) {
      return tipo === "salida" ? "Salida" : "Entrada";
    },
    etiquetaOrigen(movimiento) {
      if (movimiento.origen === "venta") {
        return movimiento.idfact ? `Venta ${movimiento.idfact}` : "Venta";
      }
      if (movimiento.numero_ingreso) return `Ingreso ${movimiento.numero_ingreso}`;
      return movimiento.nota ? `Adición · ${movimiento.nota}` : "Adición";
    },
  },
};
</script>

<template>
  <div class="container inventario">
    <h1>Inventario</h1>
    <p class="inventario-intro">Los productos salen de la pestaña Productos. El número de ingreso se asigna al guardar.</p>
    <div ref="pestanas" class="inventario-pestanas" focusgroup="tablist nomemory" aria-label="Inventario">
      <button type="button" id="ingreso-tab" :aria-selected="pestana === 'ingreso' ? 'true' : 'false'" :focusgroupstart="pestana === 'ingreso' ? '' : null" @focus="seleccionar('ingreso')" @click="seleccionar('ingreso')">Ingreso</button>
      <button type="button" id="inventario-tab" :aria-selected="pestana === 'inventario' ? 'true' : 'false'" :focusgroupstart="pestana === 'inventario' ? '' : null" @focus="seleccionar('inventario')" @click="seleccionar('inventario')">Inventario</button>
      <button type="button" id="informes-tab" :aria-selected="pestana === 'informes' ? 'true' : 'false'" :focusgroupstart="pestana === 'informes' ? '' : null" @focus="seleccionar('informes')" @click="seleccionar('informes')">Informes</button>
    </div>
    <div class="inventario-paneles">
      <div role="tabpanel" aria-labelledby="ingreso-tab" :hidden="pestana === 'ingreso' ? null : 'until-found'" @beforematch="seleccionar('ingreso')">
        <div class="inventario-panel">
          <h2 id="ingreso-titulo">Ingreso</h2>
          <fieldset class="inventario-sesion">
            <legend>Orden de ingreso</legend>
            <p class="inventario-ayuda">El número se genera al guardar.</p>
            <dl class="inventario-datos">
              <div>
                <dt>Quién</dt>
                <dd>{{ responsable || "La sesión actual" }}</dd>
              </div>
              <div>
                <dt>Fecha</dt>
                <dd>{{ fechaHoy }}</dd>
              </div>
            </dl>
            <div class="inventario-campo">
              <label for="inv-obs">Observaciones</label>
              <textarea id="inv-obs" name="observaciones" maxlength="240" v-model="observaciones"></textarea>
            </div>
          </fieldset>
          <div class="inventario-productos">
          <form class="inventario-entrada" @submit.prevent="agregarLinea">
            <fieldset class="inventario-sesion">
              <legend>Productos del ingreso</legend>
              <div class="inventario-linea">
                <div class="inventario-campo">
                  <label for="inv-producto">Producto <span aria-hidden="true">*</span></label>
                  <select id="inv-producto" name="producto" v-model="lineaProducto" required>
                    <option value="">Selecciona</option>
                    <option v-for="producto in productos" :key="producto.id" :value="producto.id">{{ producto.nombre }}</option>
                  </select>
                </div>
                <div class="inventario-campo">
                  <label for="inv-cantidad">Cantidad <span aria-hidden="true">*</span></label>
                  <input id="inv-cantidad" name="cantidad" type="number" inputmode="numeric" min="1" max="100000" step="1" v-model="lineaCantidad" required />
                </div>
                <button type="submit" class="btn btn-primary btn-sm">Agregar</button>
              </div>
            </fieldset>
          </form>
          <button type="button" class="inventario-nuevo-boton" @click="abrirProducto">
            <span class="inventario-nuevo-signo" aria-hidden="true">+</span>
            <svg class="inventario-nuevo-icono" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M12 2 3 7v10l9 5 9-5V7l-9-5zm0 2.2 6.5 3.6L12 11.4 5.5 7.8 12 4.2zM5 9.3l6 3.3v7.1l-6-3.3V9.3zm8 10.4v-7.1l6-3.3v7.1l-6 3.3z" />
            </svg>
            Nuevo producto
          </button>
          </div>
          <div class="inventario-marco inventario-marco-lineas" tabindex="0" role="region" aria-labelledby="lineas-caption">
            <table class="inventario-tabla inventario-lineas">
              <caption id="lineas-caption">Productos del ingreso</caption>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Quitar</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(linea, indice) in lineas" :key="linea.id_producto">
                  <th scope="row">{{ linea.nombre }}</th>
                  <td>{{ linea.cantidad }}</td>
                  <td><button type="button" class="btn btn-outline-secondary btn-sm" @click="quitarLinea(indice)">Quitar</button></td>
                </tr>
                <tr v-if="!lineas.length">
                  <td colspan="3">Todavía no hay productos en este ingreso.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button type="button" class="btn btn-primary btn-sm" :disabled="guardando || !lineas.length" @click="guardarIngreso">
            {{ guardando ? "Guardando..." : "Guardar orden" }}
          </button>
          <p v-if="aviso && pestana === 'ingreso'" class="inventario-aviso" role="status">{{ aviso }}</p>
          <p v-else-if="!cargando && !productos.length" class="inventario-aviso">No hay productos creados en la pestaña Productos.</p>
        </div>
      </div>
      <div role="tabpanel" aria-labelledby="inventario-tab" :hidden="pestana === 'inventario' ? null : 'until-found'" @beforematch="seleccionar('inventario')">
        <div class="inventario-panel">
          <h2 id="existencias-titulo">Inventario</h2>
          <search aria-labelledby="existencias-titulo">
            <form class="inventario-filtros" @submit.prevent="aplicarFiltro">
              <div class="inventario-campo">
                <label for="inv-filtro">Producto</label>
                <input id="inv-filtro" name="filtro" type="search" enterkeyhint="search" v-model="filtro" />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Filtrar</button>
            </form>
          </search>
          <div class="inventario-marco inventario-marco-existencias" tabindex="0" role="region" aria-labelledby="existencias-caption">
            <p class="inventario-orden-estado" role="status">{{ avisoOrden }}</p>
            <table id="existencias-tabla" ref="existencias" class="inventario-tabla inventario-existencias" @command="alComando">
              <caption id="existencias-caption">Existencia de productos</caption>
              <thead>
                <tr>
                  <th scope="col" data-campo="nombre" :aria-sort="ordenCampo === 'nombre' ? ordenDireccion : null">
                    <button type="button" commandfor="existencias-tabla" command="--sort" aria-description="Sortable">Producto</button>
                  </th>
                  <th scope="col" data-campo="cant" :aria-sort="ordenCampo === 'cant' ? ordenDireccion : null">
                    <button type="button" commandfor="existencias-tabla" command="--sort" aria-description="Sortable">Existencia</button>
                  </th>
                  <th scope="col">Precio</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="producto in productosPagina" :key="producto.id">
                  <tr>
                    <th scope="row">
                      <button type="button" class="inventario-producto" :aria-expanded="productoAbierto === producto.id ? 'true' : 'false'" @click="verIngresos(producto)">{{ producto.nombre }}</button>
                    </th>
                    <td>{{ producto.cant }}</td>
                    <td>{{ producto.precio === null ? "—" : producto.precio }}</td>
                  </tr>
                  <tr v-if="productoAbierto === producto.id">
                    <td colspan="3">
                      <p v-if="cargandoIngresos === producto.id">Cargando ingresos…</p>
                      <ul v-else-if="(ingresosDe[producto.id] || []).length" class="inventario-detalle">
                        <li v-for="ingreso in ingresosDe[producto.id]" :key="ingreso.id">
                          Orden {{ ingreso.numero_ingreso || "—" }} · {{ textoMomento(ingreso.ocurrido_en) }} · {{ ingreso.cantidad }} · {{ ingreso.nombre_usuario }}
                        </li>
                      </ul>
                      <p v-else>Este producto no tiene ingresos.</p>
                    </td>
                  </tr>
                </template>
                <tr v-if="!productosPagina.length">
                  <td colspan="3">Sin productos para ese filtro.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <nav class="inventario-paginas" aria-label="Páginas del inventario">
            <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="paginaSegura <= 1" @click="moverPagina(-1)">Anterior</button>
            <span>Página {{ paginaSegura }} de {{ totalPaginas }}</span>
            <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="paginaSegura >= totalPaginas" @click="moverPagina(1)">Siguiente</button>
          </nav>
        </div>
      </div>
      <div role="tabpanel" aria-labelledby="informes-tab" :hidden="pestana === 'informes' ? null : 'until-found'" @beforematch="seleccionar('informes')">
        <div class="inventario-panel">
          <h2 id="informe-titulo">Informes</h2>
          <search aria-labelledby="informe-titulo">
            <form class="inventario-filtros" @submit.prevent="verInforme">
              <div class="inventario-campo">
                <label for="inv-desde">Desde</label>
                <input id="inv-desde" name="desde" type="date" v-model="desde" />
              </div>
              <div class="inventario-campo">
                <label for="inv-hasta">Hasta</label>
                <input id="inv-hasta" name="hasta" type="date" v-model="hasta" />
              </div>
              <fieldset class="inventario-tipo">
                <legend>Movimiento</legend>
                <label><input type="radio" name="tipo-informe" value="entrada" v-model="tipoInforme" @change="abiertos = []" /> Entradas</label>
                <label><input type="radio" name="tipo-informe" value="salida" v-model="tipoInforme" @change="abiertos = []" /> Salidas</label>
              </fieldset>
              <button type="submit" class="btn btn-primary btn-sm">Ver informe</button>
            </form>
          </search>
          <p v-if="aviso && pestana === 'informes'" class="inventario-aviso" role="status">{{ aviso }}</p>
          <p class="inventario-totales" role="status">{{ tipoInforme === "salida" ? "Salidas" : "Entradas" }}: {{ registrosInforme.reduce((suma, registro) => suma + registro.total, 0) }}</p>
          <button type="button" class="btn btn-outline-secondary btn-sm inventario-abrir-todas" :disabled="!registrosInforme.length" @click="abrirTodas">
            {{ todasAbiertas ? "Cerrar todas" : (tipoInforme === "salida" ? "Abrir todas las salidas" : "Abrir todas las entradas") }}
          </button>
          <div class="inventario-marco inventario-marco-movimientos" tabindex="0" role="region" aria-labelledby="informe-caption">
            <table class="inventario-tabla inventario-movimientos">
              <caption id="informe-caption">{{ tipoInforme === "salida" ? "Salidas de inventario" : "Entradas de inventario" }}</caption>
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
                <template v-for="registro in registrosInforme" :key="registro.clave">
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
                  <tr v-if="registroAbierto(registro.clave)">
                    <td colspan="5">
                      <ul class="inventario-detalle">
                        <li v-for="linea in registro.lineas" :key="linea.id">
                          {{ textoMomento(linea.ocurrido_en) }} · {{ linea.producto }} · {{ linea.cantidad }} · existencia {{ linea.stock }}<template v-if="linea.nota"> · {{ linea.nota }}</template>
                        </li>
                      </ul>
                    </td>
                  </tr>
                </template>
                <tr v-if="!registrosInforme.length">
                  <td colspan="5">No hay {{ tipoInforme === "salida" ? "salidas" : "entradas" }} en ese rango.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
    <dialog ref="productoDialog" class="inventario-dialog" aria-labelledby="nuevo-producto-titulo" @close="revocarFotosNuevas">
      <h1 id="nuevo-producto-titulo">Nuevo producto</h1>
      <p class="inventario-ayuda">Se crea con existencia 0. Después lo eliges para sumar cantidades en este ingreso.</p>
      <form class="inventario-nuevo" @submit.prevent="guardarProducto">
        <div class="inventario-campo">
          <label for="nuevo-nombre">Nombre <span aria-hidden="true">*</span></label>
          <input id="nuevo-nombre" name="nombre" type="text" maxlength="180" autocomplete="off" v-model="nuevoNombre" required autofocus />
        </div>
        <div class="inventario-campo">
          <label for="nuevo-detalle">Detalle</label>
          <textarea id="nuevo-detalle" name="detalle" maxlength="500" v-model="nuevoDetalle"></textarea>
        </div>
        <div class="inventario-campo">
          <label for="nuevo-precio">Precio de venta</label>
          <input id="nuevo-precio" name="precio" type="number" inputmode="decimal" min="0" step="any" v-model="nuevoPrecio" />
        </div>
        <div class="inventario-campo">
          <label for="nuevo-precio-compra">Precio de compra</label>
          <input id="nuevo-precio-compra" name="precio_compra" type="number" inputmode="decimal" min="0" step="any" v-model="nuevoPrecioCompra" />
        </div>
        <div class="inventario-campo">
          <label for="nuevo-fotos">Imágenes (hasta 3)</label>
          <input id="nuevo-fotos" name="imagenes" type="file" accept="image/png,image/jpeg,image/webp" multiple :disabled="nuevasFotos.length >= 3" @change="elegirFotos" />
          <div class="inventario-fotos">
            <figure v-for="(item, indice) in nuevasFotos" :key="item.preview">
              <img :src="item.preview" alt="" width="64" height="48" />
              <button type="button" @click="quitarFotoNueva(indice)">Quitar</button>
            </figure>
          </div>
        </div>
        <p v-if="avisoProducto" class="inventario-aviso" role="status">{{ avisoProducto }}</p>
        <div class="inventario-dialog-acciones">
          <button type="submit" class="btn btn-primary btn-sm" :disabled="creandoProducto">{{ creandoProducto ? "Guardando..." : "Guardar producto" }}</button>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="cerrarProducto">Cerrar</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<style>
.inventario {
  padding-block: 1.2rem 2rem;
}

.inventario-pestanas {
  display: flex;
  overflow-x: auto;
  margin: 0.8rem 0 0;
  padding: 0;
  scroll-snap-type: inline proximity;
  scrollbar-width: none;
}

.inventario-pestanas button {
  position: relative;
  flex: none;
  scroll-snap-align: start;
  min-block-size: 2.4rem;
  padding: 0.35rem 0.8rem;
  border: 0;
  background: transparent;
  color: var(--color-texto);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
}

.inventario-pestanas button[aria-selected="true"] {
  color: var(--color-primario);
}

.inventario-pestanas button[aria-selected="true"]::after {
  content: "";
  position: absolute;
  inset: auto 0.4rem 0;
  border-block-end: 3px solid var(--color-primario);
}

.inventario-paneles {
  display: grid;
}

.inventario-paneles > [role="tabpanel"] {
  grid-area: 1 / 1;
}

.inventario-panel {
  container: inventario-panel / inline-size;
  padding-block: 0.8rem 0.2rem;
}

.inventario-panel h2 {
  margin: 0 0 0.6rem;
  font-size: 1.05rem !important;
}

.inventario-linea {
  display: grid;
  gap: 0.6rem;
  align-items: end;
}

.inventario-productos {
  display: grid;
  gap: 0.7rem;
  align-items: start;
  margin-block: 0.6rem 1rem;
}

.inventario-productos .inventario-entrada {
  margin-block: 0;
}

.inventario-nuevo-boton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  justify-self: start;
  min-block-size: 1.85rem;
  padding: 0.3rem 0.7rem;
  border: 1px solid var(--color-primario);
  border-radius: 0.45rem;
  background: #fff;
  color: var(--color-primario);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
}

.inventario-nuevo-signo {
  font-size: 1.15rem;
  line-height: 1;
}

.inventario-nuevo-icono {
  inline-size: 1.15rem;
  block-size: 1.15rem;
}

.inventario-nuevo-boton:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

@media (pointer: coarse) {
  .inventario-nuevo-boton {
    min-block-size: 2.75rem;
  }
}

.inventario-intro,
.inventario-ayuda,
.inventario-aviso,
.inventario-totales {
  margin: 0.35rem 0 0.8rem;
  font-size: 0.85rem;
}

.inventario-aviso,
.inventario-totales {
  font-weight: 700;
  color: var(--color-primario);
}

.inventario-entrada,
.inventario-filtros {
  margin-block: 0.6rem 1rem;
}

.inventario-sesion,
.inventario-filtros {
  min-inline-size: 0;
  margin: 0;
  padding: 0.7rem 0.85rem 0.9rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 35%, white);
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-primario) 6%, white);
}

.inventario-filtros {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0.7rem;
}

.inventario-sesion {
  display: grid;
  gap: 0.15rem;
  margin-block-end: 0.7rem;
}

.inventario-sesion legend {
  float: none;
  width: auto;
  padding-inline: 0.35rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-primario);
}

.inventario-campo {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.2rem;
  margin-block-end: 0.7rem;
}

.inventario-filtros .inventario-campo {
  margin-block-end: 0;
  min-inline-size: 10rem;
}

.inventario-campo label {
  font-size: 0.75rem;
  font-weight: 700;
}

.inventario-datos {
  display: grid;
  gap: 0.35rem;
  margin: 0 0 0.7rem;
}

.inventario-datos div {
  display: grid;
  grid-template-columns: 4.5rem minmax(0, 1fr);
  gap: 0.4rem;
}

.inventario-datos dt {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
}

.inventario-datos dd {
  margin: 0;
  font-size: 0.85rem;
}

.inventario-campo :is(select, input) {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
  padding-inline: 0.45rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 25%, white);
  border-radius: 0.35rem;
  background: #fff;
}

.inventario-dialog {
  inline-size: min(32rem, calc(100vw - 1.5rem));
  max-block-size: calc(100dvh - 2rem);
  margin: auto;
  padding: 0.9rem 1rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 25%, white);
  border-radius: 0.75rem;
  background: #fff;
  color: var(--color-texto);
}

.inventario-dialog[open] {
  display: grid;
  gap: 0.6rem;
  overscroll-behavior: contain;
}

.inventario-dialog::backdrop {
  background: color-mix(in srgb, var(--color-texto) 35%, transparent);
  overflow: hidden;
  overscroll-behavior: contain;
}

.inventario-dialog h1 {
  margin: 0;
  font-size: 1rem !important;
}

.inventario-nuevo {
  display: grid;
  gap: 0.15rem;
}

.inventario-dialog-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.inventario-fotos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.inventario-fotos figure {
  margin: 0;
}

.inventario-fotos button {
  display: block;
  margin-block-start: 0.2rem;
  font-size: 0.75rem;
}

.inventario-campo textarea {
  field-sizing: content;
  inline-size: 100%;
  block-size: auto;
  min-block-size: 3lh;
  max-block-size: 10lh;
  padding: 0.35rem 0.45rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 25%, white);
  border-radius: 0.35rem;
  background: #fff;
  font: inherit;
  font-size: 0.85rem;
}

.inventario-campo :is(select, input, textarea):focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.inventario-marco {
  overflow: auto;
  max-inline-size: 100%;
  max-block-size: min(32rem, 70dvh);
  margin-block-end: 1rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.75rem;
  background: #fff;
}

.inventario-abrir-todas {
  margin-block: 0.4rem 0.8rem;
}

.inventario-paginas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 0.8rem;
  font-size: 0.85rem;
}

.inventario-marco-lineas {
  container: inventario-lineas / inline-size;
}

.inventario-marco-existencias {
  position: relative;
  container: inventario-existencias / inline-size;
}

.inventario-marco-movimientos {
  container: inventario-movimientos / inline-size;
}

.inventario-tabla {
  inline-size: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.85rem;
  background: #fff;
}

.inventario-lineas {
  --inv-c2: "Cantidad";
  --inv-c3: "Quitar";
}

.inventario-existencias {
  --inv-c2: "Existencia";
  --inv-c3: "Precio";
}

.inventario-movimientos {
  --inv-c2: "Registro";
  --inv-c3: "Total";
  --inv-c4: "Quién";
  --inv-c5: "Detalle";
}

.inventario-orden-estado {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.inventario-existencias thead th:has(> button) {
  padding: 0;
}

.inventario-existencias thead button {
  inline-size: 100%;
  min-block-size: 1.5rem;
  padding: 0.45rem 0.7rem;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-align: start;
}

.inventario-existencias thead th[aria-sort="ascending"] button::after {
  content: " ▲";
}

.inventario-existencias thead th[aria-sort="descending"] button::after {
  content: " ▼";
}

.inventario-existencias thead button:focus-visible,
.inventario-producto:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.inventario-producto {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-align: start;
}

.inventario-detalle {
  margin: 0;
  padding-inline-start: 1rem;
  white-space: normal;
}

.inventario-tipo {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.8rem;
  margin: 0;
  border: 0;
  padding: 0;
}

.inventario-tipo legend {
  font-size: 0.75rem;
  font-weight: 700;
}

.inventario-tipo label {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.85rem;
}

.inventario-tipo input[type="radio"] {
  appearance: auto;
  inline-size: 1rem;
  block-size: 1rem;
  margin: 0;
}

.inventario-tabla caption {
  caption-side: top;
  padding: 0.55rem 0.75rem;
  text-align: start;
  font-weight: 700;
  color: var(--color-primario);
  background: #fff;
}

.inventario-tabla :is(th, td) {
  padding: 0.45rem 0.7rem;
  text-align: start;
  vertical-align: middle;
  border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
  background: #fff;
  white-space: nowrap;
}

.inventario-tabla thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
  font-weight: 700;
}

.inventario-tabla tbody th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  font-weight: 700;
}

@container inventario-lineas (inline-size < 28rem) {
  .inventario-lineas,
  .inventario-lineas thead,
  .inventario-lineas tbody,
  .inventario-lineas tr,
  .inventario-lineas th,
  .inventario-lineas td {
    display: block;
  }

  .inventario-lineas thead {
    display: none;
  }
}

@container inventario-existencias (inline-size < 28rem) {
  .inventario-existencias,
  .inventario-existencias thead,
  .inventario-existencias tbody,
  .inventario-existencias tr,
  .inventario-existencias th,
  .inventario-existencias td {
    display: block;
  }

  .inventario-existencias thead {
    display: none;
  }

  .inventario-existencias thead,
  .inventario-existencias thead tr {
    display: flex;
    gap: 0.35rem;
  }
}

@container inventario-movimientos (inline-size < 42rem) {
  .inventario-movimientos,
  .inventario-movimientos thead,
  .inventario-movimientos tbody,
  .inventario-movimientos tr,
  .inventario-movimientos th,
  .inventario-movimientos td {
    display: block;
  }

  .inventario-movimientos thead {
    display: none;
  }
}

@container inventario-panel (min-inline-size: 36rem) {
  .inventario-linea {
    grid-template-columns: minmax(0, 1fr) 8rem auto;
  }

  .inventario-productos {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
}

@container inventario-lineas (inline-size < 28rem),
@container inventario-existencias (inline-size < 28rem),
@container inventario-movimientos (inline-size < 42rem) {
  .inventario-tabla tr {
    margin: 0.55rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
    border-radius: 0.55rem;
  }

  .inventario-tabla tbody th {
    position: sticky;
    inset-block-start: 0;
    inset-inline-start: auto;
    z-index: 2;
    background: color-mix(in srgb, var(--color-primario) 12%, white);
  }

  .inventario-tabla td::before {
    display: block;
    margin-block-end: 0.1rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--color-primario);
  }

  .inventario-tabla td:nth-child(2)::before { content: var(--inv-c2); }
  .inventario-tabla td:nth-child(3)::before { content: var(--inv-c3); }
  .inventario-tabla td:nth-child(4)::before { content: var(--inv-c4); }
  .inventario-tabla td:nth-child(5)::before { content: var(--inv-c5); }
  .inventario-tabla td:nth-child(6)::before { content: var(--inv-c6); }
  .inventario-tabla td:nth-child(7)::before { content: var(--inv-c7); }
  .inventario-tabla td:nth-child(8)::before { content: var(--inv-c8); }
  .inventario-tabla td:nth-child(9)::before { content: var(--inv-c9); }

  .inventario-tabla :is(th, td) {
    white-space: normal;
  }
}
</style>
