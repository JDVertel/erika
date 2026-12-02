<script>
import { uploadImage } from "@/api/session";
import { mapActions, mapState } from "vuex";

export default {
  data: () => ({
    //Articulos
    p_nombre: "",
    p_detalle: "",
    p_precio: "",
    p_precio_compra: "",
    p_cant: "",
    p_tipo: "",
    P_image: null,
    Productos: [],

    //servicios
    s_nombre: "",
    s_categoria: "",
    s_detalle: "",
    s_precio: "",
    s_image: null,
    Servicios: [],
    s_tipo: "",
    //swiches
    modalOption: "",
    //images
    local_Image: null,
    file: null,
    fotosProducto: [],
    fotosNuevasP: [],
    fotosServicio: [],
    fotosNuevasS: [],
    /* imagenes */
    imagenes: [],
    imagen: null,
    IMG: null,

    NewModal: false,
    ArrayPrecios: [],
    preciosVisibles: { nombre: "", filas: [] },
    avisoProducto: "",
  }),

  methods: {
    ...mapActions("vitrina", [
      "load_Vitrina",
      "updateVitrinaP",
      "updateVitrinaS",
      "createEntradaVitrina",
      "createEntradaVitrinaS",
      "DeleteItemVitrina",
      "CambiarEstadoVitrina",
    ]),

    B_nuevo() {
      this.limpiarmodal();
      this.modalOption = "N";
    },

    B_nuevaClase() {
      this.limpiarmodal();
      this.modalOption = "N";
      this.s_tipo = "clase";
    },

    limpiarmodal() {
      /* limpia los campos de los modales de la vitrina */
      this.p_id = "";
      this.p_id_ips = "";
      this.p_tipo = "";
      this.p_nombre = "";
      this.p_detalle = "";
      this.p_precio = "";
      this.p_precio_compra = "";
      this.p_cant = "";
      this.p_publicado = "";

      this.s_id = "";
      this.s_id_ips = "";
      this.s_nombre = "";
      this.s_detalle = "";
      this.s_tipo = "";
      this.s_precio = "";
      this.s_cant = "";
      this.s_publicado = "";

      this.Servicios = [];
      this.Productos = [];
      this.Opc = "";
      this.local_Image = null;
      this.data = null;
      this.modalOption = "";
      this.file = null;
      this.ArrayPrecios= [];
      this.revocarFotos(this.fotosNuevasP);
      this.revocarFotos(this.fotosNuevasS);
      this.fotosProducto = [];
      this.fotosNuevasP = [];
      this.fotosServicio = [];
      this.fotosNuevasS = [];
    },

    fotosDe(data) {
      if (Array.isArray(data?.imagenes) && data.imagenes.length) {
        return data.imagenes.filter(Boolean).slice(0, 3);
      }
      return data?.img ? [data.img] : [];
    },

    revocarFotos(lista) {
      (lista || []).forEach((item) => {
        if (item.preview) {
          URL.revokeObjectURL(item.preview);
        }
      });
    },

    agregarFotos(evento, guardadas, nuevas) {
      const cupo = 3 - guardadas.length - nuevas.length;
      const files = [...(evento.target.files || [])].slice(0, Math.max(0, cupo));
      evento.target.value = "";
      files.forEach((file) => {
        nuevas.push({ file, preview: URL.createObjectURL(file) });
      });
    },

    quitarFotoGuardada(lista, indice) {
      lista.splice(indice, 1);
    },

    quitarFotoNueva(lista, indice) {
      const [item] = lista.splice(indice, 1);
      if (item?.preview) {
        URL.revokeObjectURL(item.preview);
      }
    },

    async urlsDe(guardadas, nuevas) {
      const subidas = [];
      for (const item of nuevas) {
        subidas.push(await uploadImage(item.file));
      }
      return [...guardadas, ...subidas].filter(Boolean).slice(0, 3);
    },

    //----------SERVICIOS-----------------------------------------
    B_guardarServicios(imagenes = []) {
      this.modalOption = "N";
      this.Servicios.push({
        id_ips: "1",
        //cambia a variable de sesion en produccion
        nombre: this.s_nombre,
        tipo: this.s_tipo,
        desc: this.s_detalle,
        precios: this.ArrayPrecios,
        img: imagenes[0] || this.s_img,
        imagenes,
        publicado: true,
      });
      // Limpiar los campos después de agregar la persona
      this.createEntradaVitrinaS(this.Servicios[0]);
      console.log("guardando servicio", this.Servicios[0]);
      this.limpiarmodal();
    },

    M_editarservicios(data) {
      this.modalOption = "U";
      this.s_id = data.id;
      this.s_id_ips = data.id_ips;
      this.s_publicado = data.publicado;
      this.s_tipo = data.tipo;
      //
      this.s_nombre = data.nombre;
      this.s_detalle = data.desc;
      this.s_precios = data.precios;
      this.s_img = data.img;
      this.fotosServicio = this.fotosDe(data);
      this.revocarFotos(this.fotosNuevasS);
      this.fotosNuevasS = [];
    },

    async actualizarServicio() {
      try {
        const imagenes = await this.urlsDe(this.fotosServicio, this.fotosNuevasS);
        this.s_img = imagenes[0] || "";
        this.BM_updateServicios(imagenes);
      } catch (error) {
        console.error("Error uploading image:", error);
      }
    },

    BM_updateServicios(imagenes = this.fotosServicio) {
      this.Servicios.push({
        id: this.s_id,
        id_ips: this.s_id_ips,
        tipo: this.s_tipo,
        publicado: this.s_publicado,
        nombre: this.s_nombre,
        desc: this.s_detalle,
        precios: this.s_precios,
        img: imagenes[0] || "",
        imagenes,
      });
      this.saveVitrinaS();
      this.limpiarmodal();
    },

    async saveVitrinaS() {
      this.updateVitrinaS(this.Servicios[0]);
      /* console.log(this.Productos); */
    },

    //-----------PRODUCTOS-----------------------------------------

    B_guardarProductos(imagenes = []) {
      this.modalOption = "N";
      this.Productos.push({
        id_ips: "1",
        //cambia a variable de sesion en produccion
        tipo: "producto",
        nombre: this.p_nombre,
        desc: this.p_detalle,
        precio: this.p_precio,
        precio_compra: this.p_precio_compra,
        cant: 0,
        img: imagenes[0] || "",
        imagenes,
        publicado: true,
      });
      // Limpiar los campos después de agregar la persona
      this.createEntradaVitrina(this.Productos[0]);
      console.log("guardando el producto", this.Productos);
      this.limpiarmodal();
    },

    /* ---------------------------------------------------------------- */

    M_editarproductos(data) {
      this.modalOption = "U";
      this.p_id = data.id;
      this.p_id_ips = data.id_ips;
      this.p_tipo = data.tipo;
      this.p_publicado = data.publicado;

      this.p_nombre = data.nombre;
      this.p_detalle = data.desc;
      this.p_precio = data.precio;
      this.p_precio_compra = data.precio_compra ?? "";
      this.p_cant = data.cant;
      this.p_img = data.img;
      this.fotosProducto = this.fotosDe(data);
      this.revocarFotos(this.fotosNuevasP);
      this.fotosNuevasP = [];
    },
    /* ------------------------------------------------------------------ */

    BM_updateProductos(imagenes = this.fotosProducto) {
      this.Productos.push({
        id: this.p_id,
        id_ips: this.p_id_ips,
        tipo: this.p_tipo,
        publicado: this.p_publicado,

        nombre: this.p_nombre,
        desc: this.p_detalle,
        precio: this.p_precio,
        precio_compra: this.p_precio_compra,
        img: imagenes[0] || "",
        imagenes,
      });

      //llamado al action
      this.saveVitrinaP();
      this.limpiarmodal();
    },
    /* -------------------------------------------------------------------- */
    async saveVitrinaP() {
      this.updateVitrinaP(this.Productos[0]);
      /* console.log(this.Productos); */
    },

    //--------ITEMS-----------------------------------------

    eliminaritem(item) {
      this.DeleteItemVitrina(item);
      console.log(item);
    },

    /* -------------------------------- */

    cambiarEstadoItem(item) {
      if (item.tipo === "producto" && Number(item.cant) <= 0) {
        this.avisoProducto = "Sin existencia no se muestra en la vitrina. Las cantidades se agregan en Inventario.";
        return;
      }
      this.avisoProducto = "";
      this.CambiarEstadoVitrina(item);
    },
    /* item de precios en modal servicios */
    cargarcampositem() {
      this.NewModal = true;
    },
    /* ----ITEMS DE PRECIOS------------------------------------------  */
    agregaritemlistN(cant, precio) {
      this.NewModal = false;
      let item = {
        cant: cant,
        precio: precio,
      };
      this.ArrayPrecios = [...this.ArrayPrecios, item];
      this.clearFormItem();
    },
    agregaritemlistU(cant, precio) {
      this.NewModal = false;
      let item = {
        cant: cant,
        precio: precio,
      };
      this.s_precios = [...this.s_precios, item];
      this.clearFormItem();
    },
    clearFormItem() {
      this.cant = "";
      this.precio = "";
    },

    eliminaritemArrayN(index) {
      console.log(index);
      this.ArrayPrecios.splice(index, 1);
    },
    eliminaritemArrayU(index) {
      console.log(index);
      this.s_precios.splice(index, 1);
    },
    //----- IMAGEN-------------------------------------------
    /* mostrar la imagen al momento de cargar en el input */
    onSelectImage_s(event) {
      const file = event.target.files[0];
      if (!file) {
        return;
        this.file = null;
      } else {
        const fr = new FileReader();
        fr.onload = () => (this.local_Image = fr.result);
        fr.readAsDataURL(file);
        this.file = file;
        this.imagen = event.target.files[0];
        this.IMG = "servicios/" + this.imagen.name;
        console.log(this.IMG);
      }
    },

    onSelectImage_p(event) {
      const file = event.target.files[0];
      if (!file) {
        return;
        this.file = null;
      } else {
        const fr = new FileReader();
        fr.onload = () => (this.local_Image = fr.result);
        fr.readAsDataURL(file);
        this.file = file;
        this.imagen = event.target.files[0];
        this.IMG = "productos/" + this.imagen.name;
        console.log(this.IMG);
      }
    },

    async crearServicio() {
      try {
        const imagenes = await this.urlsDe(this.fotosServicio, this.fotosNuevasS);
        this.s_img = imagenes[0] || "";
        this.B_guardarServicios(imagenes);
      } catch (error) {
        console.error("Error uploading image:", error);
      }
    },

    async enviarProducto() {
      try {
        const imagenes = await this.urlsDe(this.fotosProducto, this.fotosNuevasP);
        this.p_img = imagenes[0] || "";
        if (this.modalOption === "U") {
          this.BM_updateProductos(imagenes);
          return;
        }
        this.B_guardarProductos(imagenes);
      } catch (error) {
        console.error("Error uploading image:", error);
      }
    },

    textoPrecio(valor) {
      if (valor === null || valor === undefined || valor === "") return "—";
      return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(valor));
    },

    verPrecios(articulo) {
      const lista = Array.isArray(articulo.precios) ? articulo.precios : [];
      const filas = lista.length
        ? lista.map((item) => ({ cant: item.cant, precio: item.precio }))
        : articulo.precio === undefined || articulo.precio === null || articulo.precio === ""
          ? []
          : [{ cant: articulo.cant, precio: articulo.precio }];
      this.preciosVisibles = { nombre: articulo.nombre || "Artículo", filas };
      this.$nextTick(() => this.$refs.preciosDialog?.showModal());
    },

    async uploadImage_p() {
      try {
        this.p_img = await uploadImage(this.imagen);

        console.log("Image uploaded successfully!");
        console.log(this.p_img);

        this.B_guardarProductos();
      } catch (error) {
        console.error("Error uploading image:", error);
      }
    },

    //===================================================================
  },
  computed: {
    ...mapState({
      vitrinaservicios: (state) =>
        state.vitrina.entry.filter(
          (v) => v.tipo === "fisioterapia" || v.tipo === "consulta"
        ),
    }),

    ...mapState({
      clasesFiltradas: (state) =>
        state.vitrina.entry.filter((v) => v.tipo === "clase"),
    }),

    ...mapState({
      productosFiltrados: (state) =>
        state.vitrina.entry.filter((v) => v.tipo === "producto"),
    }),
  },

  //=====================================================================
  created() {
    this.load_Vitrina();
  },
  mounted() {
    const dialog = this.$refs.preciosDialog;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) {
      return;
    }
    const fuera = (evento) => {
      const caja = dialog.getBoundingClientRect();
      return evento.clientX < caja.left || evento.clientX > caja.right || evento.clientY < caja.top || evento.clientY > caja.bottom;
    };
    let presionadoFuera = false;
    dialog.addEventListener("pointerdown", (evento) => {
      presionadoFuera = fuera(evento);
    });
    dialog.addEventListener("pointerup", (evento) => {
      if (presionadoFuera && fuera(evento)) {
        dialog.close();
      }
    });
  },
};
</script>

<template>
  <div class="container config vitrina-gestion">
    <div class="container">
      <br />

      <ul
        class="nav nav-tabs vitrina-pestanas"
        id="myTab"
        role="tablist"
        aria-label="Categorías de la vitrina"
      >
        <li class="nav-item" role="presentation">
          <button
            class="nav-link pestana-servicios active"
            id="home-tab"
            data-bs-toggle="tab"
            data-bs-target="#home-tab-pane"
            type="button"
            role="tab"
            aria-controls="home-tab-pane"
            aria-selected="true"
          >
            Servicios
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button
            class="nav-link pestana-clases"
            id="clases-tab"
            data-bs-toggle="tab"
            data-bs-target="#clases-tab-pane"
            type="button"
            role="tab"
            aria-controls="clases-tab-pane"
            aria-selected="false"
          >
            Clases
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button
            class="nav-link pestana-productos"
            id="profile-tab"
            data-bs-toggle="tab"
            data-bs-target="#profile-tab-pane"
            type="button"
            role="tab"
            aria-controls="profile-tab-pane"
            aria-selected="false"
          >
            Productos
          </button>
        </li>
      </ul>
      <!-- ====================================================================================== -->
      <div class="tab-content" id="myTabContent">
        <div
          class="tab-pane fade show active"
          id="home-tab-pane"
          role="tabpanel"
          aria-labelledby="home-tab"
          tabindex="0"
        >
          <div class="row mt-3 mb-3">
            <div class="col-6">
              <h6><strong>Consultas y fisioterapia</strong></h6>
            </div>
            <div class="col-6">
              <button
                type="button"
                class="btn btn-warning"
                data-bs-toggle="modal"
                data-bs-target="#exampleModal2"
                @click="B_nuevo()"
              >
                + Servicio
              </button>
            </div>
          </div>
          <div class="col-12">
            <div class="vitrina-tabla" tabindex="0" role="region" aria-label="Servicios de la vitrina">
              <table class="vitrina-table table-sm">
                <thead>
                  <tr>
                    <th>Imagen</th>
                    <th>Detalle</th>
                    <th>Descripcion</th>
                    <th>Opc</th>
                    <th>Precio</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="articulo in vitrinaservicios" :key="articulo.id">
                    <td>
                        <img
                          :src="articulo.img"
                          :alt="articulo.nombre"
                          class="vitrina-foto"
                          width="64"
                          height="48"
                        />
                    </td>

                    <td>
                      <small>Tipo: {{ articulo.tipo }}</small
                      ><br />
                      <small>Nombre: {{ articulo.nombre }}</small>
                    </td>
                    <td>{{ articulo.desc }}</td>
                    <td>
                      <div class="vitrina-acciones">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-bs-toggle="modal"
                          data-bs-target="#exampleModal2"
                          @click="M_editarservicios(articulo)"
                        >
                          <i class="bi bi-pen"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger btn-sm"
                          @click="eliminaritem(articulo.id)"
                        >
                          <i class="bi bi-trash"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-warning btn-sm"
                          @click="cambiarEstadoItem(articulo)"
                          v-if="articulo.publicado == false"
                        >
                          <i class="bi bi-eye-slash-fill"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-success btn-sm"
                          @click="cambiarEstadoItem(articulo)"
                          v-if="articulo.publicado == true"
                        >
                          <i class="bi bi-eye"></i>
                        </button>
                      </div>
                    </td>
                    <td>
                      <button type="button" class="vitrina-pesos" :aria-label="`Ver precios de ${articulo.nombre}`" @click="verPrecios(articulo)">
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                          <path d="M12 2v20M17 6.5c0-1.9-2.2-3.5-5-3.5s-5 1.6-5 3.5 2.2 3 5 3.5 5 1.6 5 3.5-2.2 3.5-5 3.5-5-1.6-5-3.5" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <!-- inicio modal 1  servicios-->
          <div
            class="modal fade vitrina-modal"
            id="exampleModal2"
            tabindex="-1"
            aria-labelledby="exampleModalLabel2"
            aria-hidden="true"
          >
            <div class="modal-dialog">
              <div class="modal-content vitrina-modal">
                <div class="modal-header vitrina-modal-header">
                  <h1
                    class="modal-title fs-5 vitrina-modal-title"
                    id="exampleModalLabel2"
                    v-if="this.modalOption === 'N'"
                  >
                    {{ s_tipo === "clase" ? "Agregar nueva clase" : "Agregar nuevo servicio" }}
                  </h1>
                  <h1
                    class="modal-title fs-5"
                    id="exampleModalLabel2"
                    v-if="this.modalOption === 'U'"
                  >
                    {{ s_tipo === "clase" ? "Editar clase" : "Editar servicio" }}
                  </h1>
                  <button
                    type="button"
                    class="btn-close"
                    data-bs-dismiss="modal"
                    aria-label="Close"
                  ></button>
                </div>
                <div class="modal-body vitrina-modal-body">
                  <div class="container">
                    <h6><strong>Datos del servicio</strong></h6>

                    <div class="row">
                      <div class="col-8 col-md-9">
                        <div>
                          <div class="col mb-1">
                            <input
                              type="text"
                              class="form-control"
                              placeholder="Nombre"
                              id="servicio_nombre"
                              name="servicio_nombre"
                              v-model="s_nombre"
                            />
                          </div>
                        </div>
                        <div class="col mb-1" v-if="s_tipo === 'clase'">
                          <p class="form-control form-control-sm mb-0">Categoría: Clase</p>
                        </div>
                        <div class="col mb-1" v-else>
                          <select
                            class="form-select form-select-sm"
                            id="servicio_tipo"
                            name="servicio_tipo"
                            aria-label="Categoría del servicio"
                            v-model="s_tipo"
                          >
                            <option selected value="">Categoría</option>
                            <option value="fisioterapia">Fisioterapia</option>
                            <option value="consulta">Consulta</option>
                          </select>
                        </div>
                        <div class="col mb-1">
                          <textarea
                            class="form-control"
                            id="servicio_detalle"
                            name="servicio_detalle"
                            rows="2"
                            placeholder="Detalle"
                            v-model="s_detalle"
                          ></textarea>
                        </div>
                      </div>
                    </div>
                    <div class="col-12">
                      <label for="servicio_imagen">Imágenes (hasta 3)</label>
                      <input
                        id="servicio_imagen"
                        class="form-control form-control-sm"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        :disabled="fotosServicio.length + fotosNuevasS.length >= 3"
                        @change="agregarFotos($event, fotosServicio, fotosNuevasS)"
                      />
                      <div class="vitrina-fotos-elige">
                        <figure v-for="(url, indice) in fotosServicio" :key="url">
                          <img :src="url" alt="" width="64" height="48" />
                          <button type="button" @click="quitarFotoGuardada(fotosServicio, indice)">Quitar</button>
                        </figure>
                        <figure v-for="(item, indice) in fotosNuevasS" :key="item.preview">
                          <img :src="item.preview" alt="" width="64" height="48" />
                          <button type="button" @click="quitarFotoNueva(fotosNuevasS, indice)">Quitar</button>
                        </figure>
                      </div>
                    </div>
                  </div>
                  <div class="container">
                    <div class="row">
                      <div class="col-6">
                        <strong>Listado de precios</strong>
                      </div>
                      <div class="col-6">
                        <button
                          type="button"
                          class="btn btn-warning btn-sm"
                          @click="cargarcampositem()"
                          v-if="!NewModal"
                        >
                          + Nuevo
                        </button>
                      </div>
                    </div>
                    <div class="container" v-if="NewModal">
                      <div class="row mt-3">
                        <div class="col-5">
                          <input
                            type="number"
                            class="form-control"
                            placeholder="Cant"
                            id="item_cantidad"
                            name="item_cantidad"
                            v-model="cant"
                          />
                        </div>
                        <div class="col-5">
                          <input
                            type="number"
                            class="form-control"
                            placeholder="Precio"
                            id="item_precio"
                            name="item_precio"
                            v-model="precio"
                          />
                        </div>
                        <div class="col-2">
                          <button
                            v-if="this.modalOption === 'N'"
                            type="button"
                            class="btn btn-warning btn-sm"
                            @click="agregaritemlistN(cant, precio)"
                          >
                            +
                          </button>
                          <button
                            v-if="this.modalOption === 'U'"
                            type="button"
                            class="btn btn-warning btn-sm"
                            @click="agregaritemlistU(cant, precio)"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                    <hr />
                    <table class="table" v-if="this.modalOption === 'N'">
                      <thead>
                        <tr>
                          <th scope="col">Cant</th>
                          <th scope="col">Precio</th>
                          <th scope="col">Opc</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(itemN, index) in ArrayPrecios" :key="index">
                          <td>{{ itemN.cant }}</td>
                          <td>{{ itemN.precio }}</td>
                          <td>
                            <button
                              class="btn btn-sm btn-danger"
                              @click="eliminaritemArrayN(index)"
                            >
                              <i class="bi bi-trash-fill"></i>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <table class="table" v-if="this.modalOption === 'U'">
                      <thead>
                        <tr>
                          <th scope="col">Cant</th>
                          <th scope="col">Precio</th>
                          <th scope="col">Opc</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(itemU, index) in s_precios" :key="index">
                          <td>{{ itemU.cant }}</td>
                          <td>{{ itemU.precio }}</td>
                          <td>
                            <button
                              class="btn btn-sm btn-danger"
                              @click="eliminaritemArrayU(index)"
                            >
                              <i class="bi bi-trash-fill"></i>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div class="modal-footer vitrina-modal-footer">
                  <button
                    type="button"
                    class="btn btn-secondary"
                    data-bs-dismiss="modal"
                    @click="limpiarmodal()"
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    v-if="modalOption == 'U'"
                    class="btn btn-primary"
                    v-on:click="actualizarServicio()"
                    data-bs-dismiss="modal"
                  >
                    <!-- SERVICIOS -->
                    Actualizar
                  </button>

                  <button
                    type="submit"
                    v-if="modalOption == 'N'"
                    class="btn btn-primary"
                    v-on:click="crearServicio()"
                    data-bs-dismiss="modal"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- fin modal servicios-->
        <div
          class="tab-pane fade"
          id="clases-tab-pane"
          role="tabpanel"
          aria-labelledby="clases-tab"
          tabindex="0"
        >
          <div class="row mt-3 mb-3">
            <div class="col-6">
              <h6><strong>Clases y rutinas</strong></h6>
            </div>
            <div class="col-6">
              <button
                type="button"
                class="btn btn-warning"
                data-bs-toggle="modal"
                data-bs-target="#exampleModal2"
                @click="B_nuevaClase()"
              >
                + Clase
              </button>
            </div>
          </div>
          <div class="col-12">
            <div class="vitrina-tabla" tabindex="0" role="region" aria-label="Clases de la vitrina">
              <table class="vitrina-table table-sm">
                <thead>
                  <tr>
                    <th>Imagen</th>
                    <th>Detalle</th>
                    <th>Descripcion</th>
                    <th>Opc</th>
                    <th>Precio</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="articulo in clasesFiltradas" :key="articulo.id">
                    <td>
                      <img :src="articulo.img" :alt="articulo.nombre" class="vitrina-foto" width="64" height="48" />
                    </td>
                    <td>
                      <small>Tipo: {{ articulo.tipo }}</small><br />
                      <small>Nombre: {{ articulo.nombre }}</small>
                    </td>
                    <td>{{ articulo.desc }}</td>
                    <td>
                      <div class="vitrina-acciones">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-bs-toggle="modal"
                          data-bs-target="#exampleModal2"
                          @click="M_editarservicios(articulo)"
                        >
                          <i class="bi bi-pen"></i>
                        </button>
                        <button type="button" class="btn btn-danger btn-sm" @click="eliminaritem(articulo.id)">
                          <i class="bi bi-trash"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-warning btn-sm"
                          @click="cambiarEstadoItem(articulo)"
                          v-if="articulo.publicado == false"
                        >
                          <i class="bi bi-eye-slash-fill"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-success btn-sm"
                          @click="cambiarEstadoItem(articulo)"
                          v-if="articulo.publicado == true"
                        >
                          <i class="bi bi-eye"></i>
                        </button>
                      </div>
                    </td>
                    <td>
                      <button type="button" class="vitrina-pesos" :aria-label="`Ver precios de ${articulo.nombre}`" @click="verPrecios(articulo)">
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                          <path d="M12 2v20M17 6.5c0-1.9-2.2-3.5-5-3.5s-5 1.6-5 3.5 2.2 3 5 3.5 5 1.6 5 3.5-2.2 3.5-5 3.5-5-1.6-5-3.5" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <!-- ============================================================================================================================ -->
        <div
          class="tab-pane fade"
          id="profile-tab-pane"
          role="tabpanel"
          aria-labelledby="profile-tab"
          tabindex="0"
        >
          <!-- Button modal 2  articulos -->
          <div class="row mt-3 mb-3">
            <div class="col-6">
              <h6><strong>Articulos de la tienda</strong></h6>
              <p v-if="avisoProducto" class="inventario-aviso" role="status">{{ avisoProducto }}</p>
            </div>
            <div class="col-6">
              <button
                type="button"
                class="btn btn-warning"
                data-bs-toggle="modal"
                data-bs-target="#exampleModal"
                @click="B_nuevo()"
              >
                + Producto
              </button>
            </div>
          </div>
          <div class="col-12">
            <div class="vitrina-tabla" tabindex="0" role="region" aria-label="Productos de la vitrina">
              <table class="vitrina-table table-sm">
                <thead>
                  <tr>
                    <th>Imagen</th>
                    <th>Detalle</th>
                    <th>Precios</th>
                    <th>Opciones</th>
                  </tr>
                </thead>

                <tbody>
                  <tr v-for="item in productosFiltrados" :key="item.id">
                    <td>
                      <img
                        :src="item.img"
                        :alt="item.nombre"
                        class="vitrina-foto"
                        width="64"
                        height="48"
                      />
                    </td>

                    <td>
                      Cantidad: {{ item.cant }} <br />
                      nombre: {{ item.nombre }}
                      <!--         <br>publicado: {{item.publicado}}
                                         Id: {{item.id}} -->
                      <br />
                    </td>
                    <td>
                      Venta {{ textoPrecio(item.precio) }}<br />
                      Compra {{ textoPrecio(item.precio_compra) }}
                    </td>
                    <td>
                      <div class="vitrina-acciones">
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-bs-toggle="modal"
                        data-bs-target="#exampleModal"
                        @click="M_editarproductos(item)"
                      >
                        <i class="bi bi-pen"></i>
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger btn-sm"
                        @click="eliminaritem(item.id)"
                      >
                        <i class="bi bi-trash"></i>
                      </button>
                      <button
                        type="button"
                        class="btn btn-warning btn-sm"
                        @click="cambiarEstadoItem(item)"
                        v-if="Number(item.cant) <= 0 || item.publicado == false"
                        :aria-label="Number(item.cant) <= 0 ? `${item.nombre} sin existencia, no está en la vitrina` : `Publicar ${item.nombre}`"
                      >
                        <i class="bi bi-eye-slash-fill"></i>
                      </button>
                      <button
                        type="button"
                        class="btn btn-success btn-sm"
                        @click="cambiarEstadoItem(item)"
                        v-else
                        :aria-label="`${item.nombre} publicado en la vitrina`"
                      >
                        <i class="bi bi-eye"></i>
                      </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <!--INICIO  Modal 2  productos-->
          <div
            class="modal fade vitrina-modal"
            id="exampleModal"
            tabindex="-1"
            aria-labelledby="exampleModalLabel"
            aria-hidden="true"
          >
            <div class="modal-dialog">
              <div class="modal-content vitrina-modal">
                <div class="modal-header vitrina-modal-header">
                  <h1 class="modal-title fs-5 vitrina-modal-title" id="exampleModalLabel">
                    Agregar nuevo articulo a la tienda
                  </h1>
                  <button
                    type="button"
                    class="btn-close"
                    data-bs-dismiss="modal"
                    aria-label="Close"
                  ></button>
                </div>
                <div class="modal-body vitrina-modal-body">
                  <form id="producto-vitrina" class="vitrina-form" aria-labelledby="exampleModalLabel" @submit.prevent="enviarProducto">
                    <div class="vitrina-campos">
                      <div class="vitrina-campo vitrina-campo-ancho">
                        <label for="producto_nombre">Nombre</label>
                        <input id="producto_nombre" name="producto_nombre" class="form-control form-control-sm" type="text" v-model="p_nombre" />
                      </div>
                      <div class="vitrina-campo vitrina-campo-ancho">
                        <label for="producto_detalle">Detalle</label>
                        <textarea id="producto_detalle" name="producto_detalle" class="form-control form-control-sm" rows="2" v-model="p_detalle"></textarea>
                      </div>
                      <div class="vitrina-campo">
                        <label for="producto_precio">Precio de venta</label>
                        <input id="producto_precio" name="producto_precio" class="form-control form-control-sm" type="number" min="0" step="any" inputmode="decimal" v-model="p_precio" />
                      </div>
                      <div class="vitrina-campo">
                        <label for="producto_precio_compra">Precio de compra</label>
                        <input id="producto_precio_compra" name="producto_precio_compra" class="form-control form-control-sm" type="number" min="0" step="any" inputmode="decimal" v-model="p_precio_compra" />
                      </div>
                      <p class="vitrina-campo vitrina-campo-ancho">La existencia empieza en 0. Las cantidades se agregan en Inventario.</p>
                      <div class="vitrina-campo vitrina-campo-ancho">
                        <label for="producto_imagen">Imágenes (hasta 3)</label>
                        <input id="producto_imagen" name="producto_imagen" class="form-control form-control-sm" type="file" accept="image/png,image/jpeg,image/webp" multiple :disabled="fotosProducto.length + fotosNuevasP.length >= 3" @change="agregarFotos($event, fotosProducto, fotosNuevasP)" />
                        <div class="vitrina-fotos-elige">
                          <figure v-for="(url, indice) in fotosProducto" :key="url">
                            <img :src="url" alt="" width="64" height="48" />
                            <button type="button" @click="quitarFotoGuardada(fotosProducto, indice)">Quitar</button>
                          </figure>
                          <figure v-for="(item, indice) in fotosNuevasP" :key="item.preview">
                            <img :src="item.preview" alt="" width="64" height="48" />
                            <button type="button" @click="quitarFotoNueva(fotosNuevasP, indice)">Quitar</button>
                          </figure>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
                <div class="modal-footer vitrina-modal-footer">
                  <button
                    type="button"
                    class="btn btn-secondary"
                    data-bs-dismiss="modal"
                    @click="limpiarmodal()"
                  >
                    Close
                  </button>
                  <!--  -->
                  <button
                    type="submit"
                    form="producto-vitrina"
                    v-if="modalOption == 'U'"
                    class="btn btn-primary btn-sm"
                    data-bs-dismiss="modal"
                  >
                    Actualizar
                  </button>
                  <button
                    type="submit"
                    form="producto-vitrina"
                    v-if="modalOption == 'N'"
                    class="btn btn-primary btn-sm"
                    data-bs-dismiss="modal"
                  >
                    Guardar
                  </button>
                  <!--  -->
                </div>
              </div>
            </div>
          </div>
          <!-- fin modal1 productos-->
        </div>
      </div>

      <dialog ref="preciosDialog" class="precios-dialog" aria-labelledby="precios-titulo" closedby="any">
        <h1 id="precios-titulo">Precios de {{ preciosVisibles.nombre }}</h1>
        <table v-if="preciosVisibles.filas.length">
          <thead>
            <tr>
              <th>Cantidad</th>
              <th>Precio</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, indice) in preciosVisibles.filas" :key="indice">
              <td>{{ fila.cant }}</td>
              <td>{{ fila.precio }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else>Sin precios registrados.</p>
        <form method="dialog">
          <button type="submit" autofocus>Cerrar</button>
        </form>
      </dialog>

      <router-link to="/">Home</router-link>
    </div>
  </div>
</template>

<style>
.vitrina-pestanas {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.4rem;
  overflow-x: auto;
  border-bottom: 0;
  scroll-snap-type: inline proximity;
}

.vitrina-pestanas .nav-link {
  --pestana: var(--color-primario);
  position: relative;
  flex: none;
  scroll-snap-align: start;
  margin: 0;
  border: 0;
  border-radius: 0.6rem 0.6rem 0 0;
  background: var(--pestana);
  color: #fff;
  color: contrast-color(var(--pestana));
}

.vitrina-pestanas .pestana-servicios {
  --pestana: var(--color-primario);
}

.vitrina-pestanas .pestana-clases {
  --pestana: #1d6f8a;
}

.vitrina-pestanas .pestana-productos {
  --pestana: #8a5a2b;
}

.vitrina-pestanas.nav-tabs .nav-link,
.vitrina-pestanas.nav-tabs .nav-link.active,
.vitrina-pestanas.nav-tabs .nav-link[aria-selected="true"] {
  background-color: var(--pestana);
  border: 0;
  color: #fff;
  color: contrast-color(var(--pestana));
}

.vitrina-pestanas .nav-link[aria-selected="true"]::after {
  content: "";
  position: absolute;
  inset: auto 0.6rem 0.15rem;
  border-block-end: 3px solid currentColor;
}

.vitrina-gestion .vitrina-tabla {
  overflow: auto;
  max-inline-size: 100%;
  container-type: inline-size;
}

.vitrina-gestion .vitrina-table {
  overflow: visible;
  border-collapse: separate;
  border-spacing: 0;
  margin: 0;
}

.vitrina-gestion .vitrina-table thead {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
}

.vitrina-gestion .vitrina-table > thead > tr > th,
.vitrina-gestion .vitrina-table > tbody > tr > td {
  padding: 0.15rem 0.35rem;
  font-size: 0.78rem;
  line-height: 1.2;
  vertical-align: middle;
}

.vitrina-foto {
  display: block;
  inline-size: 4rem;
  block-size: 3rem;
  object-fit: contain;
  object-position: center;
  background: #fff;
}

.vitrina-fotos-elige {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.4rem;
}

.vitrina-fotos-elige figure {
  display: grid;
  gap: 0.2rem;
  margin: 0;
}

.vitrina-fotos-elige img {
  inline-size: 4rem;
  block-size: 3rem;
  object-fit: contain;
  background: #fff;
  border-radius: 0.3rem;
}

.vitrina-fotos-elige button {
  border: 0;
  border-radius: 0.3rem;
  background: var(--color-primario);
  color: contrast-color(var(--color-primario));
  font-size: 0.75rem;
}

.vitrina-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem;
}

.vitrina-acciones .btn {
  padding: 0.05rem 0.35rem;
  line-height: 1.2;
}

.vitrina-pesos {
  display: inline-grid;
  place-items: center;
  inline-size: 1.7rem;
  block-size: 1.7rem;
  padding: 0;
  border: 0;
  border-radius: 0.35rem;
  background: #16382d;
  color: #fff;
}

.vitrina-pesos:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 2px;
}

.precios-dialog {
  border: 0;
  border-radius: 0.6rem;
  padding: 0.8rem 0.9rem;
  max-inline-size: min(22rem, 92vw);
}

.precios-dialog h1 {
  margin: 0 0 0.5rem;
}

.precios-dialog table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 0.6rem;
}

.precios-dialog th,
.precios-dialog td {
  padding: 0.2rem 0.35rem;
  text-align: start;
}

.precios-dialog form {
  display: flex;
  justify-content: flex-end;
}

dialog:modal {
  overscroll-behavior: contain;
}

dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgb(0 0 0 / 0.45);
}

.vitrina-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.35rem;
  align-items: start;
}

.vitrina-campos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem 0.45rem;
}

.vitrina-campo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.12rem;
  min-inline-size: 0;
}

.vitrina-campo-ancho {
  grid-column: 1 / -1;
}

.vitrina-campo label {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.1;
}

.vitrina-form .form-control {
  font-size: max(1rem, 1em);
  min-block-size: 2rem;
  padding: 0.15rem 0.4rem;
}

.vitrina-pestanas .nav-link:focus-visible {
  outline: 2px solid CanvasText;
  outline-offset: 3px;
}
</style>

<!-- -->
