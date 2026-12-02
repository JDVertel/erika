<script>
import { mapActions, mapState } from "vuex";
import moment from "moment";
import localApi from "@/api/localApi";
import { apariencia } from "@/theme";
import logoBase from "@/assets/logo.png";

export default {
  data: () => ({
    B_tipodoc: "",
    B_numdoc: "",
    selec_prod: "",
    select_categ: "",
    cant: "",
    DataFactura: [],
    /*  */
    idfactura: "",
    idpaciente: "",
    /*  */
    idips: "1",
    /*  */
    paramsInventario: {},
    /* crear pacientte */
    name1: "",
    name2: "",
    apell1: "",
    apell2: "",
    celular: "",
    email: "",
    dir: "",
    fnacimiento: "",
    sexo: "",
    email: "",
    dir: "",
    f_nacimiento: "",
    paramsPaciente: [],
    Guardar_p_isButtonDisabled: false,
    datapacientenuevo: [],
    filtro: [],
    combos: [],
    selectcombo: [],
    selec_combo: "",
    cantFact: "",
    FacturasDiarias: [],
    facturasHistorico: [],
    avisoVenta: "",
    avisoHistorico: "",
  }),
  methods: {
    ...mapActions("Agendas", [
      "getDatabyParam",
      "getDataUsersbyParam",
      "DeleteItem",
      "clearDataStoreA",
      "clearStorePaciente",
      "NewgetDataUsersbyParam",
      "createEntradanewPaciente",
    ]),
    ...mapActions("vitrina", [
      "getDatosVitrinabyParams",
      "createEntradaFacturaDetalle",
      "createEntradaFacturaCabecera",
      "getListFacturasDia",
      "getCurrentIdFactura",
      "UpdateNewIdFactura",
    ]),

    /* ----------------------------------------------------------------------------------------------------------- */
    async BTN_Buscar_paciente() {
      this.avisoVenta = "";
      if (!this.B_tipodoc || !this.B_numdoc) {
        this.avisoVenta = "Indica el tipo y el número de documento.";
        return;
      }
      this.idpaciente = this.B_tipodoc + this.B_numdoc;
      this.paramsPaciente = [
        {
          bd: "pacientes",
          parametro: "numdoc",
          valor: this.idpaciente,
          rta: "setStatePaciente",
        },
      ];
      await this.getDataUsersbyParam(this.paramsPaciente);
      this.$nextTick(() => this.$refs.resultadoCliente?.focus());
    },
    agregarLinea() {
      this.avisoVenta = "";
      if (!this.select_categ || !this.selec_prod) {
        this.avisoVenta = "Elige categoría y artículo.";
        return;
      }
      if (this.esPaquete) {
        if (!this.selec_combo) {
          this.avisoVenta = "Elige el paquete del servicio.";
          return;
        }
        this.cantFact = 1;
        this.AddServicio();
        return;
      }
      if (!(Number(this.cantFact) > 0)) {
        this.avisoVenta = "Elige una cantidad mayor que cero.";
        return;
      }
      this.AddArticulo();
    },
    /* ----------------------------------------------------------------------------------------------------------- */
    async BTN_registar_Paciente() {
      this.idpaciente = this.B_tipodoc + this.B_numdoc;
      this.paramsGuardarPaciente = [
        {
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
        },
      ];
      await this.createEntradanewPaciente(this.paramsGuardarPaciente[0]);
      this.BTN_Buscar_paciente();
    },
    existenciaRestante(producto) {
      const stock = Number(producto?.cant);
      const base = Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0;
      const usado = this.DataFactura.reduce((suma, item) => {
        if (item.categoria !== "producto") {
          return suma;
        }
        const mismo = producto?.id
          ? String(item.id_producto) === String(producto.id)
          : item.nombre === producto?.nombre;
        return mismo ? suma + Number(item.cant || 0) : suma;
      }, 0);
      return Math.max(0, base - usado);
    },
    AddArticulo() {
      const cantidad = Number(this.cantFact);
      const disponible = this.existenciaRestante(this.selec_prod);
      if (!Number.isInteger(cantidad) || cantidad < 1) {
        this.avisoVenta = "La cantidad debe ser un número entero mayor que cero.";
        return;
      }
      if (cantidad > disponible) {
        this.avisoVenta = disponible > 0
          ? `Puedes agregar hasta ${disponible} de ${this.selec_prod.nombre}.`
          : `${this.selec_prod.nombre} está agotado.`;
        return;
      }
      let itemA = {
        idpac: this.idpaciente,
        idfact: this.idfactura,
        idips: this.idips,
        /*  */

        categoria: this.select_categ,
        nombre: this.selec_prod.nombre,
        id_producto: this.selec_prod.id || "",
        combo: 1,
        precio: this.selec_prod.precio,
        precio_compra: this.selec_prod.precio_compra ?? null,
        cant: Number(this.cantFact),
        subt: Number(this.selec_prod.precio * this.cantFact),
        /*  */
        fecha: moment().format("YYYY-MM-DD"),
      };
      this.DataFactura = [...this.DataFactura, itemA];
      this.clearCampos();
    },

    AddServicio() {
      let itemS = {
        idpac: this.idpaciente,
        idfact: this.idfactura,
        idips: this.idips,
        /*  */
        categoria: this.select_categ,
        nombre: this.selec_prod.nombre,
        combo: this.selec_combo.cant,
        precio: this.selec_combo.precio,
        cant: Number(this.cantFact),
        subt: Number(this.cantFact * this.selec_combo.precio),
        /*  */
        fecha: moment().format("YYYY-MM-DD"),
      };
      this.DataFactura = [...this.DataFactura, itemS];
      this.clearCampos();
    },
    clearCampos() {
      this.selec_prod = "";
      this.selec_combo = "";
      this.combos = [];
      this.selectcombo = [];
      this.cantFact = "";
    },
    eliminaritem(index) {
      console.log(index);
      this.DataFactura.splice(index, 1);
    },

    categSeleccionada(categoria) {
      if (!categoria) {
        this.filtro = [];
        this.selec_prod = "";
        this.selec_combo = "";
        this.selectcombo = [];
        return;
      }
      const lista = this.StateInventario?.[0];
      this.filtro = (Array.isArray(lista) ? lista : []).filter(
        (producto) => producto.tipo === categoria
      );
      this.selec_prod = "";
      this.selec_combo = "";
      return;
    },

    FiltrarCombos(opc, id) {
      if (!id) {
        this.combos = [];
        this.selectcombo = [];
        return;
      }
      if (opc !== "producto") {
        console.log("dato consulta combo:", id);
        const lista = Array.isArray(this.StateInventario?.[0]) ? this.StateInventario[0] : [];
        this.combos = lista.filter((combo) => combo.nombre === id);
        this.selec_combo = "";
        this.selectcombo = this.combos[0]?.precios || [];
        console.log(this.selectcombo);
      }
    },

    abrirNuevaFactura() {
      this.$refs.facturaDialog?.showModal();
    },
    abrirFacturasHoy() {
      this.ventasDiarias();
      this.$refs.hoyDialog?.showModal();
    },
    cancelar_cerrarmodal() {
      this.name1 = "";
      this.name2 = "";
      this.apell1 = "";
      this.apell2 = "";
      this.celular = "";
      this.email = "";
      this.dir = "";
      this.fnacimiento = "";
      this.B_tipodoc = "";
      this.B_numdoc = "";

      this.vaciarStorePaciente();
    },

    async crearNuevoRegistroFactura() {
      this.avisoVenta = "";
      if (!this.DataFactura.length) {
        this.avisoVenta = "Agrega al menos un artículo al listado.";
        return;
      }
      if (Number(this.existepaciente) !== 1 || !this.idpaciente) {
        this.avisoVenta = "Consulta o crea el cliente antes de facturar.";
        return;
      }
      try {
        // 1. Traer y actualizar el ID de factura de forma atómica
        const {
          idFactura: currentIdFactura,
          id: counterId,
        } = await this.CurrentIdFactura();
        const newIdFactura = currentIdFactura + 1;

        // 2. Guardar el nuevo ID en la tabla de contadores
        await this.saveNewIdFactura(newIdFactura, counterId);

        // 3. Asignar el nuevo ID a cada elemento en DataFactura
        this.actualizarIdFactura(newIdFactura);

        // 4. Guardar la factura
        await this.GuardarFactura();

        // 5. Limpiar la información
        this.vaciarStorePaciente();
        this.Alerta_ok();
        this.vaciarformulario();
        this.$refs.facturaDialog?.close();
        await this.ventasDiarias();
      } catch (error) {
        console.error("Error al crear el nuevo registro de factura:", error);
        const texto = error?.response?.data?.error || "No se pudo facturar la venta.";
        Swal.fire({
          title: "No se facturó",
          text: texto,
          icon: "error",
          confirmButtonText: "Aceptar",
        });
      }
    },

    actualizarIdFactura(newIdFactura) {
      this.DataFactura = this.DataFactura.map((item) => ({
        ...item,
        idfact: newIdFactura,
        idpac: this.idpaciente,
      }));
      this.idfactura = newIdFactura;
      console.log(this.DataFactura);
    },

    async GuardarFactura() {
      try {
        // Guardar cabecera
        const Datacabecera = {
          idpac: this.idpaciente,
          idips: this.idips,
          idfact: this.idfactura,
          fecha: moment().format("YYYY-MM-DD"),
        };
        await this.createEntradaFacturaCabecera(Datacabecera);

        // Guardar detalle
        await this.createEntradaFacturaDetalle(this.DataFactura);
      } catch (error) {
        console.error("Error al guardar la factura:", error);
        throw error;
      }
    },
    textoMomento(valor) {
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
    },

    Alerta_ok() {
      // Simula un proceso largo
      Swal.fire({
        title: "¡Proceso finalizado!",
        text: "Venta facturada exitosamente.",
        icon: "success",
        confirmButtonText: "Aceptar",
      });
    },

    vaciarformulario() {
      this.B_tipodoc = "";
      this.B_numdoc = "";
      this.selec_prod = "";
      this.select_categ = "";
      this.cant = "";
      this.DataFactura = [];
      /*  */
      this.idfactura = "";
      this.idpaciente = "";
      /*  */
      this.idips = "1";
      /*  */
      this.paramsInventario = {};
      /* crear pacientte */
      this.name1 = "";
      this.name2 = "";
      this.apell1 = "";
      this.apell2 = "";
      this.celular = "";
      this.email = "";
      this.dir = "";
      this.fnacimiento = "";
      this.email = "";
    },

    vaciarStorePaciente() {
      this.clearStorePaciente();
    },

    async ventasDiarias() {
      try {
        const { data } = await localApi.get("/facturas.json");
        const lista = Object.values(data || {});
        this.facturasHistorico = lista.sort((a, b) =>
          String(b.vendido_en || b.fecha || "").localeCompare(String(a.vendido_en || a.fecha || ""))
        );
        this.avisoHistorico = "";
      } catch (error) {
        this.avisoHistorico = error?.response?.data?.error || "No se pudieron cargar las ventas.";
      }
    },
    totalDe(factura) {
      return (factura?.detalle || []).reduce((suma, item) => suma + Number(item.subt || 0), 0);
    },
    pesos(valor) {
      return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
      }).format(Number(valor || 0));
    },

    async CurrentIdFactura() {
      const params = {
        bd: "counters",
        parametro: "idIps",
        valor: 1,
      };
      try {
        const result = await this.getCurrentIdFactura(params);
        //   console.log("ID Factura:", result);
        return result;
      } catch (err) {
        console.error(err);
        return null; // O puedes lanzar el error si prefieres
      }
    },

    saveNewIdFactura(fact, id) {
      const params = {
        bd: "counters",
        id: id,
        idFact: fact,
      };
      return this.UpdateNewIdFactura(params);
    },
  },
  computed: {
    ...mapState("Agendas", ["existepaciente", "datapaciente"]),

    ...mapState("vitrina", ["StateInventario", "StateFacturasDiarias"]),

    logoVenta() {
      return apariencia.logoMenu || logoBase;
    },
    esPaquete() {
      return ["clase", "fisioterapia", "consulta"].includes(this.select_categ);
    },
    existenciaSeleccionada() {
      if (this.select_categ !== "producto" || !this.selec_prod) {
        return null;
      }
      return this.existenciaRestante(this.selec_prod);
    },
    claseDisponibles() {
      const cantidad = this.existenciaSeleccionada;
      if (cantidad === null) {
        return "";
      }
      if (cantidad <= 2) {
        return "disponibles-bajo";
      }
      if (cantidad <= 8) {
        return "disponibles-medio";
      }
      return "disponibles-alto";
    },
    nombresDisponibles() {
      return this.select_categ ? this.filtro : [];
    },
    categoriasUnicas() {
      const lista = this.StateInventario?.[0];
      if (!Array.isArray(lista)) return [];
      return [...new Set(lista.map((item) => item.tipo))];
    },
    facturasDeHoy() {
      return this.facturasHistorico.filter((factura) => String(factura.fecha || "").slice(0, 10) === this.fechaHoy);
    },
    totalHoy() {
      return this.facturasDeHoy.reduce((suma, factura) => suma + this.totalDe(factura), 0);
    },
    productosDelDia() {
      const mapa = new Map();
      this.facturasDeHoy.forEach((factura) => {
        (factura.detalle || []).forEach((item) => {
          const nombre = item.nombre || "Sin nombre";
          const actual = mapa.get(nombre) || { nombre, cant: 0, total: 0 };
          actual.cant += Number(item.cant || 0);
          actual.total += Number(item.subt || 0);
          mapa.set(nombre, actual);
        });
      });
      const lista = [...mapa.values()].sort((a, b) => b.cant - a.cant || b.total - a.total);
      const maximo = lista[0]?.cant || 1;
      return lista.map((item) => ({ ...item, porcentaje: Math.max(4, Math.round((item.cant / maximo) * 100)) }));
    },
    productoMasVendido() {
      return this.productosDelDia[0] || null;
    },
    tendencia() {
      const dias = [];
      for (let indice = 6; indice >= 0; indice -= 1) {
        const fecha = moment().subtract(indice, "days").format("YYYY-MM-DD");
        const total = this.facturasHistorico
          .filter((factura) => String(factura.fecha || "").slice(0, 10) === fecha)
          .reduce((suma, factura) => suma + this.totalDe(factura), 0);
        const [anio, mes, dia] = fecha.split("-").map(Number);
        dias.push({
          fecha,
          total,
          etiqueta: new Intl.DateTimeFormat("es", { weekday: "short", day: "numeric" }).format(new Date(anio, mes - 1, dia)),
        });
      }
      const maximo = Math.max(...dias.map((dia) => dia.total), 1);
      return dias.map((dia) => ({ ...dia, porcentaje: dia.total ? Math.max(4, Math.round((dia.total / maximo) * 100)) : 0 }));
    },

    totalFactura() {
      return this.DataFactura.reduce((acc, item) => acc + item.subt, 0);
    },

    fechaHoy() {
      return moment().format("YYYY-MM-DD");
    },
  },
  /* cargar estado de inventario */
  created() {
    Promise.all([
      (this.paramsInventario = {
        bd: "vitrina",
        parametro: "id_ips",
        valor: this.idips,
        mutation: "setStateInventario",
      }),
      this.getDatosVitrinabyParams(this.paramsInventario),
    ]);
    this.ventasDiarias();
  },
};
</script>

<template>
  <div class="container mt-4">
    <div class="venta-encabezado">
      <h2 id="venta-dia-titulo">Facturas diarias</h2>
      <div class="venta-acciones">
        <button type="button" class="btn btn-primary btn-sm" @click="abrirNuevaFactura">+ Nueva factura</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" @click="abrirFacturasHoy">Facturas de hoy</button>
      </div>
    </div>
    <p v-if="avisoHistorico" class="venta-aviso" role="status">{{ avisoHistorico }}</p>
    <div class="venta-dashboard">
          <article class="venta-tarjeta">
            <p>Ventas de hoy</p>
            <strong>{{ facturasDeHoy.length }}</strong>
          </article>
          <article class="venta-tarjeta">
            <p>Total de hoy</p>
            <strong>{{ pesos(totalHoy) }}</strong>
          </article>
          <article class="venta-tarjeta">
            <p>Producto más vendido</p>
            <strong>{{ productoMasVendido ? productoMasVendido.nombre : "Sin ventas" }}</strong>
            <span v-if="productoMasVendido">{{ productoMasVendido.cant }} unidades</span>
          </article>
        </div>
        <section class="venta-panel" aria-labelledby="venta-top-titulo">
          <h3 id="venta-top-titulo">Más vendidos hoy</h3>
          <p v-if="!productosDelDia.length">Hoy no hay artículos vendidos.</p>
          <ul v-else class="venta-barras">
            <li v-for="item in productosDelDia" :key="item.nombre">
              <span>{{ item.nombre }}</span>
              <span class="venta-pista" aria-hidden="true"><span class="venta-relleno" :style="{ '--porcentaje': item.porcentaje + '%' }"></span></span>
              <span>{{ item.cant }} · {{ pesos(item.total) }}</span>
            </li>
          </ul>
        </section>
        <section class="venta-panel" aria-labelledby="venta-tendencia-titulo">
          <h3 id="venta-tendencia-titulo">Tendencia de 7 días</h3>
          <ul class="venta-barras">
            <li v-for="dia in tendencia" :key="dia.fecha">
              <span>{{ dia.etiqueta }}</span>
              <span class="venta-pista" aria-hidden="true"><span class="venta-relleno" :style="{ '--porcentaje': dia.porcentaje + '%' }"></span></span>
              <span>{{ pesos(dia.total) }}</span>
            </li>
          </ul>
        </section>
    <dialog ref="facturaDialog" class="venta-dialog" closedby="any" aria-labelledby="venta-factura-titulo">
      <div class="venta-dialog-cabecera">
        <h2 id="venta-factura-titulo">Nueva factura</h2>
        <form method="dialog">
          <button type="submit" class="btn btn-outline-secondary btn-sm">Cerrar</button>
        </form>
      </div>
      <div class="card venta-flujo">
          <ol class="venta-pasos">
            <li :aria-current="DataFactura.length ? undefined : 'step'">Listado</li>
            <li :aria-current="DataFactura.length ? 'step' : undefined">Cliente</li>
          </ol>
          <section class="venta-panel" aria-labelledby="venta-listado-titulo">
            <div class="venta-listado-cabecera">
              <img class="venta-logo" :src="logoVenta" alt="Logo" />
              <div class="venta-listado-controles">
            <h2 id="venta-listado-titulo">Listado</h2>
            <form class="venta-linea" aria-labelledby="venta-listado-titulo" @submit.prevent="agregarLinea">
              <div class="venta-campo">
                <label for="categoriaSelect">Categoría</label>
                <select id="categoriaSelect" name="categoria" class="form-select form-select-sm" v-model="select_categ" @change="categSeleccionada(select_categ)">
                  <option value="">Selecciona</option>
                  <option v-for="categoria in categoriasUnicas" :key="categoria" :value="categoria">{{ categoria }}</option>
                </select>
              </div>
              <div class="venta-campo">
                <label for="venta-nombre">Nombre</label>
                <select id="venta-nombre" name="nombre" class="form-select form-select-sm" v-model="selec_prod" :disabled="!select_categ" @change="FiltrarCombos(select_categ, selec_prod && selec_prod.nombre)">
                  <option v-if="select_categ" value="">Selecciona</option>
                  <option v-for="(desc, index) in nombresDisponibles" :key="desc.id || index" :value="{ id: desc.id, nombre: desc.nombre, precio: desc.precio, cant: desc.cant }">
                    {{ desc.nombre }}
                  </option>
                </select>
              </div>
              <div class="venta-campo" v-if="esPaquete">
                <label for="venta-paquete">Paquete</label>
                <select id="venta-paquete" name="paquete" class="form-select form-select-sm" v-model="selec_combo">
                  <option value="">Selecciona</option>
                  <option v-for="(combo, index) in selectcombo" :key="index" :value="{ precio: combo.precio, cant: combo.cant }">({{ combo.cant }}) / ${{ combo.precio }}</option>
                </select>
              </div>
              <div class="venta-campo" v-if="!esPaquete">
                <label for="cantidadInput">Cantidad <span v-if="existenciaSeleccionada !== null" id="cantidad-disponibles" class="cantidad-disponibles" :class="claseDisponibles">({{ existenciaSeleccionada }} disponibles)</span></label>
                <input id="cantidadInput" name="cantidad" type="number" inputmode="numeric" min="1" :max="existenciaSeleccionada === null ? undefined : existenciaSeleccionada" step="1" enterkeyhint="done" class="form-control form-control-sm" v-model="cantFact" :aria-describedby="existenciaSeleccionada === null ? undefined : 'cantidad-disponibles'" />
              </div>
              <button type="submit" class="btn btn-primary btn-sm" :disabled="existenciaSeleccionada === 0">Agregar</button>
            </form>
            <p v-if="avisoVenta" class="venta-aviso" role="alert">{{ avisoVenta }}</p>
              </div>
            </div>
            <div class="venta-marco venta-marco-lineas" tabindex="0" role="region" aria-labelledby="venta-lineas-caption">
              <table class="venta-tabla venta-lineas">
                <caption id="venta-lineas-caption">Artículos del listado</caption>
                <thead>
                  <tr>
                    <th>Artículo</th>
                    <th>Categoría</th>
                    <th>Cantidad</th>
                    <th>Subtotal</th>
                    <th>Quitar</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in DataFactura" :key="index">
                    <th scope="row">{{ item.nombre }}</th>
                    <td>{{ item.categoria }}</td>
                    <td>{{ item.cant }}</td>
                    <td>{{ pesos(item.subt) }}</td>
                    <td>
                      <button type="button" class="btn btn-sm btn-outline-secondary" @click="eliminaritem(index)">Quitar</button>
                    </td>
                  </tr>
                  <tr v-if="!DataFactura.length">
                    <td colspan="5">Todavía no hay artículos en el listado.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="venta-total">Total {{ pesos(totalFactura) }}</p>
          </section>
          <section class="venta-panel" aria-labelledby="venta-cliente-titulo">
            <h2 id="venta-cliente-titulo">Cliente</h2>
            <p v-if="!DataFactura.length" class="venta-ayuda">Cuando el listado tenga artículos, aquí consultas o creas el cliente.</p>
            <search v-else aria-labelledby="venta-cliente-titulo">
              <form class="venta-buscar" aria-labelledby="venta-cliente-titulo" @submit.prevent="BTN_Buscar_paciente">
                <div class="venta-campo">
                  <label for="tipodocSelect">Tipo de documento</label>
                  <select id="tipodocSelect" name="tipo_documento" class="form-select form-select-sm" v-model="B_tipodoc" required>
                    <option value="">Selecciona</option>
                    <option value="CC">CC</option>
                    <option value="TI">TI</option>
                    <option value="CE">CE</option>
                    <option value="PA">PAS</option>
                  </select>
                </div>
                <div class="venta-campo">
                  <label for="text_numdoc">Número</label>
                  <input id="text_numdoc" name="numdoc" type="text" inputmode="numeric" enterkeyhint="search" autocomplete="off" class="form-control form-control-sm" v-model="B_numdoc" required />
                </div>
                <button type="submit" class="btn btn-primary btn-sm">Buscar</button>
              </form>
            </search>
            <form v-if="Number(existepaciente) === 2" class="venta-crear" @submit.prevent="BTN_registar_Paciente">
              <h3 id="venta-resultado" ref="resultadoCliente" tabindex="-1">Cliente no encontrado</h3>
              <p>Regístralo para poder facturar el listado.</p>
              <div class="venta-crear-campos">
                <div class="venta-campo"><label for="text_1nombre">Primer nombre</label><input id="text_1nombre" name="nombre" type="text" autocomplete="given-name" class="form-control form-control-sm" v-model="name1" required /></div>
                <div class="venta-campo"><label for="text_2nombre">Segundo nombre</label><input id="text_2nombre" name="segundo_nombre" type="text" autocomplete="additional-name" class="form-control form-control-sm" v-model="name2" /></div>
                <div class="venta-campo"><label for="text_1apelli">Primer apellido</label><input id="text_1apelli" name="apellido" type="text" autocomplete="family-name" class="form-control form-control-sm" v-model="apell1" required /></div>
                <div class="venta-campo"><label for="text_2apell">Segundo apellido</label><input id="text_2apell" name="segundo_apellido" type="text" autocomplete="family-name" class="form-control form-control-sm" v-model="apell2" /></div>
                <div class="venta-campo"><label for="text_tel">Celular</label><input id="text_tel" name="celular" type="tel" autocomplete="tel" inputmode="tel" class="form-control form-control-sm" v-model="celular" required /></div>
                <div class="venta-campo"><label for="text_email">Correo</label><input id="text_email" name="email" type="email" autocomplete="email" class="form-control form-control-sm" v-model="email" /></div>
                <div class="venta-campo venta-campo-ancho"><label for="text_direccion">Dirección</label><input id="text_direccion" name="direccion" type="text" autocomplete="street-address" class="form-control form-control-sm" v-model="dir" /></div>
                <div class="venta-campo"><label for="venta-sexo">Sexo</label><select id="venta-sexo" name="sexo" class="form-select form-select-sm" v-model="sexo" required><option value="">Selecciona</option><option value="Femenino">Femenino</option><option value="Masculino">Masculino</option></select></div>
                <div class="venta-campo"><label for="venta-nacimiento">Fecha de nacimiento</label><input id="venta-nacimiento" name="nacimiento" type="date" autocomplete="bday" class="form-control form-control-sm" v-model="fnacimiento" required /></div>
              </div>
              <div class="venta-acciones">
                <button type="button" class="btn btn-outline-secondary btn-sm" @click="cancelar_cerrarmodal()">Cancelar</button>
                <button type="submit" class="btn btn-primary btn-sm">Registrar cliente</button>
              </div>
            </form>
            <div v-if="Number(existepaciente) === 1" class="venta-hallado">
              <h3 ref="resultadoCliente" tabindex="-1">Cliente encontrado</h3>
              <p v-for="(pac, index) in datapaciente" :key="index">{{ pac.numdoc }} · {{ pac.name1 }} {{ pac.name2 }} {{ pac.apell1 }} {{ pac.apell2 }}</p>
              <form @submit.prevent="crearNuevoRegistroFactura">
                <button type="submit" class="btn btn-primary btn-sm">Facturar {{ pesos(totalFactura) }}</button>
              </form>
            </div>
          </section>
        </div>
    </dialog>
    <dialog ref="hoyDialog" class="venta-dialog" closedby="any" aria-labelledby="venta-hoy-titulo">
      <div class="venta-dialog-cabecera">
        <h2 id="venta-hoy-titulo">Facturas de hoy</h2>
        <form method="dialog">
          <button type="submit" class="btn btn-outline-secondary btn-sm">Cerrar</button>
        </form>
      </div>
        <div class="venta-marco venta-marco-dia" tabindex="0" role="region" aria-labelledby="venta-dia-caption">
          <table class="venta-tabla venta-dia">
            <caption id="venta-dia-caption">Facturas de hoy</caption>
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Artículos</th>
                <th>Total</th>
                <th>Quién vendió</th>
                <th>Cuándo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in facturasDeHoy" :key="item.id">
                <th scope="row">{{ item.idpac }}</th>
                <td>
                  <span v-for="(subItem, subIndex) in item.detalle" :key="subIndex" class="venta-linea-texto">{{ subItem.cant }} × {{ subItem.nombre }}</span>
                </td>
                <td>{{ pesos(totalDe(item)) }}</td>
                <td>{{ item.nombre_usuario || "—" }}</td>
                <td>{{ textoMomento(item.vendido_en || item.fecha) }}</td>
              </tr>
              <tr v-if="!facturasDeHoy.length">
                <td colspan="5">Hoy no hay facturas.</td>
              </tr>
            </tbody>
          </table>
        </div>
    </dialog>
  </div>

  <!-- ---------------------------------------------------------------------------------------- -->
</template>

<style>
.venta-encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-block-end: 0.8rem;
}

.venta-encabezado h2 {
  margin: 0;
}

.venta-dialog {
  inline-size: min(96vw, 76rem);
  max-inline-size: calc(100vw - 1.5rem);
  max-block-size: min(92dvh, 54rem);
  margin: auto;
  padding: 1rem 1.1rem 1.25rem;
  border: 0;
  border-radius: 0.8rem;
  overflow: auto;
}

.venta-dialog::backdrop {
  background: rgb(0 0 0 / 45%);
}

.venta-dialog-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-block-end: 0.6rem;
}

.venta-dialog-cabecera h2,
.venta-dialog-cabecera form {
  margin: 0;
}

.venta-flujo {
  container: venta / inline-size;
  padding: 0.8rem;
}

.venta-pasos {
  display: flex;
  gap: 0.8rem;
  margin: 0 0 0.8rem;
  padding: 0;
  list-style: none;
  font-size: 0.8rem;
  font-weight: 700;
}

.venta-pasos li[aria-current="step"] {
  color: var(--color-primario);
  text-decoration: underline;
  text-underline-offset: 0.2rem;
}

.venta-panel {
  margin-block-end: 1rem;
}

.venta-listado-cabecera {
  display: grid;
  gap: 0.75rem;
  align-items: center;
  margin-block-end: 0.75rem;
}

.venta-logo {
  justify-self: center;
  inline-size: min(100%, 7rem);
  block-size: auto;
  max-block-size: 7rem;
  object-fit: contain;
}

.venta-listado-controles {
  min-inline-size: 0;
}

@container venta (min-inline-size: 40rem) {
  .venta-listado-cabecera {
    grid-template-columns: 7.5rem minmax(0, 1fr);
    align-items: start;
  }

  .venta-logo {
    justify-self: start;
  }
}

.venta-panel h2,
.venta-panel h3 {
  font-size: 1.05rem !important;
  margin-block: 0.2rem 0.55rem;
}

.venta-linea,
.venta-buscar,
.venta-crear-campos {
  display: grid;
  gap: 0.6rem;
}

.venta-campo {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-inline-size: 0;
}

.venta-campo label {
  font-size: 0.75rem;
  font-weight: 700;
}

.venta-campo :is(input, select) {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
}

.venta-campo :is(input, select):focus-visible,
.venta-flujo button:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.venta-linea > button,
.venta-buscar > button {
  justify-self: start;
  align-self: end;
}

@container venta (min-inline-size: 46rem) {
  .venta-linea {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: end;
  }

  .venta-buscar {
    grid-template-columns: 10rem 14rem auto;
    align-items: end;
  }

  .venta-crear-campos {
    grid-template-columns: 1fr 1fr;
  }

  .venta-campo-ancho {
    grid-column: 1 / -1;
  }
}

.cantidad-disponibles {
  font-size: 0.68rem;
  font-weight: 700;
  white-space: nowrap;
}

.disponibles-bajo {
  color: #9b1c1c;
}

.disponibles-medio {
  color: #8a6400;
}

.disponibles-alto {
  color: #1b6b57;
}

.venta-ayuda,
.venta-aviso {
  margin: 0.4rem 0 0.8rem;
  font-size: 0.85rem;
}

.venta-total,
.venta-aviso {
  font-weight: 700;
  color: var(--color-primario);
}

.venta-acciones {
  display: flex;
  gap: 0.4rem;
  margin-block-start: 0.6rem;
}

.venta-marco {
  overflow: auto;
  max-inline-size: 100%;
  max-block-size: min(28rem, 70dvh);
  border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
  border-radius: 0.75rem;
  background: #fff;
}

.venta-marco-lineas {
  container: venta-lineas / inline-size;
  inline-size: 100%;
}

.venta-marco-dia {
  container: venta-dia / inline-size;
}

.venta-tabla {
  inline-size: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.85rem;
  background: #fff;
}

.venta-lineas {
  --venta-c2: "Categoría";
  --venta-c3: "Cantidad";
  --venta-c4: "Subtotal";
  --venta-c5: "Quitar";
}

.venta-dia {
  --venta-c2: "Artículos";
  --venta-c3: "Total";
  --venta-c4: "Quién vendió";
  --venta-c5: "Cuándo";
}

.venta-tabla caption {
  caption-side: top;
  padding: 0.55rem 0.75rem;
  text-align: start;
  font-weight: 700;
  color: var(--color-primario);
}

.venta-tabla :is(th, td) {
  padding: 0.45rem 0.7rem;
  text-align: start;
  vertical-align: middle;
  border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
  background: #fff;
}

.venta-tabla thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
}

.venta-tabla tbody th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  font-weight: 700;
  background: #fff;
}

.venta-linea-texto {
  display: block;
}

.venta-dashboard {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 0.6rem;
  margin-block: 0.6rem 1rem;
}

.venta-tarjeta {
  padding: 0.7rem 0.8rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 28%, white);
  border-radius: 0.6rem;
  background: color-mix(in srgb, var(--color-primario) 7%, white);
}

.venta-tarjeta p,
.venta-tarjeta span {
  margin: 0;
  font-size: 0.75rem;
}

.venta-tarjeta strong {
  display: block;
  margin-block: 0.15rem;
  font-size: 1.15rem;
  color: var(--color-primario);
}

.venta-barras {
  display: grid;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.venta-barras li {
  display: grid;
  grid-template-columns: minmax(4.5rem, 8rem) minmax(0, 1fr) auto;
  gap: 0.45rem;
  align-items: center;
  font-size: 0.8rem;
}

.venta-pista {
  display: block;
  block-size: 0.55rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-primario) 14%, white);
}

.venta-relleno {
  display: block;
  block-size: 100%;
  inline-size: var(--porcentaje);
  border-radius: inherit;
  background: var(--color-primario);
}

@container venta-lineas (inline-size < 40rem) {
  .venta-lineas,
  .venta-lineas thead,
  .venta-lineas tbody,
  .venta-lineas tr,
  .venta-lineas th,
  .venta-lineas td {
    display: block;
  }

  .venta-lineas thead {
    display: none;
  }
}

@container venta-dia (inline-size < 42rem) {
  .venta-dia,
  .venta-dia thead,
  .venta-dia tbody,
  .venta-dia tr,
  .venta-dia th,
  .venta-dia td {
    display: block;
  }

  .venta-dia thead {
    display: none;
  }
}

@container venta-lineas (inline-size < 40rem),
@container venta-dia (inline-size < 42rem) {
  .venta-tabla tr {
    margin: 0.55rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
    border-radius: 0.55rem;
  }

  .venta-tabla tbody th {
    position: sticky;
    inset-block-start: 0;
    inset-inline-start: auto;
    z-index: 2;
    background: color-mix(in srgb, var(--color-primario) 12%, white);
  }

  .venta-tabla td::before {
    content: var(--venta-c2);
    display: block;
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--color-primario);
  }

  .venta-tabla td:nth-child(3)::before { content: var(--venta-c3); }
  .venta-tabla td:nth-child(4)::before { content: var(--venta-c4); }
  .venta-tabla td:nth-child(5)::before { content: var(--venta-c5); }
}
</style>
