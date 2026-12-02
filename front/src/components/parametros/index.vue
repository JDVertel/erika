<script>
import axios from "axios";
import { apiBaseUrl, authHeaders, uploadImage } from "@/api/session";
import localApi from "@/api/localApi";
import { textoDisclaimer } from "@/components/hc/disclaimer";
import HcConfig from "./HcConfig.vue";
import { apariencia, FUENTES, PALETAS, applyTheme, loadTheme, saveTheme, listaFondos, esVideoPortada } from "@/theme";
import {
    mapActions,
    mapState
} from "vuex";
export default {
    components: { HcConfig },
    data: () => ({
        seccionConfig: "empresa",
        seccionesConfig: [
            { id: "empresa", titulo: "Empresa", desc: "Identificación y logo", icono: "bi-building" },
            { id: "pagina", titulo: "Contenido del sitio", desc: "Textos de la página pública", icono: "bi-file-earmark-text" },
            { id: "apariencia", titulo: "Apariencia", desc: "Colores, tamaños y portada", icono: "bi-palette" },
            { id: "pestana", titulo: "Pestaña", desc: "Nombre e icono del navegador", icono: "bi-window" },
            { id: "catalogos", titulo: "Catálogos clínicos", desc: "CIE-10, CUPS y CUMS", icono: "bi-journal-medical" },
            { id: "hc", titulo: "Historia clínica", desc: "Tipos y secciones", icono: "bi-clipboard2-pulse" },
            { id: "disclaimer", titulo: "Aviso legal", desc: "Texto al entregar la HC", icono: "bi-shield-check" },
        ],
        logo: "",
        fuentes: FUENTES,
        paletas: PALETAS,
        paletaElegida: "",
        aparienciaForm: { ...apariencia },
        archivoMenu: null,
        archivoLogin: null,
        previewMenu: "",
        previewLogin: "",
        portadasGuardadas: [],
        portadasNuevas: [],
        guardandoApariencia: false,
        mensajeApariencia: "",
        archivoIcono: null,
        previewIcono: "",
        guardandoPestana: false,
        mensajePestana: "",
        disclaimerForm: textoDisclaimer(null),
        disclaimerListo: false,
        guardandoDisclaimer: false,
        mensajeDisclaimer: "",
        catalogoTipo: "cie10",
        catalogoCodigo: "",
        catalogoDescripcion: "",
        catalogoModo: "sumar",
        catalogoArchivo: null,
        catalogoTotales: { cie10: 0, cups: 0, cums: 0 },
        catalogoLista: [],
        catalogoBusqueda: "",
        catalogoPagina: 1,
        catalogoLimite: 8,
        catalogoTotalLista: 0,
        catalogoEditando: "",
        catalogoEditCodigo: "",
        catalogoEditDescripcion: "",
        catalogoQuitar: "",
        catalogoFallo: false,
        guardandoCatalogo: false,
        mensajeCatalogo: "",

        /* ---------- */
        dataempresa: [],
        Data_Empresa: [],
        //images
        local_Image: null,
        file: null,
        /* imagenes */
        imagenes: [],
        imagen: null,
        IMG: null,

        /*  */
        id: "",
        nombreips: "",
        nit: "",
        desc: "",
        cel: "",
        wsp: "",
        direccion: "",
        id_E: "",
        id_P: "",
        url_logo: "",
        tamanoLogo: 112,
        paddingLogo: 0,
        guardandoEmpresa: false,

        datosEmpresa: [],
        Data_Pagina: [],
        ParamschangeState: [],
        dataPagina: [],
        quienessomos: "",
        mision: "",
        vision: "",
        nuestrosservicios: "",
        nuestrosservicios_lm: "",
        clasesrutinas: "",
        clasesrutinas_lm: "",
        tiendaonline: "",
        tiendaonline_lm: "",
        slogan: "Tu recuperación es nuestro objetivo !",

        /* ---------valores quemados para consultas iniciales estos alimentan el store GET------- */
        paramsEmpresa: [{
            bd: "datos_empresa",
            parametro: "id_ips",
            valor: "1",
            mutation: "setStateEmpresa",
        }],

        paramsPagina: [{
            bd: "datos_pagina",
            parametro: "id_ips",
            valor: "1",
            mutation: "setStatePagina",
        }],
    }),

    /* --------------------------------------------------------------------------------------------------- */

    methods: {
        elegirSeccionConfig(id, evento) {
            this.seccionConfig = id;
            // En celular la barra es horizontal: mantiene visible la sección elegida.
            evento?.currentTarget?.scrollIntoView({ block: "nearest", inline: "nearest" });
        },
        /*   mapactions   */
        ...mapActions("Auth", [
            "Action_createDataEmpresa",
            "Action_update_Empresa",
            "Action_createDataPagina",
            "Action_update_Pagina",
            "Action_updateDataPagina",
            /*  */
            "getDataIPSbyParam",
            "ChangeState",
        ]),

        /* -------------------inicio guardar datos empresa ----------------------- */
        //1- cargar imagen y generar miniatura
        /* mostrar la imagen al momento de cargar en el input */
        onSelectImage_s(event) {
            const file = event.target.files[0];
            if (!file) {
                this.file = null;
                this.imagen = null;
                this.local_Image = "";
                return;
            }
            const fr = new FileReader();
            fr.onload = () => (this.local_Image = fr.result);
            fr.readAsDataURL(file);
            this.file = file;
            this.imagen = file;
        },
        tamanoLogoCss(value) {
            const parsed = Number.parseInt(value, 10);
            const pixels = Number.isFinite(parsed) ? Math.max(48, parsed) : 112;
            return `${pixels}px`;
        },
        rellenoLogoCss(value) {
            const parsed = Number.parseInt(value, 10);
            const pixels = Number.isFinite(parsed) ? Math.min(80, Math.max(0, parsed)) : 0;
            return `${pixels}px`;
        },
        async guardarEmpresa() {
            this.guardandoEmpresa = true;
            try {
                if (this.imagen) {
                    this.logo = await uploadImage(this.imagen);
                }
                if (this.stateEmpresa === "crear") {
                    await this.B_guardarEmpresa(this.logo);
                } else {
                    await this.updateEmpresa();
                }
                this.imagen = null;
                this.file = null;
                this.local_Image = "";
            } catch (error) {
                this.$toast.error("No se pudo guardar el logo de la empresa.");
            } finally {
                this.guardandoEmpresa = false;
            }
        },
        //2- se sube primero la imagen para generar ruta que se adiciona al conjunto de datos de emprea a guardar
        async uploadImage_p() {
            try {
                this.p_img = await uploadImage(this.imagen);
                console.log("Image uploaded successfully!");
                console.log(this.p_img);
                this.B_guardarEmpresa(this.p_img);
            } catch (error) {
                console.error("Error uploading image:", error);
            }
        },
        //3- se guarda la informacion en bd
        async B_guardarEmpresa(dataimg) {
            this.datosEmpresa.push({
                id_ips: "1",
                nombre: this.nombreips,
                nit: this.nit,
                desc: this.desc,
                direccion: this.direccion,
                celular: this.cel,
                wsp: this.wsp,
                logo: dataimg,
                tamanoLogo: this.tamanoLogo,
                paddingLogo: this.paddingLogo,
                bd: "datos_empresa",
            });

            try {
                await this.Action_createDataEmpresa(this.datosEmpresa[0]);
                console.log("Registro guardado con éxito", this.datosEmpresa);
                // Limpiar los campos después de agregar la empresa
                this.nombreips = '';
                this.nit = '';
                this.desc = '';
                this.direccion = '';
                this.cel = '';
                this.wsp = '';
            } catch (error) {
                console.error('Error al guardar datos:', error);
                // Opcionalmente, muestra un mensaje al usuario
                this.$toast.error('Error al guardar datos. Por favor, inténtalo de nuevo.');
            }

            try {
                await this.getDataIPSbyParam(this.paramsEmpresa);
                console.log("Datos obtenidos con éxito");
            } catch (error) {
                console.error('Error al obtener datos:', error);
                // Opcionalmente, muestra un mensaje al usuario
                this.$toast.error('Error al obtener datos. Por favor, inténtalo de nuevo.');
            }
        },

        CargarParaActualizarEmpresa() {
            this.ParamschangeState = [],
                this.ParamschangeState.push({
                    state: "stateEmpresa",
                    value: "editar",
                    mutation: "muta_setNewState",
                })

            console.log("cambiando estado en el store", this.ParamschangeState[0].value);
            this.ChangeState(this.ParamschangeState[0]);
            this.obtenerDatosEmpresa();

        },

        /* -------------------fin guardar datos empresa ----------------------- */

        /* -----------------------inicio Update empresa------------------------- */
        async updateEmpresa() {
            // Reemplaza el array en lugar de hacer push (evita acumulación)
            this.Data_Empresa = [{
                id_ips: "1",
                nombre: this.nombreips,
                nit: this.nit,
                desc: this.desc,
                direccion: this.direccion,
                celular: this.cel,
                wsp: this.wsp,
                logo: this.logo,
                tamanoLogo: this.tamanoLogo,
                paddingLogo: this.paddingLogo,
                id: this.id_E,
                bd: "datos_empresa",
                rta: "muta_UpdateDataEmpresa",
            }];

            try {
                await this.UpdateData_Empresa(); // Usar await para esperar la promesa
                /* this.limpiarmodalEMpresa(); */ // Descomenta si es necesario
            } catch (error) {
                console.error('Error en updateEmpresa:', error);
                this.$toast.error('Error al actualizar la empresa');
            }
        },

        async UpdateData_Empresa() {
            try {
                // Asegurar que Action_update_Empresa es asíncrono/retorna promesa
                await this.Action_update_Empresa(this.Data_Empresa[0]);
                console.log("Actualizando empresa", this.Data_Empresa[0]);

                // Esperar la obtención de datos actualizados
                const datosActualizados = await this.getDataIPSbyParam(this.paramsEmpresa);
                console.log("Datos obtenidos con éxito", datosActualizados);

                return datosActualizados; // Opcional: retornar los datos obtenidos

            } catch (error) {
                console.error('Error en UpdateData_Empresa:', error);
                this.$toast.error('Error al procesar la solicitud');
                throw error; // Relanzar el error para manejo superior
            }
        },

        /* --------------------fin update datos empresas--------------------- */

        /* -----------inicio guardad datos pagina----------------- */

        async Create_datosPagina() {
            this.dataPagina.push({
                quienessomos: this.quienessomos,
                mision: this.mision,
                vision: this.vision,
                nuestrosservicios: this.nuestrosservicios,
                nuestrosservicios_lm: this.nuestrosservicios_lm,
                clasesrutinas: this.clasesrutinas,
                clasesrutinas_lm: this.clasesrutinas_lm,
                tiendaonline: this.tiendaonline,
                tiendaonline_lm: this.tiendaonline_lm,
                slogan: this.slogan,
                id_ips: "1",
                bd: "datos_pagina",
            });

            try {
                await this.Action_createDataPagina(this.dataPagina[0]);
                console.log("Registro guardado con éxito", this.dataPagina);
                // Limpiar los campos después de agregar la empresa
                this.quienessomos = '';
                this.mision = '';
                this.vision = '';
                this.nuestrosservicios = '';
                this.nuestrosservicios_lm = '';
                this.clasesrutinas = '';
                this.clasesrutinas_lm = '';
                this.tiendaonline = '';
                this.tiendaonline_lm = '';
                this.slogan = "Tu recuperación es nuestro objetivo !";
            } catch (error) {
                console.error('Error al guardar datos:', error);
                // Opcionalmente, muestra un mensaje al usuario
                this.$toast.error('Error al guardar datos. Por favor, inténtalo de nuevo.');
            }

            try {
                await this.getDataIPSbyParam(this.paramsPagina);
                console.log("Datos obtenidos con éxito");
            } catch (error) {
                console.error('Error al obtener datos:', error);
                // Opcionalmente, muestra un mensaje al usuario
                this.$toast.error('Error al obtener datos. Por favor, inténtalo de nuevo.');
            }
        },

        /* -----------fin guardar datos pagina----------------- */

        CargarParaActualizarPagina() {
            this.ParamschangeState = [],
                this.ParamschangeState.push({
                    state: "statePagina",
                    value: "editar",
                    mutation: "muta_setNewState",
                })

            console.log("cambiando estado en el store");
            this.ChangeState(this.ParamschangeState[0]);
            this.obtenerDatosPagina();

        },
        /* -----------------------inicio Update pagina------------------------- */
        async Update_datosPagina() {
            // Reemplaza push por asignación para evitar acumulación
            this.Data_Pagina = [{
                id_ips: "1",
                quienessomos: this.quienessomos,
                mision: this.mision,
                vision: this.vision,
                nuestrosservicios: this.nuestrosservicios,
                nuestrosservicios_lm: this.nuestrosservicios_lm,
                clasesrutinas: this.clasesrutinas,
                clasesrutinas_lm: this.clasesrutinas_lm,
                tiendaonline: this.tiendaonline,
                tiendaonline_lm: this.tiendaonline_lm,
                slogan: this.slogan,
                id: this.id_P,
                bd: "datos_pagina",
                rta: "muta_UpdateDataPagina",
            }];

            try {
                await this.UpdateData_Pagina(); // Usar await para esperar
                /* this.limpiarmodalEmpresa(); */ // Descomentar si es necesario
            } catch (error) {
                console.error('Error en Update_datosPagina:', error);
                this.$toast.error('Error al actualizar los datos');
            }
        },

        async UpdateData_Pagina() {
            try {
                await this.Action_update_Pagina(this.Data_Pagina[0]);
                console.log("Actualizando datos página", this.Data_Pagina[0]);

                const datosActualizados = await this.getDataIPSbyParam(this.paramsPagina);
                console.log("Datos obtenidos con éxito", datosActualizados);

                return datosActualizados;
            } catch (error) {
                console.error('Error en UpdateData_Pagina:', error);
                this.$toast.error('Error al procesar la solicitud');
                throw error; // Propagar el error para manejo superior
            }
        },

        /* --------------------fin update datos pagina--------------------- */

        obtenerDatosPagina() {
            this.quienessomos = this.DataPagina[0].quienessomos;
            this.mision = this.DataPagina[0].mision;
            this.vision = this.DataPagina[0].vision;
            this.nuestrosservicios = this.DataPagina[0].nuestrosservicios;
            this.nuestrosservicios_lm = this.DataPagina[0].nuestrosservicios_lm;
            this.clasesrutinas = this.DataPagina[0].clasesrutinas;
            this.clasesrutinas_lm = this.DataPagina[0].clasesrutinas_lm;
            this.tiendaonline = this.DataPagina[0].tiendaonline;
            this.tiendaonline_lm = this.DataPagina[0].tiendaonline_lm;
            this.slogan = this.DataPagina[0].slogan || "Tu recuperación es nuestro objetivo !";
            this.id_P = this.DataPagina[0].id;

        },

        obtenerDatosEmpresa() {
            this.nombreips = this.DataEmpresa[0].nombre;
            this.nit = this.DataEmpresa[0].nit;
            this.desc = this.DataEmpresa[0].desc;
            this.cel = this.DataEmpresa[0].celular;
            this.wsp = this.DataEmpresa[0].wsp;
            this.direccion = this.DataEmpresa[0].direccion;
            this.logo = this.DataEmpresa[0].logo;
            this.tamanoLogo = Number(this.DataEmpresa[0].tamanoLogo) || 112;
            this.paddingLogo = Number(this.DataEmpresa[0].paddingLogo) || 0;
            this.local_Image = "";
            this.imagen = null;
            this.id_E = this.DataEmpresa[0].id;
        },

        async cargarApariencia() {
            await loadTheme();
            this.aparienciaForm = { ...apariencia, degradado: [...(apariencia.degradado || [])] };
            this.previewMenu = apariencia.logoMenu;
            this.previewLogin = apariencia.logoLogin;
            this.previewIcono = apariencia.iconoPestana;
            this.portadasGuardadas = listaFondos(apariencia.fondoPortada);
            this.portadasNuevas = [];
        },

        familiaFuente(id) {
            const fuente = this.fuentes.find((item) => item.id === id) || this.fuentes[0];
            return `"${fuente.id}", ${fuente.fallback}`;
        },
        muestraPaleta(paleta) {
            const colores = paleta.colores;
            return `linear-gradient(90deg, ${colores.colorPrimario} 0 34%, ${colores.colorAcento} 0 58%, ${colores.colorSuperficie} 0 82%, ${colores.colorTexto} 0 100%)`;
        },
        aplicarPaleta(paleta) {
            const colores = paleta.colores;
            Object.assign(this.aparienciaForm, {
                ...colores,
                degradado: [...(colores.degradado || [])],
            });
        },
        esVideo(url) {
            return esVideoPortada(url);
        },

        elegirPortadas(event) {
            const archivos = [...(event.target.files || [])];
            archivos.forEach((file) => {
                this.portadasNuevas.push({
                    file,
                    preview: URL.createObjectURL(file),
                    video: (file.type || "").startsWith("video/"),
                });
            });
            event.target.value = "";
        },

        quitarPortadaGuardada(indice) {
            this.portadasGuardadas.splice(indice, 1);
        },

        quitarPortadaNueva(indice) {
            this.portadasNuevas.splice(indice, 1);
        },

        elegirIcono(event) {
            const file = event.target.files?.[0];
            if (!file) {
                return;
            }
            if (this.previewIcono.startsWith("blob:")) {
                URL.revokeObjectURL(this.previewIcono);
            }
            this.archivoIcono = file;
            this.previewIcono = URL.createObjectURL(file);
        },
        async guardarPestana() {
            this.guardandoPestana = true;
            this.mensajePestana = "";
            try {
                if (this.archivoIcono) {
                    this.aparienciaForm.iconoPestana = await uploadImage(this.archivoIcono);
                }
                await saveTheme(this.aparienciaForm);
                if (this.previewIcono.startsWith("blob:")) {
                    URL.revokeObjectURL(this.previewIcono);
                }
                this.archivoIcono = null;
                this.previewIcono = this.aparienciaForm.iconoPestana;
                this.mensajePestana = "La pestaña quedó guardada.";
            } catch (error) {
                this.mensajePestana = error?.response?.data?.error || "No se pudo guardar la pestaña.";
            } finally {
                this.guardandoPestana = false;
            }
        },

        elegirLogo(event, destino) {
            const file = event.target.files?.[0];
            if (!file) {
                return;
            }
            const preview = URL.createObjectURL(file);
            if (destino === "menu") {
                this.archivoMenu = file;
                this.previewMenu = preview;
            } else {
                this.archivoLogin = file;
                this.previewLogin = preview;
            }
        },

        async contarCatalogos() {
            const http = axios.create({ baseURL: apiBaseUrl });
            const tipos = ["cie10", "cups", "cums"];
            await Promise.all(tipos.map(async (tipo) => {
                try {
                    const { data } = await http.get(`/api/catalogos/${tipo}/resumen`, { headers: authHeaders() });
                    this.catalogoTotales = { ...this.catalogoTotales, [tipo]: Number(data.total || 0) };
                } catch (error) {
                    this.mensajeCatalogo = error?.response?.data?.error || "";
                }
            }));
        },
        elegirPlano(evento) {
            this.catalogoArchivo = evento.target.files?.[0] || null;
        },
        leerPlano(archivo) {
            return new Promise((resolve, reject) => {
                const lector = new FileReader();
                lector.onload = () => resolve(String(lector.result || ""));
                lector.onerror = () => reject(new Error("No se pudo leer el plano"));
                lector.readAsText(archivo);
            });
        },
        filasDelPlano(texto) {
            const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/).map((linea) => linea.trim()).filter(Boolean);
            const celdas = (linea) => {
                const delim = linea.includes(";") ? ";" : linea.includes("\t") ? "\t" : linea.includes("|") ? "|" : ",";
                const salida = [];
                let actual = "";
                let comillas = false;
                for (const char of linea) {
                    if (char === '"') {
                        comillas = !comillas;
                        continue;
                    }
                    if (char === delim && !comillas) {
                        salida.push(actual.trim());
                        actual = "";
                        continue;
                    }
                    actual += char;
                }
                salida.push(actual.trim());
                return salida;
            };
            const filas = lineas.map(celdas).filter((fila) => fila[0]);
            if (filas.length && /^(codigo|código|code|cie|cups|cums)$/i.test(filas[0][0])) filas.shift();
            return filas
                .map((fila) => ({ codigo: fila[0], descripcion: fila.slice(1).join(" ").trim() }))
                .filter((fila) => fila.codigo && fila.descripcion);
        },
        async enviarCatalogo(items) {
            const http = axios.create({ baseURL: apiBaseUrl });
            const { data } = await http.post(`/api/catalogos/${this.catalogoTipo}`, {
                items,
                reemplazar: this.catalogoModo === "reemplazar",
            }, { headers: authHeaders() });
            this.catalogoTotales = { ...this.catalogoTotales, [this.catalogoTipo]: Number(data.total || 0) };
            const nombre = this.catalogoTipo === "cie10" ? "CIE-10" : this.catalogoTipo.toUpperCase();
            this.mensajeCatalogo = `${nombre}: ${data.insertados} códigos guardados. El catálogo tiene ${data.total}.`;
        },
        async agregarCodigo() {
            if (this.guardandoCatalogo) return;
            const codigo = this.catalogoCodigo.trim();
            const descripcion = this.catalogoDescripcion.trim();
            if (!codigo || !descripcion) {
                this.mensajeCatalogo = "Escribe el código y la descripción.";
                return;
            }
            this.guardandoCatalogo = true;
            this.mensajeCatalogo = "";
            const modo = this.catalogoModo;
            this.catalogoModo = "sumar";
            try {
                await this.enviarCatalogo([{ codigo, descripcion }]);
                this.catalogoCodigo = "";
                this.catalogoDescripcion = "";
                await this.verCatalogo(1);
            } catch (error) {
                this.mensajeCatalogo = error?.response?.data?.error || "No se pudo guardar el código.";
            } finally {
                this.catalogoModo = modo;
                this.guardandoCatalogo = false;
            }
        },
        descargarPlantilla() {
            const ejemplos = {
                cie10: ["M545;Lumbago no especificado", "M255;Dolor en articulación"],
                cups: ["890201;Terapia física", "890301;Consulta de ortopedia"],
                cums: ["19912345-1;Acetaminofén 500 mg tableta", "20023456-2;Ibuprofeno 400 mg tableta"],
            };
            const texto = ["codigo;descripcion", ...(ejemplos[this.catalogoTipo] || ejemplos.cie10)].join("\r\n");
            const archivo = new Blob(["\uFEFF" + texto], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(archivo);
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = `plantilla_${this.catalogoTipo}.csv`;
            enlace.click();
            URL.revokeObjectURL(url);
        },
        async cargarPlano() {
            if (this.guardandoCatalogo) return;
            if (!this.catalogoArchivo) {
                this.mensajeCatalogo = "Elige el archivo del plano.";
                return;
            }
            this.guardandoCatalogo = true;
            this.mensajeCatalogo = "";
            try {
                const texto = await this.leerPlano(this.catalogoArchivo);
                const filas = this.filasDelPlano(texto);
                if (!filas.length) {
                    this.mensajeCatalogo = "El plano no tiene filas con código y descripción.";
                    return;
                }
                await this.enviarCatalogo(filas);
                this.catalogoArchivo = null;
                await this.verCatalogo(1);
            } catch (error) {
                this.mensajeCatalogo = error?.response?.data?.error || error?.message || "No se pudo cargar el plano.";
            } finally {
                this.guardandoCatalogo = false;
            }
        },
        async verCatalogo(pagina) {
            const http = axios.create({ baseURL: apiBaseUrl });
            const destino = Math.min(Math.max(1, pagina || 1), this.catalogoPaginas || 1);
            this.catalogoFallo = false;
            try {
                const { data } = await http.get(`/api/catalogos/${this.catalogoTipo}/pagina`, {
                    headers: authHeaders(),
                    params: { q: this.catalogoBusqueda.trim(), pagina: destino, limite: this.catalogoLimite },
                });
                this.catalogoLista = Array.isArray(data.items) ? data.items : [];
                this.catalogoTotalLista = Number(data.total || 0);
                this.catalogoPagina = Number(data.pagina || destino);
                this.catalogoTotales = { ...this.catalogoTotales, [this.catalogoTipo]: this.catalogoBusqueda.trim() ? this.catalogoTotales[this.catalogoTipo] : this.catalogoTotalLista };
                if (this.catalogoPagina > 1 && !this.catalogoLista.length) {
                    await this.verCatalogo(this.catalogoPagina - 1);
                }
            } catch (error) {
                this.catalogoFallo = true;
                this.catalogoLista = [];
                this.mensajeCatalogo = error?.response?.data?.error || "No se pudieron leer los códigos.";
            }
        },
        empezarEdicion(item) {
            this.catalogoQuitar = "";
            this.catalogoEditando = item.codigo;
            this.catalogoEditCodigo = item.codigo;
            this.catalogoEditDescripcion = item.descripcion;
        },
        cancelarEdicion() {
            this.catalogoEditando = "";
            this.catalogoEditCodigo = "";
            this.catalogoEditDescripcion = "";
        },
        async guardarEdicion() {
            if (this.guardandoCatalogo || !this.catalogoEditando) return;
            const codigo = this.catalogoEditCodigo.trim();
            const descripcion = this.catalogoEditDescripcion.trim();
            if (!codigo || !descripcion) {
                this.mensajeCatalogo = "Escribe el código y la descripción.";
                return;
            }
            this.guardandoCatalogo = true;
            this.mensajeCatalogo = "";
            const http = axios.create({ baseURL: apiBaseUrl });
            try {
                await http.put(`/api/catalogos/${this.catalogoTipo}/codigo`, {
                    anterior: this.catalogoEditando,
                    codigo,
                    descripcion,
                }, { headers: authHeaders() });
                this.cancelarEdicion();
                this.mensajeCatalogo = "El código quedó actualizado.";
                await this.verCatalogo(this.catalogoPagina);
            } catch (error) {
                this.mensajeCatalogo = error?.response?.data?.error || "No se pudo actualizar el código.";
            } finally {
                this.guardandoCatalogo = false;
            }
        },
        async quitarCodigo(codigo) {
            if (this.catalogoQuitar !== codigo) {
                this.catalogoQuitar = codigo;
                this.cancelarEdicion();
                return;
            }
            if (this.guardandoCatalogo) return;
            this.guardandoCatalogo = true;
            this.mensajeCatalogo = "";
            const http = axios.create({ baseURL: apiBaseUrl });
            try {
                const { data } = await http.delete(`/api/catalogos/${this.catalogoTipo}/codigo`, {
                    headers: authHeaders(),
                    data: { codigo },
                });
                this.catalogoQuitar = "";
                this.catalogoTotales = { ...this.catalogoTotales, [this.catalogoTipo]: Number(data.total || 0) };
                this.mensajeCatalogo = "El código se quitó del catálogo.";
                await this.verCatalogo(this.catalogoPagina);
            } catch (error) {
                this.mensajeCatalogo = error?.response?.data?.error || "No se pudo quitar el código.";
            } finally {
                this.guardandoCatalogo = false;
            }
        },
        async guardarDisclaimer() {
            const empresa = this.DataEmpresa?.[0];
            if (!empresa?.id) {
                this.mensajeDisclaimer = "Primero guarda los datos de la empresa.";
                return;
            }
            this.guardandoDisclaimer = true;
            this.mensajeDisclaimer = "";
            try {
                await localApi.put(`/datos_empresa/${empresa.id}.json`, {
                    disclaimer: { texto: textoDisclaimer(this.disclaimerForm) },
                });
                await this.getDataIPSbyParam(this.paramsEmpresa);
                this.mensajeDisclaimer = "El disclaimer quedó guardado y ya sale en la historia clínica.";
            } catch (error) {
                this.mensajeDisclaimer = error?.response?.data?.error || "No se pudo guardar el disclaimer.";
            } finally {
                this.guardandoDisclaimer = false;
            }
        },
        async guardarApariencia() {
            this.guardandoApariencia = true;
            this.mensajeApariencia = "";
            try {
                if (this.archivoMenu) {
                    this.aparienciaForm.logoMenu = await uploadImage(this.archivoMenu);
                }
                if (this.archivoLogin) {
                    this.aparienciaForm.logoLogin = await uploadImage(this.archivoLogin);
                }
                const subidas = [];
                for (const item of this.portadasNuevas) {
                    subidas.push(await uploadImage(item.file));
                }
                this.aparienciaForm.fondoPortada = [...this.portadasGuardadas, ...subidas];
                await saveTheme(this.aparienciaForm);
                this.archivoMenu = null;
                this.archivoLogin = null;
                this.portadasNuevas = [];
                this.portadasGuardadas = listaFondos(this.aparienciaForm.fondoPortada);
                this.mensajeApariencia = "La apariencia quedó guardada y ya se ve en la interfaz.";
            } catch (error) {
                this.mensajeApariencia = error?.response?.data?.error || "No se pudo guardar la apariencia.";
            } finally {
                this.guardandoApariencia = false;
            }
        },

    },
    computed: {
        /*  mapstates */
        ...mapState("Auth", [
            "DataEmpresa",
            "DataPagina",
            "actualizarEmp",
            "actualizarPag",
            "statePagina",
            "stateEmpresa",
        ]),
        vistaLogo() {
            return this.local_Image || this.logo || "";
        },
        vistaIconoPestana() {
            return this.previewIcono || this.aparienciaForm.iconoPestana || "/favicon.ico";
        },
        catalogoPaginas() {
            return Math.max(1, Math.ceil(this.catalogoTotalLista / this.catalogoLimite));
        },
        catalogoRango() {
            if (!this.catalogoTotalLista) return "Sin códigos en esta consulta.";
            const desde = (this.catalogoPagina - 1) * this.catalogoLimite + 1;
            const hasta = Math.min(this.catalogoTotalLista, this.catalogoPagina * this.catalogoLimite);
            return `${desde}–${hasta} de ${this.catalogoTotalLista}`;
        },
        nombrePestana() {
            return (this.aparienciaForm.tituloPestana || "").trim() || "OrtoRehabVertel";
        },
        estiloLogo() {
            return {
                "--tamano-logo": this.tamanoLogoCss(this.tamanoLogo),
                "--relleno-logo": this.rellenoLogoCss(this.paddingLogo),
            };
        },
    },

    created() {
        Promise.all([
            this.getDataIPSbyParam(this.paramsEmpresa),
            this.getDataIPSbyParam(this.paramsPagina),
            this.cargarApariencia(),
            this.contarCatalogos(),
            this.verCatalogo(1),
        ])
    },
    watch: {
        aparienciaForm: {
            deep: true,
            handler(value) {
                applyTheme(value);
            },
        },
        catalogoTipo() {
            this.catalogoEditando = "";
            this.catalogoQuitar = "";
            this.verCatalogo(1);
        },
        DataEmpresa: {
            immediate: true,
            handler(lista) {
                if (this.disclaimerListo || !lista?.[0]) {
                    return;
                }
                this.disclaimerForm = textoDisclaimer(lista[0].disclaimer);
                this.disclaimerListo = true;
            },
        },
    },

};
</script>

<template>
  <div class="cfg">
    <header class="cfg-cabecera">
      <div>
        <h1>Configuración</h1>
        <p>Datos de la empresa, contenido del sitio, apariencia y parámetros clínicos.</p>
      </div>
    </header>

    <div class="cfg-layout">
      <nav class="cfg-nav" aria-label="Secciones de configuración">
        <ul>
          <li v-for="item in seccionesConfig" :key="item.id">
            <button
              type="button"
              class="cfg-nav-item"
              :aria-current="seccionConfig === item.id ? 'page' : undefined"
              @click="elegirSeccionConfig(item.id, $event)"
            >
              <i :class="['bi', item.icono]" aria-hidden="true"></i>
              <span class="cfg-nav-texto">
                <span class="cfg-nav-titulo">{{ item.titulo }}</span>
                <span class="cfg-nav-desc">{{ item.desc }}</span>
              </span>
            </button>
          </li>
        </ul>
      </nav>

      <main class="cfg-panel">
        <!-- Empresa -->
        <section v-show="seccionConfig === 'empresa'" class="cfg-seccion" aria-labelledby="cfg-t-empresa">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-empresa">Datos de la empresa</h2>
              <p>Identificación, contacto y logo de la IPS.</p>
            </div>
            <button v-if="stateEmpresa == 'ver'" type="button" class="btn btn-primary btn-sm" @click="CargarParaActualizarEmpresa()">
              <i class="bi bi-pencil" aria-hidden="true"></i> Editar datos
            </button>
          </header>

          <div v-if="stateEmpresa == 'ver'" class="cfg-card">
            <div v-for="(item, index) in DataEmpresa" :key="index" class="cfg-empresa">
              <img :src="item.logo" :alt="`Logo de ${item.nombre}`" class="empresa-logo" :style="{ '--tamano-logo': tamanoLogoCss(item.tamanoLogo), '--relleno-logo': rellenoLogoCss(item.paddingLogo) }" />
              <dl class="cfg-datos">
                <div><dt>Nombre de la IPS</dt><dd>{{ item.nombre || "—" }}</dd></div>
                <div><dt>NIT</dt><dd>{{ item.nit || "—" }}</dd></div>
                <div><dt>Celular</dt><dd>{{ item.celular || "—" }}</dd></div>
                <div><dt>WhatsApp</dt><dd>{{ item.wsp || "—" }}</dd></div>
                <div class="cfg-ancho"><dt>Dirección</dt><dd>{{ item.direccion || "—" }}</dd></div>
                <div class="cfg-ancho"><dt>Descripción</dt><dd>{{ item.desc || "—" }}</dd></div>
              </dl>
            </div>
          </div>

          <form v-if="stateEmpresa == 'crear' || stateEmpresa == 'editar'" class="cfg-card empresa-form" aria-labelledby="cfg-t-empresa" @submit.prevent="guardarEmpresa">
            <div class="cfg-grid">
              <div class="cfg-campo">
                <label for="emp_nombreips">Nombre de la IPS</label>
                <input id="emp_nombreips" name="emp_nombreips" type="text" class="form-control" placeholder="Sin datos" v-model="nombreips" />
              </div>
              <div class="cfg-campo">
                <label for="emp_nit">NIT</label>
                <input id="emp_nit" name="emp_nit" type="text" class="form-control" placeholder="Sin datos" v-model="nit" />
              </div>
              <div class="cfg-campo">
                <label for="emp_celular">Celular</label>
                <input id="emp_celular" name="emp_celular" type="number" class="form-control" placeholder="Sin datos" v-model="cel" />
              </div>
              <div class="cfg-campo">
                <label for="emp_whatsapp">WhatsApp</label>
                <input id="emp_whatsapp" name="emp_whatsapp" type="number" class="form-control" placeholder="Sin datos" v-model="wsp" />
              </div>
              <div class="cfg-campo cfg-ancho">
                <label for="emp_direccion">Dirección</label>
                <input id="emp_direccion" name="emp_direccion" type="text" class="form-control" placeholder="Sin datos" v-model="direccion" />
              </div>
              <div class="cfg-campo cfg-ancho">
                <label for="emp_desc">Descripción</label>
                <textarea id="emp_desc" name="emp_desc" class="form-control" v-model="desc"></textarea>
              </div>
              <input type="hidden" name="emp_id" v-model="id_E" />
              <input type="hidden" name="emp_url_logo" v-model="url_logo" />
            </div>

            <fieldset class="cfg-sub empresa-logo-grupo">
              <legend>Logo</legend>
              <div class="cfg-logo-fila">
                <div class="cfg-grid">
                  <div class="cfg-campo cfg-ancho">
                    <label for="logo-empresa">Imagen</label>
                    <input id="logo-empresa" name="logo" class="form-control" type="file" accept="image/png,image/jpeg,image/webp" @change="onSelectImage_s" />
                  </div>
                  <div class="cfg-campo">
                    <label for="tamano-logo">Tamaño al presentarse</label>
                    <input id="tamano-logo" name="tamanoLogo" class="form-control" type="number" min="48" step="1" inputmode="numeric" v-model.number="tamanoLogo" aria-describedby="tamano-logo-ayuda" />
                    <p id="tamano-logo-ayuda" class="cfg-ayuda">Ancho en píxeles. Mínimo 48.</p>
                  </div>
                  <div class="cfg-campo">
                    <label for="relleno-logo">Relleno alrededor</label>
                    <input id="relleno-logo" name="paddingLogo" class="form-control" type="number" min="0" max="80" step="1" inputmode="numeric" v-model.number="paddingLogo" aria-describedby="relleno-logo-ayuda" />
                    <p id="relleno-logo-ayuda" class="cfg-ayuda">De 0 a 80 píxeles.</p>
                  </div>
                </div>
                <figure v-if="vistaLogo" class="cfg-logo-vista">
                  <img :src="vistaLogo" class="empresa-logo" alt="Vista previa del logo" :style="estiloLogo" />
                  <figcaption>Vista previa</figcaption>
                </figure>
              </div>
            </fieldset>

            <div class="cfg-acciones">
              <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoEmpresa">
                {{ guardandoEmpresa ? "Guardando…" : stateEmpresa == 'crear' ? 'Crear empresa' : 'Guardar cambios' }}
              </button>
            </div>
          </form>
        </section>

        <!-- Contenido del sitio -->
        <section v-show="seccionConfig === 'pagina'" class="cfg-seccion" aria-labelledby="cfg-t-pagina">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-pagina">Contenido del sitio</h2>
              <p>Textos que se muestran en la página pública.</p>
            </div>
            <button v-if="statePagina == 'ver'" type="button" class="btn btn-primary btn-sm" @click="CargarParaActualizarPagina()">
              <i class="bi bi-pencil" aria-hidden="true"></i> Editar contenido
            </button>
          </header>

          <div v-if="statePagina == 'ver'" class="cfg-card">
            <dl v-for="(item, index) in DataPagina" :key="index" class="cfg-datos cfg-datos-texto">
              <div class="cfg-ancho"><dt>Slogan de la barra superior</dt><dd>{{ item.slogan || "—" }}</dd></div>
              <div><dt>Quiénes somos</dt><dd>{{ item.quienessomos || "—" }}</dd></div>
              <div><dt>Misión</dt><dd>{{ item.mision || "—" }}</dd></div>
              <div><dt>Visión</dt><dd>{{ item.vision || "—" }}</dd></div>
              <div><dt>Nuestros servicios</dt><dd>{{ item.nuestrosservicios || "—" }}</dd></div>
              <div><dt>Nuestros servicios (leer más)</dt><dd>{{ item.nuestrosservicios_lm || "—" }}</dd></div>
              <div><dt>Clases y rutinas</dt><dd>{{ item.clasesrutinas || "—" }}</dd></div>
              <div><dt>Clases y rutinas (leer más)</dt><dd>{{ item.clasesrutinas_lm || "—" }}</dd></div>
              <div><dt>Tienda online</dt><dd>{{ item.tiendaonline || "—" }}</dd></div>
              <div><dt>Tienda online (leer más)</dt><dd>{{ item.tiendaonline_lm || "—" }}</dd></div>
            </dl>
          </div>

          <form v-if="statePagina == 'crear' || statePagina == 'editar'" class="cfg-card" aria-labelledby="cfg-t-pagina" @submit.prevent="statePagina == 'editar' ? Update_datosPagina() : Create_datosPagina()">
            <div class="cfg-grid">
              <div class="cfg-campo cfg-ancho">
                <label for="pag-slogan">Slogan de la barra superior</label>
                <input id="pag-slogan" name="slogan" class="form-control" type="text" maxlength="180" v-model="slogan" />
              </div>
            <div class="cfg-campo">
              <label for="pag_quienessomos">Quiénes somos</label>
              <textarea id="pag_quienessomos" name="pag_quienessomos" class="form-control" placeholder="Sin datos" v-model="quienessomos"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_mision">Misión</label>
              <textarea id="pag_mision" name="pag_mision" class="form-control" placeholder="Sin datos" v-model="mision"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_vision">Visión</label>
              <textarea id="pag_vision" name="pag_vision" class="form-control" placeholder="Sin datos" v-model="vision"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_servicios">Nuestros servicios</label>
              <textarea id="pag_servicios" name="pag_servicios" class="form-control" placeholder="Sin datos" v-model="nuestrosservicios"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_servicios_lm">Nuestros servicios (leer más)</label>
              <textarea id="pag_servicios_lm" name="pag_servicios_lm" class="form-control" placeholder="Sin datos" v-model="nuestrosservicios_lm"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_clases">Clases y rutinas</label>
              <textarea id="pag_clases" name="pag_clases" class="form-control" placeholder="Sin datos" v-model="clasesrutinas"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_clases_lm">Clases y rutinas (leer más)</label>
              <textarea id="pag_clases_lm" name="pag_clases_lm" class="form-control" placeholder="Sin datos" v-model="clasesrutinas_lm"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_tienda">Tienda online</label>
              <textarea id="pag_tienda" name="pag_tienda" class="form-control" placeholder="Sin datos" v-model="tiendaonline"></textarea>
            </div>
            <div class="cfg-campo">
              <label for="pag_tienda_lm">Tienda online (leer más)</label>
              <textarea id="pag_tienda_lm" name="pag_tienda_lm" class="form-control" placeholder="Sin datos" v-model="tiendaonline_lm"></textarea>
            </div>
              <input type="hidden" name="pag_id" v-model="id_P" />
            </div>
            <div class="cfg-acciones">
              <button type="submit" class="btn btn-primary btn-sm">
                {{ statePagina == 'editar' ? 'Guardar cambios' : 'Crear contenido' }}
              </button>
            </div>
          </form>
        </section>

        <!-- Apariencia -->
        <form v-show="seccionConfig === 'apariencia'" class="cfg-seccion apariencia-panel" aria-labelledby="cfg-t-apariencia" @submit.prevent="guardarApariencia">
          <header class="cfg-seccion-cabeza cfg-seccion-fija">
            <div>
              <h2 id="cfg-t-apariencia">Apariencia</h2>
              <p>Colores, tipografía, tamaños, portada y logos.</p>
            </div>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoApariencia">
              <i class="bi bi-check2" aria-hidden="true"></i> {{ guardandoApariencia ? "Guardando…" : "Guardar apariencia" }}
            </button>
          </header>
          <div class="apariencia-grupos">
              <fieldset>
                  <legend>Estilos</legend>
                  <p class="apariencia-ayuda">Cada estilo trae sus colores y su fondo. Se aplican al guardar.</p>
                  <div class="paletas">
                      <div v-for="paleta in paletas" :key="paleta.id" class="paleta">
                          <input :id="`paleta-${paleta.id}`" type="radio" name="paleta-base" :value="paleta.id" v-model="paletaElegida" @change="aplicarPaleta(paleta)" />
                          <label :for="`paleta-${paleta.id}`">
                              <span class="paleta-muestra" :style="{ background: muestraPaleta(paleta) }" aria-hidden="true"></span>
                              {{ paleta.nombre }}
                          </label>
                      </div>
                  </div>
              </fieldset>

              <fieldset>
                  <legend>Texto</legend>
                  <div class="apariencia-campos">
                      <div class="apariencia-campo">
                          <label for="fuente-ui">Fuente</label>
                          <select id="fuente-ui" class="form-select form-select-sm" v-model="aparienciaForm.fuente" :style="{ fontFamily: familiaFuente(aparienciaForm.fuente) }">
                              <option v-for="fuente in fuentes" :key="fuente.id" :value="fuente.id" :style="{ fontFamily: familiaFuente(fuente.id) }">{{ fuente.label }}</option>
                          </select>
                          <p class="fuente-muestra" :style="{ fontFamily: familiaFuente(aparienciaForm.fuente) }">{{ aparienciaForm.fuente }}</p>
                      </div>
                      <div class="apariencia-campo">
                          <label for="tamano-titulo">Tamaño de los títulos</label>
                          <input id="tamano-titulo" name="tamanoTitulo" class="form-control" type="number" min="16" max="40" step="1" inputmode="numeric" v-model.number="aparienciaForm.tamanoTitulo" aria-describedby="tamano-titulo-ayuda" />
                          <p id="tamano-titulo-ayuda" class="apariencia-ayuda">Tamaño del título principal de cada página. Subtítulos y títulos de ventanas bajan en proporción. Recomendado: 22.</p>
                      </div>
                      <div class="apariencia-campo">
                          <label for="tamano-ui">Tamaño de los textos</label>
                          <input id="tamano-ui" name="tamano" class="form-control" type="number" min="13" max="20" step="1" inputmode="numeric" v-model.number="aparienciaForm.tamano" aria-describedby="tamano-ui-ayuda" />
                          <p id="tamano-ui-ayuda" class="apariencia-ayuda">Escala toda la interfaz: textos, botones, tablas y ventanas modales. Recomendado: 15.</p>
                      </div>
                      <div class="apariencia-campo">
                          <label for="tamano-menu">Tamaño del menú lateral</label>
                          <input id="tamano-menu" name="tamanoMenu" class="form-control" type="number" min="12" max="20" step="1" inputmode="numeric" v-model.number="aparienciaForm.tamanoMenu" aria-describedby="tamano-menu-ayuda" />
                          <p id="tamano-menu-ayuda" class="apariencia-ayuda">Escala el menú completo: ancho, opciones e iconos. Recomendado: 14.</p>
                      </div>
                      <div class="apariencia-campo">
                          <label for="segundos-imagen">Segundos de cada imagen</label>
                          <input id="segundos-imagen" name="segundosImagen" class="form-control" type="number" min="2" max="60" step="1" inputmode="numeric" v-model.number="aparienciaForm.segundosImagen" />
                          <p class="apariencia-ayuda">Cada foto permanece ese tiempo y luego se desvanece hacia la siguiente.</p>
                      </div>
                  </div>
              </fieldset>

              <fieldset>
                  <legend>Portada del inicio</legend>
                  <div class="apariencia-campos">
                      <div class="apariencia-campo">
                          <label for="logo-menu">Logo del menú</label>
                          <input id="logo-menu" class="form-control form-control-sm" type="file" accept="image/png,image/jpeg,image/webp" @change="elegirLogo($event, 'menu')" />
                          <img v-if="previewMenu" :src="previewMenu" alt="Vista previa del logo del menú" class="apariencia-logo" />
                      </div>
                      <div class="apariencia-campo apariencia-campo-ancho">
                          <label for="fondo-portada">Imágenes y videos</label>
                          <input id="fondo-portada" class="form-control form-control-sm" type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple @change="elegirPortadas" />
                          <p class="apariencia-ayuda">Se muestran al azar y cambian cada 10 segundos.</p>
                          <ul class="portadas-lista">
                              <li v-for="(url, indice) in portadasGuardadas" :key="url">
                                  <video v-if="esVideo(url)" :src="url" muted playsinline preload="metadata"></video>
                                  <img v-else :src="url" alt="" />
                                  <button type="button" @click="quitarPortadaGuardada(indice)">Quitar</button>
                              </li>
                              <li v-for="(item, indice) in portadasNuevas" :key="item.preview">
                                  <video v-if="item.video" :src="item.preview" muted playsinline preload="metadata"></video>
                                  <img v-else :src="item.preview" alt="" />
                                  <button type="button" @click="quitarPortadaNueva(indice)">Quitar</button>
                              </li>
                          </ul>
                      </div>
                  </div>
              </fieldset>

              <fieldset>
                  <legend>Ingreso</legend>
                  <div class="apariencia-campos">
                      <div class="apariencia-campo apariencia-campo-ancho">
                          <label for="logo-login">Logo de ingreso</label>
                          <input id="logo-login" class="form-control form-control-sm" type="file" accept="image/png,image/jpeg,image/webp" @change="elegirLogo($event, 'login')" />
                          <img v-if="previewLogin" :src="previewLogin" alt="Vista previa del logo de ingreso" class="apariencia-logo" />
                      </div>
                  </div>
              </fieldset>
          </div>

          <h3 class="apariencia-subtitulo">Vista previa de tablas</h3>
          <div class="table-shell" tabindex="0" role="region" aria-labelledby="preview-tabla">
              <table style="--tabla-c1: 'Paciente'; --tabla-c2: 'Documento'; --tabla-c3: 'Estado'">
                  <caption id="preview-tabla">Ejemplo de tabla con el estilo de la interfaz</caption>
                  <thead>
                      <tr>
                          <th>Paciente</th>
                          <th>Documento</th>
                          <th>Estado</th>
                      </tr>
                  </thead>
                  <tbody>
                      <tr>
                          <th>Ana Ruiz</th>
                          <td>10203040</td>
                          <td>Activo</td>
                      </tr>
                      <tr>
                          <th>Luis Peña</th>
                          <td>50607080</td>
                          <td>En tratamiento</td>
                      </tr>
                  </tbody>
              </table>
          </div>

          <p v-if="mensajeApariencia" class="apariencia-mensaje">{{ mensajeApariencia }}</p>
        </form>

        <!-- Pestaña -->
        <form v-show="seccionConfig === 'pestana'" class="cfg-seccion pestana-panel" aria-labelledby="cfg-t-pestana" @submit.prevent="guardarPestana">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-pestana">Pestaña del navegador</h2>
              <p>Nombre e icono que se ven en la pestaña.</p>
            </div>
          </header>
          <div class="cfg-card">
          <fieldset>
              <legend>Pestaña del navegador</legend>
              <div class="empresa-logo-campo">
                  <label for="titulo-pestana">Nombre</label>
                  <input id="titulo-pestana" name="tituloPestana" class="form-control" type="text" maxlength="80" v-model="aparienciaForm.tituloPestana" aria-describedby="titulo-pestana-ayuda" />
                  <p id="titulo-pestana-ayuda">Nombre que aparece junto al icono en la pestaña.</p>
              </div>
              <div class="empresa-logo-campo">
                  <label for="icono-pestana">Icono</label>
                  <input id="icono-pestana" name="iconoPestana" class="form-control" type="file" accept="image/png,image/jpeg,image/webp,image/x-icon" @change="elegirIcono" />
              </div>
              <figure class="pestana-muestra">
                  <img :src="vistaIconoPestana" alt="" width="16" height="16" />
                  <figcaption>{{ nombrePestana }}</figcaption>
              </figure>
          </fieldset>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoPestana">
              {{ guardandoPestana ? "Guardando..." : "Guardar pestaña" }}
          </button>
          <p v-if="mensajePestana" class="apariencia-mensaje">{{ mensajePestana }}</p>
          </div>
        </form>

        <!-- Catálogos -->
        <section v-show="seccionConfig === 'catalogos'" class="cfg-seccion" aria-labelledby="cfg-t-catalogos">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-catalogos">Catálogos clínicos</h2>
              <p>Códigos CIE-10, CUPS y CUMS usados en la historia clínica.</p>
            </div>
          </header>
          <div class="cfg-card catalogos-panel">
        <fieldset class="catalogos-caja catalogos-tipos">
            <legend>Catálogo</legend>
            <label><input type="radio" name="catalogo-tipo" value="cie10" v-model="catalogoTipo" /> CIE-10 <span>{{ catalogoTotales.cie10 }}</span></label>
            <label><input type="radio" name="catalogo-tipo" value="cups" v-model="catalogoTipo" /> CUPS <span>{{ catalogoTotales.cups }}</span></label>
            <label><input type="radio" name="catalogo-tipo" value="cums" v-model="catalogoTipo" /> CUMS <span>{{ catalogoTotales.cums }}</span></label>
        </fieldset>
        <div class="catalogos-cargas">
            <form class="catalogos-caja catalogos-alta" @submit.prevent="agregarCodigo">
                <fieldset>
                    <legend>Agregar un código</legend>
                    <div class="catalogos-linea">
                        <div class="apariencia-campo">
                            <label for="catalogo-codigo">Código</label>
                            <input id="catalogo-codigo" name="codigo" type="text" maxlength="40" v-model="catalogoCodigo" required />
                        </div>
                        <div class="apariencia-campo">
                            <label for="catalogo-descripcion">Descripción</label>
                            <input id="catalogo-descripcion" name="descripcion" type="text" maxlength="500" v-model="catalogoDescripcion" required />
                        </div>
                        <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoCatalogo">Agregar</button>
                    </div>
                </fieldset>
            </form>
            <form class="catalogos-caja catalogos-plano" @submit.prevent="cargarPlano">
                <fieldset>
                    <legend>Cargar plano</legend>
                    <p class="catalogos-ayuda">Código y descripción separados por punto y coma, coma, tabulación o barra.</p>
                    <fieldset class="catalogos-tipos">
                        <legend>Al cargar</legend>
                        <label><input type="radio" name="catalogo-modo" value="sumar" v-model="catalogoModo" /> Sumar y actualizar</label>
                        <label><input type="radio" name="catalogo-modo" value="reemplazar" v-model="catalogoModo" /> Reemplazar el catálogo</label>
                    </fieldset>
                    <div class="catalogos-linea">
                        <div class="apariencia-campo">
                            <label for="catalogo-archivo">Archivo</label>
                            <input id="catalogo-archivo" name="plano" type="file" accept=".csv,.txt,text/plain,text/csv" @change="elegirPlano" />
                        </div>
                        <div class="catalogos-acciones">
                            <button type="button" class="catalogos-plantilla" aria-label="Descargar plantilla" @click="descargarPlantilla">
                                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                                    <path fill="currentColor" d="M12 3a1 1 0 0 1 1 1v8.59l2.3-2.3a1 1 0 0 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42L11 12.59V4a1 1 0 0 1 1-1Zm-7 14a1 1 0 0 1 1 1v1h12v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z" />
                                </svg>
                            </button>
                            <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoCatalogo">
                                {{ guardandoCatalogo ? "Cargando..." : "Cargar" }}
                            </button>
                        </div>
                    </div>
                </fieldset>
            </form>
        </div>
        <fieldset class="catalogos-caja">
            <legend>Códigos existentes</legend>
            <form class="catalogos-ver" @submit.prevent="verCatalogo(1)">
                <div class="apariencia-campo">
                    <label for="catalogo-buscar">Buscar código o descripción</label>
                    <input id="catalogo-buscar" name="q" type="search" maxlength="80" v-model="catalogoBusqueda" />
                </div>
                <button type="submit" class="btn btn-outline-secondary btn-sm" :disabled="guardandoCatalogo">Ver</button>
            </form>
        <div class="table-shell" tabindex="0" role="region" aria-labelledby="catalogos-tabla-titulo">
            <table class="catalogos-tabla" style="--tabla-c1: 'Código'; --tabla-c2: 'Descripción'; --tabla-c3: 'Opciones'">
                <caption id="catalogos-tabla-titulo" class="visually-hidden">Códigos existentes</caption>
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Descripción</th>
                        <th>Opciones</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-if="!catalogoLista.length">
                        <td colspan="3">{{ catalogoFallo ? "No se pudo mostrar el listado." : catalogoBusqueda.trim() ? "Ningún código coincide." : "Este catálogo no tiene códigos." }}</td>
                    </tr>
                    <tr v-for="(item, indice) in catalogoLista" :key="`${item.codigo}-${indice}`">
                        <th v-if="catalogoEditando !== item.codigo">{{ item.codigo }}</th>
                        <td v-else>
                            <label class="visually-hidden" :for="`editar-codigo-${indice}`">Código</label>
                            <input :id="`editar-codigo-${indice}`" type="text" maxlength="40" v-model="catalogoEditCodigo" />
                        </td>
                        <td v-if="catalogoEditando !== item.codigo">{{ item.descripcion }}</td>
                        <td v-else>
                            <label class="visually-hidden" :for="`editar-desc-${indice}`">Descripción</label>
                            <input :id="`editar-desc-${indice}`" type="text" maxlength="500" v-model="catalogoEditDescripcion" />
                        </td>
                        <td>
                            <template v-if="catalogoEditando === item.codigo">
                                <button type="button" class="btn btn-primary btn-sm" :disabled="guardandoCatalogo" @click="guardarEdicion">Guardar</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" @click="cancelarEdicion">Cancelar</button>
                            </template>
                            <template v-else>
                                <button type="button" class="btn btn-outline-secondary btn-sm" @click="empezarEdicion(item)">Editar</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="guardandoCatalogo" @click="quitarCodigo(item.codigo)">
                                    {{ catalogoQuitar === item.codigo ? "Confirmar quitar" : "Quitar" }}
                                </button>
                            </template>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <div class="catalogos-paginas">
            <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="catalogoPagina <= 1 || guardandoCatalogo" @click="verCatalogo(catalogoPagina - 1)">Anterior</button>
            <p>{{ catalogoRango }}</p>
            <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="catalogoPagina >= catalogoPaginas || guardandoCatalogo" @click="verCatalogo(catalogoPagina + 1)">Siguiente</button>
        </div>
        </fieldset>
        <p v-if="mensajeCatalogo" class="apariencia-mensaje" role="status">{{ mensajeCatalogo }}</p>
          </div>
        </section>

        <!-- Historia clínica -->
        <section v-show="seccionConfig === 'hc'" class="cfg-seccion" aria-labelledby="cfg-t-hc">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-hc">Historia clínica</h2>
              <p>Tipos de historia y sus secciones.</p>
            </div>
          </header>
          <div class="cfg-card">
            <HcConfig />
          </div>
        </section>

        <!-- Disclaimer -->
        <form v-show="seccionConfig === 'disclaimer'" class="cfg-seccion disclaimer-panel" aria-labelledby="cfg-t-disclaimer" @submit.prevent="guardarDisclaimer">
          <header class="cfg-seccion-cabeza">
            <div>
              <h2 id="cfg-t-disclaimer">Aviso legal (disclaimer)</h2>
              <p>Texto que acompaña la historia clínica entregada.</p>
            </div>
          </header>
          <div class="cfg-card">
          <div class="apariencia-campo">
              <label for="disclaimer-texto">Texto al entregar la historia clínica</label>
              <textarea id="disclaimer-texto" name="texto" class="form-control" maxlength="4000" v-model="disclaimerForm" aria-describedby="disclaimer-ayuda"></textarea>
              <p id="disclaimer-ayuda" class="apariencia-ayuda">Se imprime al final de la historia clínica, junto a la firma del profesional.</p>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="guardandoDisclaimer">
              {{ guardandoDisclaimer ? "Guardando..." : "Guardar disclaimer" }}
          </button>
          <p v-if="mensajeDisclaimer" class="apariencia-mensaje">{{ mensajeDisclaimer }}</p>
          </div>
        </form>
      </main>
    </div>
  </div>
</template>

<style>
.catalogos-panel {
  container: catalogos / inline-size;
  display: grid;
  gap: 0.4rem;
  padding: 0.4rem 0.5rem 0.5rem;
}

.catalogos-cargas {
  display: grid;
  gap: 0.4rem;
  align-items: start;
}

.catalogos-caja {
  display: grid;
  gap: 0.28rem;
  margin: 0;
  min-inline-size: 0;
  padding: 0.28rem 0.4rem 0.35rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
  border-radius: 0.4rem;
  background: color-mix(in srgb, var(--color-primario) 5%, white);
}

.catalogos-caja > fieldset {
  display: grid;
  gap: 0.28rem;
  margin: 0;
  min-inline-size: 0;
  padding: 0;
  border: 0;
}

.catalogos-caja legend,
.catalogos-tipos legend {
  float: none;
  width: auto;
  margin: 0;
  padding: 0;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-titulo);
}

.catalogos-tipos {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem 0.7rem;
  margin: 0;
  padding: 0;
}

fieldset.catalogos-caja.catalogos-tipos {
  border: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
}

.catalogos-caja .catalogos-tipos {
  border: 0;
}

.catalogos-tipos legend {
  flex-basis: 100%;
}

.catalogos-linea,
.catalogos-ver {
  display: grid;
  gap: 0.28rem;
  align-items: end;
}

.catalogos-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  align-items: end;
}

.catalogos-plantilla {
  display: inline-grid;
  place-items: center;
  inline-size: 1.85rem;
  block-size: 1.85rem;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--color-primario) 45%, white);
  border-radius: 0.3rem;
  background: #fff;
  color: var(--color-primario);
}

.catalogos-plantilla:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

@media (pointer: coarse) {
  .catalogos-plantilla {
    inline-size: 2.75rem;
    block-size: 2.75rem;
  }
}

.catalogos-panel .apariencia-mensaje,
.catalogos-ayuda {
  margin: 0;
}

.catalogos-ayuda {
  font-size: 0.72rem;
}

@container catalogos (inline-size >= 46rem) {
  .catalogos-cargas {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
}

@container catalogos (inline-size >= 36rem) {
  .catalogos-ver {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}

.catalogos-alta {
  container: catalogo-alta / inline-size;
}

.catalogos-plano {
  container: catalogo-plano / inline-size;
}

@container catalogo-alta (inline-size >= 28rem) {
  .catalogos-linea {
    grid-template-columns: minmax(5.5rem, 7.5rem) minmax(0, 1fr) auto;
  }
}

@container catalogo-plano (inline-size >= 24rem) {
  .catalogos-linea {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}

.catalogos-tipos label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
}

.catalogos-tipos input[type="radio"] {
  appearance: auto;
  margin: 0;
}

.catalogos-ver input,
table.catalogos-tabla:has(thead) :is(th, td) input {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
  inline-size: 100%;
}

.catalogos-paginas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.28rem;
}

@media (pointer: coarse) {
  .catalogos-panel :is(button, input, .catalogos-tipos label) {
    min-block-size: 2.75rem;
  }
}

.catalogos-paginas p {
  margin: 0;
  font-size: 0.75rem;
}

.catalogos-tabla td .btn + .btn {
  margin-inline-start: 0.3rem;
}

.catalogos-alta input,
.catalogos-plano input[type="file"] {
  font: inherit;
  font-size: 0.85rem;
  min-block-size: 1.85rem;
}

.cfg .apariencia-panel {
  padding: 0;
}

.disclaimer-panel fieldset {
  display: grid;
  gap: 0.4rem;
  margin: 0 0 0.55rem;
  min-inline-size: 0;
  padding: 0.35rem 0.5rem 0.55rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
  border-radius: 0.4rem;
}

.disclaimer-panel legend {
  float: none;
  width: auto;
  margin: 0;
  padding: 0 0.25rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--color-titulo);
}

.disclaimer-panel textarea {
  field-sizing: content;
  inline-size: 100%;
  block-size: auto;
  min-block-size: 4.5rem;
  max-block-size: 12rem;
  height: auto;
}

.apariencia-grupos {
  display: grid;
  gap: 0.45rem;
}

.apariencia-grupos fieldset {
  margin: 0;
  min-inline-size: 0;
  padding: 0.35rem 0.5rem 0.5rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 22%, white);
  border-radius: 0.4rem;
}

.apariencia-grupos legend {
  float: none;
  width: auto;
  margin: 0 0 0.3rem;
  padding: 0 0.25rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--color-titulo);
}

.apariencia-campos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
  gap: 0.35rem 0.55rem;
}

.apariencia-campo {
  display: grid;
  gap: 0.12rem;
  min-inline-size: 0;
}

.apariencia-campo-ancho {
  grid-column: 1 / -1;
}

.apariencia-campo label {
  margin: 0;
  font-size: 0.78rem;
}

.apariencia-campo .form-control,
.apariencia-campo .form-select {
  min-block-size: 1.85rem;
  padding-block: 0.15rem;
  font-size: 0.85rem;
}

.apariencia-campo .form-control-color {
  inline-size: 2.5rem;
  block-size: 1.7rem;
  padding: 0.12rem;
}

.apariencia-ayuda {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
}

.apariencia-subtitulo {
  margin: 0.55rem 0 0.3rem;
}

.apariencia-guardar-barra {
  position: sticky;
  top: 0.35rem;
  z-index: 3;
  display: flex;
  justify-content: flex-end;
  margin: 0 0 0.45rem;
  padding: 0.3rem 0;
  background: color-mix(in srgb, var(--color-superficie) 92%, white);
}

.apariencia-guardar {
  min-block-size: 2.25rem;
  padding: 0.35rem 0.9rem;
  border: 0;
  border-radius: 0.4rem;
  background: #16382d;
  color: #fff;
  font-weight: 700;
}

.apariencia-guardar:disabled {
  opacity: 0.7;
}

.paletas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.35rem 0.6rem;
}

.paleta {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.paleta label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  font-size: 0.82rem;
}

.fuente-muestra {
  margin: 0.2rem 0 0;
  font-size: 0.95rem;
}

.paleta-muestra {
  inline-size: 2.6rem;
  block-size: 1.15rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--color-texto) 20%, white);
}

.apariencia-textos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.apariencia-bloque {
  display: grid;
  gap: 0.28rem;
  align-content: start;
  min-inline-size: 0;
  padding: 0.35rem 0.45rem 0.45rem;
  border-radius: 0.35rem;
  background: color-mix(in srgb, var(--color-primario) 7%, white);
}

.apariencia-bloque h3 {
  margin: 0;
  color: var(--color-titulo);
}

.apariencia-check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.82rem;
}

.degradado-lista {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.degradado-quitar,
.degradado-agregar {
  justify-self: start;
  padding: 0.1rem 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-primario) 30%, white);
  border-radius: 0.3rem;
  background: #fff;
  font-size: 0.75rem;
}

.degradado-agregar {
  margin-top: 0.35rem;
}

.degradado-muestra {
  block-size: 1.6rem;
  margin-top: 0.4rem;
  border-radius: 0.35rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 15%, white);
}

.apariencia-mensaje {
  margin: 0.35rem 0 0;
}

@container pagina (inline-size < 45rem) {
  .apariencia-textos {
    grid-template-columns: 1fr;
  }
}

.pestana-panel {
  display: grid;
  gap: 0.7rem;
  justify-items: start;
}

.pestana-muestra {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.15rem 0 0;
  padding: 0.35rem 0.75rem 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 18%, white);
  border-radius: 0.45rem 0.45rem 0 0;
  background: #fff;
}

.pestana-muestra img {
  inline-size: 1rem;
  block-size: 1rem;
  object-fit: contain;
}

.pestana-muestra figcaption {
  margin: 0;
  font-size: 0.85rem;
}

.empresa-logo-grupo {
  margin: 0 0 0.85rem;
  padding: 0.55rem 0.7rem 0.7rem;
  border: 1px solid color-mix(in srgb, var(--color-texto) 18%, white);
  border-radius: 0.45rem;
}

.empresa-logo-grupo legend {
  float: none;
  width: auto;
  padding: 0 0.3rem;
  margin-bottom: 0.35rem;
  font-size: 0.95rem;
}

.slogan-campo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.2rem;
  margin-block-end: 0.75rem;
}

.empresa-logo-campo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.2rem;
  margin-block-end: 0.7rem;
}

.empresa-logo-campo p {
  margin: 0;
  font-size: 0.85rem;
}

.empresa-logo {
  display: block;
  box-sizing: content-box;
  inline-size: var(--tamano-logo, 112px);
  block-size: auto;
  max-inline-size: none;
  padding: var(--relleno-logo, 0px);
  object-fit: contain;
  background: #fff;
}

/* En Configuración el logo nunca supera el ancho de su tarjeta (relleno incluido). */
.cfg .empresa-logo {
  box-sizing: border-box;
  inline-size: calc(var(--tamano-logo, 112px) + 2 * var(--relleno-logo, 0px));
  max-inline-size: 100%;
}

.apariencia-logo {
  display: block;
  margin-top: 0.3rem;
  max-width: 4.5rem;
  max-height: 2.2rem;
  object-fit: contain;
  background: #fff;
  border-radius: 0.3rem;
}

.portadas-lista {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.3rem 0 0;
  padding: 0;
  list-style: none;
}

.portadas-lista li {
  display: grid;
  gap: 0.3rem;
  justify-items: start;
}

.portadas-lista img,
.portadas-lista video {
  inline-size: 4.2rem;
  block-size: 2.4rem;
  object-fit: cover;
  object-position: center center;
  border-radius: 0.4rem;
}

.btn-marca {
  background: var(--color-primario);
  color: #fff;
  color: contrast-color(var(--color-primario));
  border: 0;
}

.btn-marca:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-primario) 82%, black);
}

/* ------------------------------------------------------------------
   Configuración: diseño de panel profesional (navegación + tarjetas).
   Colores derivados de la paleta del tema; tamaños en rem, así siguen
   el configurador de Apariencia.
   ------------------------------------------------------------------ */
.cfg {
  --cfg-borde: color-mix(in srgb, var(--color-texto) 11%, white);
  --cfg-suave: color-mix(in srgb, var(--color-texto) 62%, white);
  --cfg-tinte: color-mix(in srgb, var(--color-primario) 8%, white);
  container: cfg / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.1rem;
  max-inline-size: 82rem;
  margin-inline: auto;
}

.cfg :is(h1, h2, h3, p) {
  margin: 0;
}

.cfg-cabecera {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 1rem;
  padding-block-end: 0.9rem;
  border-block-end: 1px solid var(--cfg-borde);
}

.cfg-cabecera p,
.cfg-seccion-cabeza p {
  margin-block-start: 0.2rem;
  color: var(--cfg-suave);
  font-size: 0.9rem;
}

.cfg-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.1rem;
  align-items: start;
}

/* Navegación de secciones */
.cfg-nav {
  min-inline-size: 0;
}

.cfg-nav ul {
  display: flex;
  gap: 0.35rem;
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  overflow-x: auto;
  background: #fff;
  border: 1px solid var(--cfg-borde);
  border-radius: 0.8rem;
  scrollbar-width: thin;
}

.cfg-nav-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  inline-size: 100%;
  padding: 0.5rem 0.65rem;
  border: 0;
  border-radius: 0.6rem;
  background: transparent;
  color: var(--color-texto);
  font: inherit;
  text-align: start;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.cfg-nav-item .bi {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 2rem;
  block-size: 2rem;
  border-radius: 0.5rem;
  background: var(--cfg-tinte);
  color: var(--color-primario);
  font-size: 1rem;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.cfg-nav-texto {
  display: grid;
  min-inline-size: 0;
}

.cfg-nav-titulo {
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.25;
}

.cfg-nav-desc {
  display: none;
  color: var(--cfg-suave);
  font-size: 0.76rem;
  line-height: 1.3;
  white-space: normal;
}

.cfg-nav-item:hover {
  background: color-mix(in srgb, var(--color-primario) 6%, white);
}

.cfg-nav-item:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 1px;
}

.cfg-nav-item[aria-current="page"] {
  background: color-mix(in srgb, var(--color-primario) 11%, white);
}

.cfg-nav-item[aria-current="page"] .cfg-nav-titulo {
  color: color-mix(in srgb, var(--color-primario) 75%, var(--color-texto));
}

.cfg-nav-item[aria-current="page"] .bi {
  background: var(--color-primario);
  color: #fff;
}

@container cfg (inline-size >= 52rem) {
  .cfg-layout {
    grid-template-columns: 16.5rem minmax(0, 1fr);
  }

  .cfg-nav {
    position: sticky;
    inset-block-start: 1rem;
  }

  .cfg-nav ul {
    flex-direction: column;
    overflow: visible;
  }

  .cfg-nav-item {
    white-space: normal;
  }

  .cfg-nav-desc {
    display: block;
  }
}

/* Panel y secciones */
.cfg-panel {
  min-inline-size: 0;
}

.cfg-seccion {
  display: grid;
  gap: 0.9rem;
  min-inline-size: 0;
  margin: 0;
}

.cfg-seccion-cabeza {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem 1rem;
}

.cfg-seccion-fija {
  position: sticky;
  inset-block-start: 0;
  z-index: 4;
  padding-block: 0.6rem;
  background: var(--color-superficie);
  border-block-end: 1px solid var(--cfg-borde);
}

.cfg-seccion-cabeza .btn .bi {
  margin-inline-end: 0.25rem;
}

.cfg-card,
.cfg .apariencia-grupos fieldset {
  min-inline-size: 0;
  margin: 0;
  padding: 1rem 1.1rem;
  background: #fff;
  border: 1px solid var(--cfg-borde);
  border-radius: 0.8rem;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
}

.cfg .apariencia-grupos {
  gap: 0.9rem;
}

/* La leyenda va dentro de la tarjeta (no montada sobre el borde). */
.cfg .apariencia-grupos legend,
.cfg .cfg-card legend {
  float: left;
  inline-size: 100%;
  margin: 0 0 0.6rem;
  padding: 0;
  color: var(--color-texto);
  font-size: 0.98rem;
  font-weight: 700;
}

.cfg .cfg-card fieldset:not(.cfg-sub, .catalogos-caja, .catalogos-tipos) {
  margin: 0;
  padding: 0;
  border: 0;
}

/* Formularios */
.cfg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr));
  gap: 0.85rem 1rem;
}

.cfg-ancho {
  grid-column: 1 / -1;
}

.cfg-campo,
.cfg .apariencia-campo,
.cfg .empresa-logo-campo {
  display: grid;
  align-content: start;
  gap: 0.3rem;
  min-inline-size: 0;
}

.cfg :is(.cfg-campo, .apariencia-campo, .empresa-logo-campo) label {
  margin: 0;
  color: color-mix(in srgb, var(--color-texto) 85%, white);
  font-size: 0.82rem;
  font-weight: 600;
}

.cfg :is(.cfg-campo, .apariencia-campo, .empresa-logo-campo) :is(.form-control, .form-select) {
  min-block-size: 2.15rem;
  padding-block: 0.3rem;
  font-size: 0.92rem;
  border-color: color-mix(in srgb, var(--color-texto) 18%, white);
  border-radius: 0.5rem;
}

.cfg :is(.form-control, .form-select):focus {
  border-color: var(--color-primario);
  box-shadow: 0 0 0 0.2rem color-mix(in srgb, var(--color-primario) 18%, transparent);
}

.cfg textarea.form-control {
  field-sizing: content;
  min-block-size: 5rem;
  max-block-size: 16rem;
}

.cfg :is(.cfg-ayuda, .apariencia-ayuda, .empresa-logo-campo p) {
  margin: 0;
  color: var(--cfg-suave);
  font-size: 0.76rem;
}

.cfg-sub {
  margin: 0.4rem 0 0;
  padding: 0.9rem 0 0;
  border: 0;
  border-block-start: 1px solid var(--cfg-borde);
}

.cfg-logo-fila {
  display: grid;
  gap: 1rem;
  align-items: start;
}

@container cfg (inline-size >= 44rem) {
  .cfg-logo-fila {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .cfg-empresa {
    grid-template-columns: auto minmax(0, 1fr);
  }
}

.cfg-logo-vista {
  display: grid;
  justify-items: center;
  gap: 0.35rem;
  margin: 0;
  padding: 0.7rem;
  border: 1px dashed var(--cfg-borde);
  border-radius: 0.6rem;
  color: var(--cfg-suave);
  font-size: 0.75rem;
}

.cfg-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-block-start: 1rem;
  padding-block-start: 0.9rem;
  border-block-start: 1px solid var(--cfg-borde);
}

/* Datos en modo lectura */
.cfg-empresa {
  display: grid;
  gap: 1.2rem;
  align-items: start;
}

.cfg-datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
  gap: 1rem 1.4rem;
  margin: 0;
}

.cfg-datos div {
  min-inline-size: 0;
}

.cfg-datos dt {
  margin-block-end: 0.2rem;
  color: var(--cfg-suave);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.cfg-datos dd {
  margin: 0;
  font-size: 0.93rem;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.cfg-datos-texto {
  grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
}

.cfg-datos-texto dd {
  color: color-mix(in srgb, var(--color-texto) 88%, white);
  line-height: 1.5;
}

/* Botones y mensajes coherentes en toda la página */
.cfg .btn {
  border-radius: 0.5rem;
  font-weight: 600;
}

.cfg .btn-primary {
  --bs-btn-bg: var(--color-primario);
  --bs-btn-border-color: var(--color-primario);
  --bs-btn-hover-bg: color-mix(in srgb, var(--color-primario) 84%, black);
  --bs-btn-hover-border-color: color-mix(in srgb, var(--color-primario) 84%, black);
  --bs-btn-active-bg: color-mix(in srgb, var(--color-primario) 76%, black);
  --bs-btn-disabled-bg: var(--color-primario);
  --bs-btn-disabled-border-color: var(--color-primario);
}

.cfg .apariencia-mensaje {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: 0.5rem;
  background: color-mix(in srgb, var(--color-primario) 9%, white);
  color: color-mix(in srgb, var(--color-primario) 70%, var(--color-texto));
  font-size: 0.88rem;
  font-weight: 600;
}

.cfg .apariencia-subtitulo {
  margin: 0.4rem 0 0;
}

@media (prefers-reduced-motion: reduce) {
  .cfg-nav-item,
  .cfg-nav-item .bi {
    transition: none;
  }
}

/* Pantallas angostas (celular): igual criterio que el resto del sitio. */
.cfg :is(.apariencia-grupos, .cfg-card) legend + * {
  clear: both;
}

.cfg .apariencia-campo:has(> input[type="file"]) {
  grid-column: 1 / -1;
}

.cfg input[type="file"] {
  max-inline-size: 100%;
  min-inline-size: 0;
}

.cfg-nav ul {
  scroll-snap-type: x proximity;
  scroll-padding-inline: 0.35rem;
}

.cfg-nav li {
  flex: none;
  scroll-snap-align: start;
}

@container cfg (inline-size >= 52rem) {
  .cfg-nav li {
    flex: initial;
  }
}

@container cfg (inline-size < 36rem) {
  .cfg {
    gap: 0.8rem;
  }

  .cfg-card,
  .cfg .apariencia-grupos fieldset {
    padding: 0.85rem 0.8rem;
    border-radius: 0.65rem;
  }

  .cfg-seccion-cabeza > .btn,
  .cfg-acciones .btn,
  .cfg .pestana-panel .btn,
  .cfg .disclaimer-panel .btn {
    inline-size: 100%;
  }

  .cfg-acciones {
    flex-direction: column;
  }

  .cfg-datos {
    gap: 0.8rem;
  }

  .cfg-empresa .empresa-logo {
    justify-self: center;
  }

  .cfg .catalogos-paginas {
    justify-content: space-between;
  }
}

@media (pointer: coarse) {
  .cfg-nav-item,
  .cfg .btn,
  .cfg :is(.cfg-campo, .apariencia-campo, .empresa-logo-campo) :is(.form-control, .form-select) {
    min-block-size: 2.75rem;
  }
}
</style>
