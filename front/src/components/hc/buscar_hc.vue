<script>
import Registro from "./registroForm.vue";
import HcValor from "./HcValor.vue";
import { mapActions, mapMutations, mapState } from "vuex";
import localApi from "@/api/localApi";
import { getCachedUserProfile } from "@/security/accessControl";
import { nombrePersona, profesionalGuardado } from "./personas";
import { textoDisclaimer } from "./disclaimer";

const MODULOS = [
    ["hc1_datosconsulta", "Datos de la consulta", "consulta"],
    ["hc2_datosobservacion", "Observación", "observacion"],
    ["hc3_inspecionestatica", "Inspección estática", "estatica"],
    ["hc4_datosevalpostural", "Evaluación postural", "postural"],
    ["hc5_datos_insp_dinamica", "Inspección dinámica", "dinamica"],
    ["hc6_escvisualdolor", "Escala visual del dolor", "dolor"],
    ["hc7_imgdiagnosticas", "Imágenes", "imagenes"],
    ["hc8_expfisica", "Exploración física", "fisica"],
    ["hc9_expmuscular", "Sistema muscular", "muscular"],
    ["hc10_analisis", "Análisis", "analisis"],
    ["hc11_diagnosticos", "Diagnóstico", "diagnostico"],
    ["hc12_tratamiento", "Tratamiento", "tratamiento"],
    ["hc13_ordenmedica", "Orden médica", "orden"],
];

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
    return { year: anio, month: mes, day: dia, toString: () => texto };
}

function hoyPlano() {
    if (typeof Temporal !== "undefined" && Temporal.Now) {
        return Temporal.Now.plainDateISO();
    }
    const ahora = new Date();
    return { year: ahora.getFullYear(), month: ahora.getMonth() + 1, day: ahora.getDate() };
}

function isoHoy() {
    const hoy = hoyPlano();
    return `${hoy.year}-${String(hoy.month).padStart(2, "0")}-${String(hoy.day).padStart(2, "0")}`;
}

function isoDe(fecha) {
    return `${fecha.year}-${String(fecha.month).padStart(2, "0")}-${String(fecha.day).padStart(2, "0")}`;
}

function fechaIso(year, month, day) {
    if (typeof Temporal !== "undefined" && Temporal.PlainDate) {
        return Temporal.PlainDate.from({ year, month, day, calendar: "iso8601" });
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

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function estadoCita(estado) {
    if (estado === "SI") {
        return "Asistió";
    }
    if (estado === "NO") {
        return "No asistió";
    }
    if (estado === "0" || estado === 0) {
        return "Agendada";
    }
    if (estado === "reservada") {
        return "Reservada";
    }
    return estado || "Sin estado";
}

function fechaTexto(valor) {
    const fecha = fechaPlana(valor);
    if (!fecha) {
        return "";
    }
    if (typeof fecha.toLocaleString === "function") {
        return fecha.toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric" });
    }
    return `${fecha.day} ${fecha.month} ${fecha.year}`;
}

function edadTexto(valor) {
    const nace = fechaPlana(valor);
    if (!nace) {
        return "";
    }
    const hoy = hoyPlano();
    if (typeof nace.until === "function") {
        if (Temporal.PlainDate.compare(nace, hoy) > 0) {
            return "";
        }
        const anios = nace.until(hoy, { largestUnit: "year" }).years;
        if (anios >= 1) {
            return anios === 1 ? "1 año" : `${anios} años`;
        }
        const meses = nace.until(hoy, { largestUnit: "month" }).months;
        return meses === 1 ? "1 mes" : `${meses} meses`;
    }
    let meses = (hoy.year - nace.year) * 12 + (hoy.month - nace.month);
    if (hoy.day < nace.day) {
        meses -= 1;
    }
    if (meses < 0) {
        return "";
    }
    const anios = Math.floor(meses / 12);
    if (anios >= 1) {
        return anios === 1 ? "1 año" : `${anios} años`;
    }
    return meses === 1 ? "1 mes" : `${meses} meses`;
}

function nacimientoTexto(valor) {
    const fecha = fechaTexto(valor);
    if (!fecha) {
        return "Sin fecha de nacimiento";
    }
    const edad = edadTexto(valor);
    return edad ? `${fecha} (${edad})` : fecha;
}

function tieneDatos(data) {
    if (!data || typeof data !== "object") {
        return false;
    }
    return Object.entries(data).some(([clave, valor]) => {
        if (["id", "idhc", "idHC", "idpaciente", "idprofesional", "idips", "bd", "name"].includes(clave)) {
            return false;
        }
        if (valor === null || valor === undefined || valor === "") {
            return false;
        }
        return !(Array.isArray(valor) && valor.length === 0);
    });
}

function resumenDiagnostico(data) {
    const lista = data?.Data_analisis;
    if (!Array.isArray(lista) || !lista.length) {
        return "Sin diagnóstico";
    }
    return lista
        .map((item) => {
            const enf = item?.enfermedad;
            if (enf && typeof enf === "object") {
                return [enf.codigo, enf.descripcion].filter(Boolean).join(" ");
            }
            return enf || item?.tdiagnostico || "";
        })
        .filter(Boolean)
        .join("; ") || "Sin diagnóstico";
}

export default {
    components: {
        Registro,
        HcValor,
    },
    data: () => ({
        B_tipodoc: "",
        B_numdoc: "",
        registros: [],
        cargandoRegistros: false,
        registroAbierto: null,
        modulos: [],
        cargandoFicha: false,
        mensaje: "",
        dialogListo: false,
        firmaFicha: "",
        fechaNacimiento: "",
        guardandoNacimiento: false,
        pestana: "buscar",
        fechaDia: isoHoy(),
        mesAnio: hoyPlano().year,
        mesNumero: hoyPlano().month,
        atendidos: [],
        cargandoDia: false,
        mensajeDia: "",
        pacienteFicha: null,
    }),
    methods: {
        ...mapActions("Agendas", ["getDataUsersbyParam"]),
        ...mapMutations("Agendas", ["ClearStorePaciente"]),
        fechaTexto,
        edadTexto,
        nacimientoTexto,
        tieneDatos,
        estadoCita,
        nombrePaciente(paciente) {
            return this.nombrePersona(paciente);
        },
        nombrePersona,
        fichaProfesional(registro, porId) {
            return profesionalGuardado(registro) || porId?.[registro?.idprofesional] || null;
        },
        nombreQuienImprime() {
            const perfil = getCachedUserProfile() || {};
            return [perfil.nombre, perfil.apellido].filter(Boolean).join(" ") || "Sin nombre";
        },
        idProfesionalInicial() {
            return this.idSesion || "0";
        },
        esAtencionPropia(fila) {
            const id = String(this.idSesion || "");
            if (!id) {
                return false;
            }
            return String(fila.cita?.idprofesional || "") === id || String(fila.registro?.idprofesional || "") === id;
        },
        moverMes(delta) {
            const base = fechaIso(this.mesAnio, this.mesNumero, 1);
            const siguiente = typeof base.add === "function"
                ? base.add({ months: delta })
                : (() => {
                    const local = new Date(this.mesAnio, this.mesNumero - 1 + delta, 1);
                    return { year: local.getFullYear(), month: local.getMonth() + 1 };
                })();
            this.mesAnio = siguiente.year;
            this.mesNumero = siguiente.month;
        },
        elegirDia(iso) {
            this.fechaDia = iso;
            this.sincronizarMes();
        },
        sincronizarMes() {
            const fecha = fechaPlana(this.fechaDia);
            if (!fecha) {
                return;
            }
            this.mesAnio = fecha.year;
            this.mesNumero = fecha.month;
            this.cargarDia();
        },
        async guardarNacimiento() {
            const paciente = this.pacienteActual;
            if (!paciente?.id || !this.fechaNacimiento) {
                return;
            }
            this.guardandoNacimiento = true;
            this.mensaje = "";
            try {
                const { data } = await localApi.put(`/pacientes/${paciente.id}.json`, {
                    fnacimiento: this.fechaNacimiento,
                });
                paciente.fnacimiento = data?.fnacimiento || this.fechaNacimiento;
            } catch (error) {
                this.mensaje = "No se pudo guardar la fecha de nacimiento.";
            } finally {
                this.guardandoNacimiento = false;
            }
        },
        async BTN_Buscar_paciente(tipodoc, numdoc) {
            this.mensaje = "";
            this.registros = [];
            const idpaciente = `${tipodoc}${numdoc}`;
            try {
                await this.getDataUsersbyParam([{
                    bd: "pacientes",
                    parametro: "numdoc",
                    valor: idpaciente,
                    rta: "setStatePaciente",
                }]);
            } catch (error) {
                this.mensaje = "No se pudo consultar el paciente.";
                return;
            }
            if (this.datapaciente.length) {
                await this.cargarRegistros(this.datapaciente[0].numdoc);
            }
        },
        otraBusqueda() {
            this.ClearStorePaciente();
            this.registros = [];
            this.mensaje = "";
            this.registroAbierto = null;
        },
        async cargarRegistros(numdoc) {
            this.cargandoRegistros = true;
            try {
                const [{ data: historias }, { data: profesionales }] = await Promise.all([
                    localApi.get("/hc_cabeceras.json", {
                        params: { orderBy: '"idpaciente"', equalTo: `"${numdoc}"` },
                    }),
                    localApi.get("/profesionales.json"),
                ]);
                const porId = {};
                Object.values(profesionales || {}).forEach((profesional) => {
                    porId[profesional.id] = profesional;
                });
                const lista = Object.values(historias || {});
                const conDetalle = await Promise.all(lista.map(async (registro) => {
                    const { data } = await localApi.get(`/hc11_diagnosticos/${registro.id || registro.idHC}.json`);
                    const ficha = this.fichaProfesional(registro, porId);
                    return {
                        ...registro,
                        id: registro.id || registro.idHC,
                        diagnostico: resumenDiagnostico(data),
                        profesionalDatos: ficha,
                        profesional: this.nombrePersona(ficha) || "Sin profesional",
                    };
                }));
                conDetalle.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
                this.registros = conDetalle;
            } catch (error) {
                this.mensaje = "No se pudieron cargar las historias clínicas.";
                this.registros = [];
            } finally {
                this.cargandoRegistros = false;
            }
        },
        async verRegistro(registro, paciente, imprimir = false) {
            if (!registro) {
                return;
            }
            this.pacienteFicha = paciente || this.pacienteActual;
            this.registroAbierto = registro;
            this.firmaFicha = registro.profesionalDatos?.firma || "";
            this.modulos = MODULOS.map(([, titulo, icono]) => ({ titulo, icono, datos: null }));
            this.cargandoFicha = true;
            this.$nextTick(() => {
                this.$refs.hcDialog?.showModal();
                this.cablearDialog();
            });
            try {
                const respuestas = await Promise.all(MODULOS.map(async ([coleccion, titulo, icono]) => {
                    try {
                        const { data } = await localApi.get(`/${coleccion}/${registro.id}.json`);
                        return { titulo, icono, datos: data };
                    } catch (error) {
                        return { titulo, icono, datos: null };
                    }
                }));
                this.modulos = respuestas;
                if (!this.firmaFicha) {
                    const idProfesional = registro.idprofesional || registro.profesionalDatos?.id;
                    if (idProfesional) {
                        try {
                            const { data } = await localApi.get(`/profesionales/${idProfesional}.json`);
                            this.firmaFicha = data?.firma || "";
                        } catch (error) {
                            this.firmaFicha = "";
                        }
                    }
                }
            } catch (error) {
                this.mensaje = "No se pudo abrir el registro.";
            } finally {
                this.cargandoFicha = false;
                if (imprimir) {
                    await this.$nextTick();
                    this.descargarPdf();
                }
            }
        },
        elegirPestana(id) {
            this.pestana = id;
            this.$nextTick(() => this.actualizarPestanas());
            if (id === "dia") {
                this.cargarDia();
            }
        },
        actualizarPestanas() {
            const tabs = this.$refs.tablist?.querySelectorAll("button") || [];
            tabs.forEach((tab) => {
                const seleccionada = tab.id === (this.pestana === "dia" ? "hc-tab-dia" : "hc-tab-buscar");
                tab.ariaSelected = seleccionada ? "true" : "false";
                tab.toggleAttribute("focusgroupstart", seleccionada);
            });
            const activa = document.getElementById(this.pestana === "dia" ? "hc-tab-dia" : "hc-tab-buscar");
            activa?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
        },
        async cargarDia() {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(this.fechaDia)) {
                return;
            }
            const fecha = this.fechaDia;
            this.cargandoDia = true;
            this.mensajeDia = "";
            try {
                const [citasRes, historiasRes, profRes, pacRes] = await Promise.all([
                    localApi.get("/citas.json"),
                    localApi.get("/hc_cabeceras.json"),
                    localApi.get("/profesionales.json"),
                    localApi.get("/pacientes.json"),
                ]);
                const filasDe = (mapa) => Object.values(mapa || {});
                const misma = (valor) => String(valor || "").slice(0, 10) === fecha;
                const citas = filasDe(citasRes.data).filter((cita) => misma(cita.fecha));
                const historias = filasDe(historiasRes.data).filter((historia) => misma(historia.fecha));
                const profesionales = {};
                filasDe(profRes.data).forEach((profesional) => {
                    profesionales[profesional.id] = profesional;
                });
                const pacientes = {};
                filasDe(pacRes.data).forEach((paciente) => {
                    pacientes[paciente.numdoc] = paciente;
                });
                const mismoDocumento = (a, b) => {
                    const x = String(a || "");
                    const y = String(b || "");
                    if (!x || !y) {
                        return false;
                    }
                    if (x === y) {
                        return true;
                    }
                    return ["CC", "TI", "CE", "PA"].some((tipo) => x === `${tipo}${y}` || y === `${tipo}${x}`);
                };
                const pacienteDe = (numdoc) => pacientes[numdoc] || Object.values(pacientes).find((paciente) => mismoDocumento(paciente.numdoc, numdoc)) || null;
                const usadas = new Set();
                const historiaPara = (numdoc, idprofesional) => {
                    const candidatas = historias.filter((historia) => mismoDocumento(historia.idpaciente, numdoc));
                    return candidatas.find((historia) => String(historia.idprofesional) === String(idprofesional)) || candidatas[0] || null;
                };
                const filas = [];
                const armar = (cita, historia) => {
                    const numdoc = cita?.numdoc || historia?.idpaciente || "";
                    const paciente = pacienteDe(numdoc) || {
                        numdoc,
                        name1: cita?.paciente || "",
                        celular: cita?.telpaciente || "",
                    };
                    const ficha = this.fichaProfesional(historia, profesionales) || profesionales[cita?.idprofesional] || null;
                    const profesional = this.nombrePersona(ficha) || "Sin profesional";
                    const registro = historia
                        ? {
                            ...historia,
                            id: historia.id || historia.idHC,
                            profesional,
                            profesionalDatos: ficha,
                        }
                        : null;
                    if (registro) {
                        usadas.add(registro.id);
                    }
                    return {
                        clave: cita?.id || registro?.id,
                        idprofesional: String(cita?.idprofesional || historia?.idprofesional || ""),
                        paciente,
                        nombre: this.nombrePersona(paciente) || cita?.paciente || "Sin nombre",
                        documento: paciente?.numdoc || cita?.numdoc || "Sin documento",
                        telefono: paciente?.celular || cita?.telpaciente || "Sin teléfono",
                        nacimiento: paciente?.fnacimiento || "",
                        profesional,
                        cita,
                        registro,
                        diagnostico: registro ? "Sin diagnóstico" : "Sin historia clínica",
                    };
                };
                citas
                    .sort((a, b) => String(a.hora || "").localeCompare(String(b.hora || "")))
                    .forEach((cita) => filas.push(armar(cita, historiaPara(cita.numdoc, cita.idprofesional))));
                historias.forEach((historia) => {
                    if (!usadas.has(historia.id || historia.idHC)) {
                        filas.push(armar(null, historia));
                    }
                });
                const propias = this.esProfesional ? filas.filter((fila) => this.esAtencionPropia(fila)) : filas.slice();
                filas.length = 0;
                filas.push(...propias);
                await Promise.all(filas.map(async (fila) => {
                    if (!fila.registro) {
                        return;
                    }
                    try {
                        const { data } = await localApi.get(`/hc11_diagnosticos/${fila.registro.id}.json`);
                        fila.diagnostico = resumenDiagnostico(data);
                        fila.registro.diagnostico = fila.diagnostico;
                    } catch (error) {
                        fila.diagnostico = "Sin diagnóstico";
                    }
                }));
                if (this.fechaDia === fecha) {
                    this.atendidos = filas;
                }
            } catch (error) {
                this.mensajeDia = "No se pudo cargar el listado del día.";
                this.atendidos = [];
            } finally {
                this.cargandoDia = false;
            }
        },
        cablearDialog() {
            const dialog = this.$refs.hcDialog;
            if (!dialog || this.dialogListo || "closedBy" in HTMLDialogElement.prototype) {
                this.dialogListo = true;
                return;
            }
            this.dialogListo = true;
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
        nombreArchivoHc() {
            const paciente = this.pacienteFicha || this.pacienteActual;
            const partes = [paciente?.name1, paciente?.name2, paciente?.apell1, paciente?.apell2]
                .map((parte) => String(parte || "").trim())
                .filter(Boolean);
            const crudo = partes.length
                ? partes.join("")
                : [paciente?.nombre, paciente?.apellido].map((parte) => String(parte || "").trim()).filter(Boolean).join("");
            const pegado = crudo.replace(/[\\/:*?"<>|\s]/g, "") || "paciente";
            const fecha = String(this.registroAbierto?.fecha || "").slice(0, 10).replace(/[^\d-]/g, "") || "sin-fecha";
            return `hc_${pegado}_${fecha}`;
        },
        descargarPdf() {
            const ficha = this.$refs.ficha;
            if (!ficha || this.cargandoFicha) {
                return;
            }
            const copia = ficha.cloneNode(true);
            copia.classList.add("hc-ficha-impresa");
            document.body.appendChild(copia);
            const titulo = document.title;
            document.title = this.nombreArchivoHc();
            const quitar = () => {
                copia.remove();
                document.title = titulo;
                window.removeEventListener("afterprint", quitar);
            };
            window.addEventListener("afterprint", quitar);
            window.print();
        },
    },
    created() {
        if (this.esProfesional) {
            this.pestana = "dia";
        }
    },
    mounted() {
        if (!Object.hasOwn(HTMLElement.prototype, "focusGroup")) {
            import("@microsoft/focusgroup-polyfill").then(({ polyfill }) => polyfill());
        }
        this.actualizarPestanas();
        if (this.esProfesional) {
            this.cargarDia();
        }
    },
    computed: {
        ...mapState("Agendas", ["datapaciente", "existepaciente"]),
        ...mapState("Auth", ["DataEmpresa"]),
        pacienteActual() {
            return this.datapaciente[0] || null;
        },
        perfilSesion() {
            return getCachedUserProfile() || {};
        },
        esProfesional() {
            return this.perfilSesion.rol === "profesional";
        },
        idSesion() {
            return this.perfilSesion.uid || this.perfilSesion.id || "";
        },
        tituloMes() {
            return `${MESES[this.mesNumero - 1] || ""} ${this.mesAnio}`;
        },
        totalPacientesDia() {
            return new Set(this.atendidos.map((fila) => fila.documento || fila.clave)).size;
        },
        resumenProfesionales() {
            const grupos = new Map();
            this.atendidos.forEach((fila) => {
                const id = fila.idprofesional || "sin-profesional";
                if (!grupos.has(id)) {
                    grupos.set(id, {
                        id,
                        nombre: fila.profesional || "Sin profesional",
                        pacientes: new Set(),
                    });
                }
                grupos.get(id).pacientes.add(fila.documento || fila.clave);
            });
            return [...grupos.values()]
                .map((grupo) => ({ id: grupo.id, nombre: grupo.nombre, cantidad: grupo.pacientes.size }))
                .sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"));
        },
        diasCalendario() {
            const primero = fechaIso(this.mesAnio, this.mesNumero, 1);
            const inicio = sumarDias(primero, 1 - diaSemana(primero));
            const hoy = isoHoy();
            return Array.from({ length: 42 }, (_, indice) => {
                const fecha = sumarDias(inicio, indice);
                const iso = isoDe(fecha);
                return {
                    iso,
                    day: fecha.day,
                    fuera: fecha.month !== this.mesNumero,
                    hoy: iso === hoy,
                    etiqueta: fechaTexto(iso) || iso,
                };
            });
        },
        empresaActual() {
            return this.DataEmpresa?.[0] || null;
        },
        disclaimer() {
            return textoDisclaimer(this.empresaActual?.disclaimer);
        },
        fechaEmision() {
            const hoy = hoyPlano();
            const iso = `${hoy.year}-${String(hoy.month).padStart(2, "0")}-${String(hoy.day).padStart(2, "0")}`;
            return fechaTexto(iso);
        },
    },
    watch: {
        pacienteActual: {
            immediate: true,
            handler(paciente) {
                this.fechaNacimiento = String(paciente?.fnacimiento || "").slice(0, 10);
            },
        },
    },
};
</script>

<template>
<div class="hc-buscar">
    <div class="container mt-3" id="panelbusqueda">
        <h1>Historia clínica</h1>

        <div class="hc-pestanas">
            <div class="hc-tablist" ref="tablist" focusgroup="tablist nomemory" aria-label="Vistas de historia clínica">
                <button v-if="!esProfesional" type="button" id="hc-tab-buscar" aria-selected="true" focusgroupstart @click="elegirPestana('buscar')">Buscar paciente</button>
                <button type="button" id="hc-tab-dia" :aria-selected="esProfesional ? 'true' : 'false'" :focusgroupstart="esProfesional || undefined" @click="elegirPestana('dia')">Atendidos</button>
            </div>

            <div v-if="!esProfesional" role="tabpanel" id="hc-panel-buscar" aria-labelledby="hc-tab-buscar" :hidden="pestana === 'buscar' ? false : 'until-found'" @beforematch="elegirPestana('buscar')">
                <div class="hc-panel">
        <p v-if="mensaje" class="hc-aviso">{{ mensaje }}</p>

        <div v-if="existepaciente === ''">
            <p>Ingrese la identificación del paciente a consultar</p>
            <form class="row g-2" @submit.prevent="BTN_Buscar_paciente(B_tipodoc, B_numdoc)">
                <div class="col-12 col-md-3">
                    <label class="form-label" for="hc-tipo-doc">Tipo de documento</label>
                    <select class="form-select" id="hc-tipo-doc" v-model="B_tipodoc" required>
                        <option value="">Seleccione</option>
                        <option value="CC">CC</option>
                        <option value="TI">TI</option>
                        <option value="CE">CE</option>
                        <option value="PA">PAS</option>
                    </select>
                </div>
                <div class="col-12 col-md-6">
                    <label class="form-label" for="text_numdoc">Número de documento</label>
                    <input class="form-control" id="text_numdoc" inputmode="numeric" placeholder="Número" v-model="B_numdoc" required>
                </div>
                <div class="col-12 col-md-3 d-flex align-items-end">
                    <button class="btn btn-success" type="submit" :disabled="!B_tipodoc || !B_numdoc">Buscar</button>
                </div>
            </form>
        </div>

        <section v-if="pacienteActual" class="hc-paciente" aria-labelledby="hc-paciente-titulo">
            <div class="hc-paciente-cabeza">
                <h2 id="hc-paciente-titulo">Datos del paciente</h2>
                <button type="button" class="btn btn-outline-secondary btn-sm" @click="otraBusqueda">Buscar otro</button>
            </div>
            <dl>
                <div>
                    <dt>Nombre</dt>
                    <dd>{{ nombrePaciente(pacienteActual) }}</dd>
                </div>
                <div>
                    <dt>Documento</dt>
                    <dd>{{ pacienteActual.numdoc }}</dd>
                </div>
                <div>
                    <dt>Fecha de nacimiento</dt>
                    <dd>{{ fechaTexto(pacienteActual.fnacimiento) || "Sin fecha" }}</dd>
                </div>
                <div>
                    <dt>Edad</dt>
                    <dd>{{ edadTexto(pacienteActual.fnacimiento) || "Sin fecha de nacimiento" }}</dd>
                </div>
            </dl>
            <form class="hc-nacimiento" @submit.prevent="guardarNacimiento">
                <label for="hc-fnacimiento">Completar fecha de nacimiento</label>
                <input id="hc-fnacimiento" name="bday" type="date" autocomplete="bday" v-model="fechaNacimiento" required>
                <button class="btn btn-success btn-sm" type="submit" :disabled="guardandoNacimiento || !fechaNacimiento">Guardar</button>
            </form>
            <router-link class="btn btn-warning btn-sm" :to="{ name: 'hc', params: { idpaciente: pacienteActual.numdoc, idprofesional: idProfesionalInicial(), idips: '1', tipoC: 'consulta' } }">
                + Adicionar
            </router-link>
        </section>

        <div id="register" v-if="existepaciente === 2">
            <h2 class="text-center">Paciente no encontrado</h2>
            <Registro :tipo-inicial="B_tipodoc" :numero-inicial="B_numdoc" />
        </div>

        <div v-if="pacienteActual">
            <p v-if="cargandoRegistros">Cargando registros…</p>
            <p v-else-if="!registros.length">Este paciente no tiene historias clínicas.</p>
            <div v-else class="hc-lista-marco" tabindex="0" role="region" aria-labelledby="hc-registros-titulo">
                <table class="hc-lista hc-lista-registros">
                    <caption id="hc-registros-titulo">Registros del paciente</caption>
                    <thead>
                        <tr>
                            <th scope="col">Fecha consulta</th>
                            <th scope="col">Diagnóstico</th>
                            <th scope="col">Tipo consulta</th>
                            <th scope="col">Profesional</th>
                            <th scope="col">Opc</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="registro in registros" :key="registro.id">
                            <th scope="row">{{ fechaTexto(registro.fecha) || "Sin fecha" }}</th>
                            <td>{{ registro.diagnostico }}</td>
                            <td>{{ registro.tipoC || "Sin tipo" }}</td>
                            <td>{{ registro.profesional }}</td>
                            <td>
                                <div class="hc-lista-opciones">
                                    <button type="button" class="btn btn-sm btn-danger" @click="verRegistro(registro, pacienteActual)">Ver</button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
                </div>
            </div>

            <div role="tabpanel" id="hc-panel-dia" aria-labelledby="hc-tab-dia" :hidden="pestana === 'dia' ? false : 'until-found'" @beforematch="elegirPestana('dia')">
                <div class="hc-panel">
                    <div class="hc-dia-cabeza">
                    <div class="hc-calendario">
                        <div class="hc-cal-nav">
                            <button type="button" aria-label="Mes anterior" @click="moverMes(-1)">‹</button>
                            <p id="hc-cal-titulo">{{ tituloMes }}</p>
                            <button type="button" aria-label="Mes siguiente" @click="moverMes(1)">›</button>
                        </div>
                        <div class="hc-cal-semana" aria-hidden="true">
                            <span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span>
                        </div>
                        <div class="hc-cal-dias" role="group" aria-labelledby="hc-cal-titulo">
                            <button
                                v-for="dia in diasCalendario"
                                :key="dia.iso"
                                type="button"
                                :aria-pressed="dia.iso === fechaDia ? 'true' : 'false'"
                                :aria-current="dia.hoy ? 'date' : undefined"
                                :aria-label="dia.etiqueta"
                                :data-fuera="dia.fuera ? 'true' : undefined"
                                @click="elegirDia(dia.iso)"
                            >{{ dia.day }}</button>
                        </div>
                    </div>
                    <article v-if="esProfesional" class="hc-resumen-dia hc-resumen-propio">
                        <p class="hc-resumen-numero">{{ cargandoDia ? "…" : totalPacientesDia }}</p>
                        <p>pacientes atendidos</p>
                    </article>
                    <article v-else class="hc-resumen-dia">
                        <h2>Profesionales</h2>
                        <ul v-if="!cargandoDia && resumenProfesionales.length">
                            <li v-for="item in resumenProfesionales" :key="item.id">
                                <span>{{ item.nombre }}</span>
                                <span>{{ item.cantidad }}</span>
                            </li>
                        </ul>
                        <p v-else-if="!cargandoDia">Nadie atendió pacientes este día.</p>
                    </article>
                    </div>
                    <p v-if="esProfesional">Solo ves las atenciones registradas a tu nombre.</p>
                    <p v-else>Se muestran todas las atenciones del día, incluidas las consultas.</p>
                    <p v-if="mensajeDia" class="hc-aviso">{{ mensajeDia }}</p>
                    <p v-if="cargandoDia">Cargando pacientes del día…</p>
                    <p v-else-if="!atendidos.length">No hay pacientes atendidos en esta fecha.</p>
                    <div v-else class="hc-lista-marco" tabindex="0" role="region" aria-labelledby="hc-dia-caption">
                        <table class="hc-lista hc-lista-dia">
                            <caption id="hc-dia-caption">Pacientes atendidos el {{ fechaTexto(fechaDia) }}</caption>
                            <thead>
                                <tr>
                                    <th scope="col">Paciente</th>
                                    <th scope="col">Profesional</th>
                                    <th scope="col">Cita</th>
                                    <th scope="col">Historia clínica</th>
                                    <th scope="col">Opciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="fila in atendidos" :key="fila.clave">
                                    <th scope="row">
                                        {{ fila.nombre }}
                                        <span class="hc-lista-detalle">{{ [fila.documento, fila.telefono, nacimientoTexto(fila.nacimiento)].filter(Boolean).join(" · ") }}</span>
                                    </th>
                                    <td>{{ fila.profesional }}</td>
                                    <td>
                                        <template v-if="fila.cita">
                                            {{ fila.cita.hora || "Sin hora" }} · {{ fila.cita.tipo || "Sin tipo" }} · {{ estadoCita(fila.cita.estado) }}
                                        </template>
                                        <template v-else>Sin cita registrada</template>
                                    </td>
                                    <td>{{ fila.diagnostico }}</td>
                                    <td>
                                        <div class="hc-lista-opciones">
                                            <button type="button" class="btn btn-sm btn-danger" :disabled="!fila.registro" @click="verRegistro(fila.registro, fila.paciente)">Ver</button>
                                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!fila.registro" @click="verRegistro(fila.registro, fila.paciente, true)">PDF</button>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <dialog ref="hcDialog" class="hc-lectura" closedby="any" aria-labelledby="hc-lectura-titulo">
        <div ref="ficha" class="hc-ficha" v-if="registroAbierto">
            <header class="hc-membrete">
                <div class="hc-membrete-fila">
                    <div class="hc-membrete-bloque hc-membrete-logo">
                        <img v-if="empresaActual?.logo" :src="empresaActual.logo" :alt="`Logo de ${empresaActual.nombre}`">
                    </div>
                    <div class="hc-membrete-bloque">
                        <p class="hc-ips-nombre">{{ empresaActual?.nombre }}</p>
                    </div>
                    <div class="hc-membrete-bloque">
                        <p class="hc-membrete-etiqueta">Profesional</p>
                        <p>{{ registroAbierto.profesional }}</p>
                        <p>{{ registroAbierto.profesionalDatos?.tipo || registroAbierto.tipoC || "Sin profesión" }}</p>
                        <p>{{ registroAbierto.profesionalDatos?.doc || registroAbierto.profesionalDatos?.num_documento || "Sin documento" }}</p>
                        <p>{{ registroAbierto.profesionalDatos?.tarjeta_profesional || registroAbierto.profesionalDatos?.reg_medico || "Sin registro" }}</p>
                    </div>
                    <div class="hc-membrete-bloque">
                        <p class="hc-membrete-etiqueta">Paciente</p>
                        <p>{{ nombrePaciente(pacienteFicha) || "Sin paciente" }}</p>
                        <p>{{ pacienteFicha?.numdoc || "Sin documento" }}</p>
                        <p>{{ nacimientoTexto(pacienteFicha?.fnacimiento) }}</p>
                    </div>
                </div>
            </header>
            <h1 id="hc-lectura-titulo">Historia clínica</h1>
            <p class="hc-ficha-fecha">Consulta {{ fechaTexto(registroAbierto.fecha) || "sin fecha" }} · {{ registroAbierto.tipoC || "Sin tipo" }} · Emitido {{ fechaEmision }} · Imprime {{ nombreQuienImprime() }}</p>
            <p v-if="cargandoFicha">Cargando el registro…</p>
            <section v-for="modulo in modulos" :key="modulo.titulo" class="hc-modulo">
                <h2 class="hc-seccion" :class="'hc-seccion-' + modulo.icono">{{ modulo.titulo }}</h2>
                <HcValor v-if="tieneDatos(modulo.datos)" :valor="modulo.datos" />
                <p v-else-if="!cargandoFicha">Sin información registrada.</p>
            </section>
            <footer class="hc-cierre">
                <article class="hc-entrega" lang="es">
                    <div class="hc-entrega-fila">
                        <div class="hc-entrega-texto">
                            <h2>{{ disclaimer.titulo }}</h2>
                            <h3>Qué es</h3>
                            <p>{{ disclaimer.queEs }}</p>
                            <h3>Por qué importa</h3>
                            <p>{{ disclaimer.importancia }}</p>
                            <h3>Uso al recibirla</h3>
                            <p>{{ disclaimer.uso }}</p>
                        </div>
                        <aside class="hc-entrega-firma" aria-label="Firma del profesional">
                            <p class="hc-entrega-etiqueta">Firma del profesional</p>
                            <img v-if="firmaFicha" :src="firmaFicha" :alt="`Firma de ${registroAbierto.profesional}`">
                            <p v-else class="hc-entrega-vacia">Sin firma registrada</p>
                            <p class="hc-cierre-nombre">{{ registroAbierto.profesional }}</p>
                            <p>{{ registroAbierto.profesionalDatos?.tipo || registroAbierto.tipoC || "Profesional" }}</p>
                            <p>Reg. {{ registroAbierto.profesionalDatos?.tarjeta_profesional || registroAbierto.profesionalDatos?.reg_medico || "Sin registro" }}</p>
                        </aside>
                    </div>
                </article>
            </footer>
        </div>
        <form method="dialog" class="hc-acciones">
            <button type="button" @click="descargarPdf" :disabled="cargandoFicha">Descargar PDF</button>
            <button type="submit" autofocus>Cerrar</button>
        </form>
    </dialog>
</div>
</template>

<style src="./hc-iconos.css"></style>
<style>
@property --fade-start {
    syntax: "<length>";
    inherits: false;
    initial-value: 0px;
}

@property --fade-end {
    syntax: "<length>";
    inherits: false;
    initial-value: 0px;
}

.hc-buscar,
.hc-lectura,
.hc-ficha,
.hc-ficha-impresa {
    font-family: var(--fuente-ui);
}

.hc-buscar {
    padding-bottom: 3.2rem;
}

.hc-tablist {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    scroll-snap-type: inline proximity;
    scroll-padding-inline: 2rem;
    --fade-size: 2rem;
    --fade-dir: right;
    --fade-start-pos: 0;
    --fade-end-pos: 100%;
    mask:
        linear-gradient(black, black) no-clip subtract,
        linear-gradient(to var(--fade-dir), black, transparent) var(--fade-start-pos) 0 / var(--fade-start) 100% no-repeat no-clip,
        linear-gradient(to var(--fade-dir), transparent, black) var(--fade-end-pos) 0 / var(--fade-end) 100% no-repeat no-clip;
    animation: reveal-fade-start linear both, hide-fade-end linear both;
    animation-timeline: scroll(self inline);
    animation-range: 0 var(--fade-size), calc(100% - var(--fade-size)) 100%;
    border-bottom: 1px solid color-mix(in srgb, var(--color-primario) 25%, transparent);
}

.hc-tablist:dir(rtl) {
    --fade-dir: left;
    --fade-start-pos: 100%;
    --fade-end-pos: 0;
}

.hc-tablist button {
    position: relative;
    flex: none;
    scroll-snap-align: start;
    border: 0;
    background: transparent;
    color: var(--color-texto);
    font: inherit;
    font-weight: 700;
    padding: 0.65rem 0.95rem;
    cursor: pointer;
}

.hc-tablist button[aria-selected="true"] {
    color: var(--color-primario);
}

.hc-tablist button[aria-selected="true"]::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    border-block-end: 3px solid var(--color-primario);
}

@keyframes reveal-fade-start {
    to {
        --fade-start: var(--fade-size);
    }
}

@keyframes hide-fade-end {
    from {
        --fade-end: var(--fade-size);
    }
}

.hc-panel {
    padding-top: 1rem;
}

.hc-dia-cabeza {
    container: hc-dia / inline-size;
    display: grid;
    grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
    align-items: stretch;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
}

.hc-calendario {
    display: grid;
    gap: 0.25rem;
    min-inline-size: 0;
    font-size: 0.78rem;
}

.hc-resumen-dia {
    min-inline-size: 0;
    margin: 0;
    padding: 0.55rem 0.7rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, transparent);
    border-radius: 0.7rem;
    background: color-mix(in srgb, var(--color-superficie) 88%, white);
}

.hc-resumen-propio {
    display: grid;
    align-content: center;
    justify-items: center;
    min-inline-size: 0;
    text-align: center;
}

.hc-resumen-numero {
    margin: 0;
    color: var(--color-primario);
    font-size: 2.75rem;
    font-weight: 800;
    line-height: 1;
}

.hc-resumen-propio p:last-child {
    margin: 0.25rem 0 0;
    font-size: 0.75rem;
}

.hc-buscar .hc-resumen-dia h2 {
    margin: 0 0 0.4rem;
    font-size: 0.95rem !important;
}

.hc-resumen-dia ul {
    display: grid;
    gap: 0.35rem;
    margin: 0;
    padding: 0;
    list-style: none;
}

.hc-resumen-dia li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
}

.hc-resumen-dia li span:first-child {
    min-inline-size: 0;
    overflow-wrap: anywhere;
}

.hc-resumen-dia li span:last-child {
    color: var(--color-primario);
    font-size: 1.15rem;
    font-weight: 800;
}

.hc-resumen-dia > p {
    margin: 0;
}

.hc-cal-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
}

.hc-cal-nav p {
    margin: 0;
    font-weight: 800;
    text-transform: capitalize;
}

.hc-cal-nav button,
.hc-cal-dias button {
    border: 0;
    border-radius: 0.4rem;
    background: color-mix(in srgb, var(--color-primario) 10%, white);
    color: var(--color-texto);
    font: inherit;
    cursor: pointer;
}

.hc-cal-nav button {
    min-inline-size: 1.6rem;
    min-block-size: 1.6rem;
    font-size: 1rem;
}

.hc-cal-semana,
.hc-cal-dias {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.12rem;
}

.hc-cal-semana {
    font-size: 0.68rem;
    font-weight: 700;
    text-align: center;
}

.hc-cal-dias button {
    min-block-size: 1.6rem;
    padding: 0;
}

.hc-cal-dias button[data-fuera="true"] {
    opacity: 0.45;
}

.hc-cal-dias button[aria-current="date"] {
    text-decoration: underline;
    text-underline-offset: 0.15rem;
}

.hc-cal-dias button[aria-pressed="true"] {
    outline: 2px solid var(--color-primario);
    outline-offset: 1px;
    font-weight: 800;
    background: color-mix(in srgb, var(--color-primario) 28%, white);
}

.hc-lista-marco {
    overflow: auto;
    max-inline-size: 100%;
    max-block-size: min(32rem, 70dvh);
    container: hc-lista / inline-size;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
    border-radius: 0.75rem;
    background: #fff;
}

.hc-lista {
    inline-size: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 0.85rem;
    background: #fff;
}

.hc-lista-registros {
    --hc-c2: "Diagnóstico";
    --hc-c3: "Tipo consulta";
    --hc-c4: "Profesional";
    --hc-c5: "Opc";
}

.hc-lista-dia {
    --hc-c2: "Profesional";
    --hc-c3: "Cita";
    --hc-c4: "Historia clínica";
    --hc-c5: "Opciones";
}

.hc-lista caption {
    caption-side: top;
    padding: 0.55rem 0.75rem;
    text-align: start;
    font-weight: 700;
    color: var(--color-titulo, var(--color-primario));
    background: #fff;
}

.hc-buscar .hc-lista :is(th, td) {
    padding: 0.45rem 0.7rem;
    text-align: start;
    vertical-align: middle;
    border-block-end: 1px solid color-mix(in srgb, var(--color-texto) 10%, white);
    background: #fff;
}

.hc-buscar .hc-lista thead th {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
    background: color-mix(in srgb, var(--color-primario) 14%, white);
    color: var(--color-texto);
    font-weight: 700;
    white-space: nowrap;
}

.hc-buscar .hc-lista tbody th {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    font-weight: 700;
}

.hc-lista-detalle {
    display: block;
    margin-top: 0.1rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: color-mix(in srgb, var(--color-texto) 70%, white);
}

.hc-lista-opciones {
    display: inline-flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 0.3rem;
    inline-size: max-content;
    max-inline-size: 100%;
}

.hc-buscar .hc-lista tbody tr:hover :is(th, td) {
    background: color-mix(in srgb, var(--color-acento) 16%, white);
}

.hc-lista .btn {
    position: static;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    inline-size: auto;
    min-inline-size: 2.4rem;
    min-block-size: 1.7rem;
    padding: 0.1rem 0.5rem;
    border-radius: 0.35rem;
    font-size: 0.78rem;
    line-height: 1.2;
    box-shadow: none;
}

.hc-lista .btn-danger {
    background: var(--color-primario);
    border: 1px solid var(--color-primario);
    color: #fff;
    color: contrast-color(var(--color-primario));
}

.hc-lista .btn-outline-secondary {
    background: #fff;
    border: 1px solid color-mix(in srgb, var(--color-primario) 45%, white);
    color: var(--color-primario);
}

.hc-lista .btn:disabled {
    opacity: 0.55;
}

@container hc-lista (inline-size < 42rem) {
    .hc-lista,
    .hc-lista thead,
    .hc-lista tbody,
    .hc-lista tr,
    .hc-lista th,
    .hc-lista td {
        display: block;
    }

    .hc-lista thead {
        display: none;
    }

    .hc-lista tr {
        margin: 0.55rem;
        border: 1px solid color-mix(in srgb, var(--color-primario) 18%, white);
        border-radius: 0.55rem;
    }

    .hc-buscar .hc-lista tbody th {
        position: sticky;
        inset-block-start: 0;
        inset-inline-start: auto;
        z-index: 2;
        background: color-mix(in srgb, var(--color-primario) 12%, white);
    }

    .hc-buscar .hc-lista td::before {
        display: block;
        margin-block-end: 0.1rem;
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--color-primario);
    }

    .hc-lista td:nth-child(2)::before { content: var(--hc-c2); }
    .hc-lista td:nth-child(3)::before { content: var(--hc-c3); }
    .hc-lista td:nth-child(4)::before { content: var(--hc-c4); }
    .hc-lista td:nth-child(5)::before { content: var(--hc-c5); }

    .hc-lista-opciones {
        display: inline-flex;
        inline-size: auto;
    }
}

@container hc-dia (inline-size < 36rem) {
    .hc-calendario {
        font-size: 0.68rem;
    }

    .hc-resumen-numero {
        font-size: 1.6rem;
    }

    .hc-buscar .hc-resumen-dia h2 {
        font-size: 0.8rem !important;
    }
}

.hc-buscar h1,
.hc-buscar h2 {
    color: var(--color-primario);
}

.hc-aviso {
    color: var(--color-primario);
    font-weight: 700;
}

.hc-paciente,
.hc-modulo {
    margin-top: 0.2rem;
    padding: 0.28rem 0.4rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 18%, transparent);
    border-radius: 0.7rem;
    background: color-mix(in srgb, var(--color-superficie) 88%, white);
    container-type: inline-size;
}

.hc-paciente-cabeza,
.hc-acciones,
.hc-nacimiento {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    align-items: center;
}

.hc-nacimiento {
    justify-content: flex-start;
    flex-wrap: wrap;
    margin-top: 0.8rem;
}

.hc-nacimiento label {
    font-weight: 700;
}

.hc-membrete,
.hc-buscar .hc-modulo h2 {
    background: var(--color-primario);
    color: #fff;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
}

.hc-membrete {
    container: membrete / inline-size;
    margin-bottom: 0.2rem;
    padding: 0.15rem 0.28rem;
    border-radius: 0.4rem;
    font-weight: 500;
}

.hc-membrete-fila {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: stretch;
}

.hc-membrete-bloque {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.02rem;
    min-inline-size: 0;
    padding: 0.04rem 0.28rem;
    text-align: center;
}

.hc-membrete-bloque + .hc-membrete-bloque {
    border-inline-start: 1px solid color-mix(in srgb, white 78%, transparent);
}

.hc-membrete-bloque p,
.hc-ficha-fecha {
    margin: 0;
    overflow-wrap: break-word;
}

.hc-membrete-etiqueta {
    font-size: 0.56rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
}

.hc-membrete img {
    flex: none;
    width: min(4.2rem, 100%);
    height: auto;
    margin: 0.08rem;
    padding: 0.06rem;
    border-radius: 0.4rem;
    background: #fff;
}

@container membrete (inline-size < 44rem) {
    .hc-membrete-fila {
        grid-template-columns: 1fr 1fr;
    }

    .hc-membrete-bloque,
    .hc-membrete-bloque + .hc-membrete-bloque {
        border: 0;
        padding: 0.12rem 0.28rem;
    }
}

.hc-membrete p,
.hc-ips-nombre {
    margin: 0;
}

.hc-ips-nombre {
    font-weight: 600;
    letter-spacing: 0.01em;
}

.hc-paciente dl,
.hc-ficha-paciente {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.08rem 0.7rem;
    margin: 0;
}

.hc-paciente dl > div,
.hc-ficha-paciente > div {
    display: flex;
    gap: 0.35rem;
    align-items: baseline;
}

.hc-valor dl {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.05rem 0.6rem;
    margin: 0;
}

.hc-valor dl > div {
    display: flex;
    gap: 0.3rem;
    align-items: baseline;
    max-width: 100%;
}

.hc-valor dl > div.hc-ancho {
    flex-basis: 100%;
}

.hc-paciente dt,
.hc-ficha-paciente dt,
.hc-valor dt {
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-primario);
}

.hc-paciente dd,
.hc-ficha-paciente dd,
.hc-valor dd,
.hc-valor p {
    margin: 0;
}

.hc-valor ol {
    margin: 0;
    padding-left: 1.2rem;
}

.hc-diag {
    margin: 0;
}

.hc-diag img {
    display: block;
    width: auto;
    max-width: min(100%, 18rem);
    height: auto;
}

.hc-diag figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.6rem;
    margin-top: 0.25rem;
    font-size: 0.75rem;
}

.hc-diag figcaption span:first-child {
    font-weight: 700;
}

.hc-mapas {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem 1rem;
}

.hc-mapa {
    position: relative;
    width: max-content;
    max-width: 100%;
}

.hc-mapa img {
    height: 10.5rem;
    width: auto;
    max-width: 100%;
}

.hc-marca {
    position: absolute;
    transform: translate(-50%, -50%);
    min-width: 1.15rem;
    height: 1.15rem;
    padding: 0 0.12rem;
    border: 2px solid #1a1a1a;
    border-radius: 999px;
    display: grid;
    place-items: center;
    color: #111;
    font-size: 0.62rem;
    font-weight: 800;
    line-height: 1;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
}

.hc-mapas figcaption {
    font-size: 0.68rem;
    font-weight: 700;
}

.hc-mapas ul {
    margin: 0.1rem 0 0;
    padding-left: 1rem;
    font-size: 0.75rem;
}

.hc-escala meter {
    width: min(100%, 16rem);
    height: 0.7rem;
}

.hc-escala ol {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem;
    margin: 0.25rem 0 0;
    padding: 0;
    list-style: none;
}

.hc-escala li {
    width: 1.35rem;
    border-radius: 0.25rem;
    background: color-mix(in srgb, var(--color-primario) 14%, white);
    font-size: 0.72rem;
    text-align: center;
}

.hc-escala li.activa {
    background: var(--color-primario);
    color: #fff;
    font-weight: 800;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
}

@container (max-width: 24rem) {
    .hc-mapa img {
        height: 8.5rem;
    }
}

.hc-lectura {
    inline-size: min(72rem, calc(100dvw - 2rem));
    max-block-size: min(90dvh, 56rem);
    margin: auto;
    padding: 0.65rem 0.7rem 0.5rem;
    border: 0;
    border-radius: 1.15rem;
    background: color-mix(in srgb, var(--color-superficie) 94%, white);
    color: var(--color-texto);
    box-shadow: 0 24px 60px rgb(0 0 0 / 0.28);
}

.hc-lectura[open] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.hc-lectura:modal {
    overscroll-behavior: contain;
}

.hc-lectura::backdrop {
    background-color: rgb(0 0 0 / 0.45);
    overflow: hidden;
    overscroll-behavior: contain;
}

.hc-ficha {
    flex: 1 1 auto;
    min-block-size: 0;
    overflow: auto;
    font-size: 0.88rem;
}

.hc-ficha h1 {
    margin: 0 0 0.05rem;
    font-size: 1.15rem !important;
}

.hc-ficha-fecha {
    margin: 0 0 0.15rem;
    font-size: 0.8rem;
}

.hc-ficha .hc-membrete {
    font-size: 0.68rem;
    font-weight: 500;
}

.hc-buscar .hc-modulo h2 {
    margin: 0 0 0.15rem;
    padding: 0.08rem 0.4rem;
    border-radius: 0.35rem;
    font-size: 0.92rem !important;
}

.hc-modulo .hc-valor dl > div.hc-ancho:not(:last-child),
.hc-modulo .hc-valor ol > li:has(dl, figure, .hc-mapas, .hc-diag):not(:last-child) {
    margin-block-end: 0.12rem;
    padding-block-end: 0.12rem;
    border-block-end: 1px solid color-mix(in srgb, var(--color-primario) 28%, transparent);
}

.hc-modulo + .hc-modulo {
    margin-top: 0.18rem;
}

.hc-cierre {
    margin-top: 0.45rem;
}

.hc-entrega {
    container: hc-entrega / inline-size;
    padding: 0.4rem 0.5rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 28%, transparent);
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--color-superficie) 88%, white);
}

.hc-entrega-fila {
    display: grid;
    grid-template-columns: minmax(0, 65ch) minmax(11rem, 16rem);
    justify-content: space-between;
    align-items: end;
    gap: 0.4rem 0.7rem;
}

.hc-entrega-texto {
    min-inline-size: 0;
    max-inline-size: 65ch;
}

.hc-entrega h2 {
    margin: 0 0 0.08rem;
    color: var(--color-primario);
    font-size: 0.78rem !important;
    font-weight: 600;
    line-height: 1.3;
    text-wrap: balance;
}

.hc-entrega h3 {
    margin: 0.32rem 0 0.04rem;
    color: var(--color-primario);
    font-size: 0.62rem !important;
    font-weight: 600;
    letter-spacing: 0.03em;
    line-height: 1.3;
    text-transform: uppercase;
    text-wrap: balance;
}

.hc-entrega p {
    margin: 0;
    font-size: 0.68rem;
    line-height: 1.5;
    text-align: start;
    text-wrap: pretty;
    overflow-wrap: break-word;
}

.hc-entrega-firma {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    gap: 0.12rem;
    min-inline-size: 0;
    padding: 0.55rem 0.65rem 0.6rem;
    border: 1px solid color-mix(in srgb, var(--color-primario) 22%, transparent);
    border-radius: 0.55rem;
    background: #fff;
    text-align: center;
    break-inside: avoid;
}

.hc-entrega-etiqueta {
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-primario);
}

.hc-entrega-firma img {
    display: block;
    inline-size: min(12rem, 100%);
    block-size: auto;
    max-block-size: 4.2rem;
    object-fit: contain;
    object-position: center;
    background: #fff;
}

.hc-entrega-vacia {
    display: grid;
    place-items: center;
    inline-size: 100%;
    min-block-size: 3.2rem;
    border: 1px dashed color-mix(in srgb, var(--color-primario) 40%, white);
    border-radius: 0.35rem;
    color: color-mix(in srgb, var(--color-texto) 70%, white);
    font-size: 0.78rem;
}

.hc-entrega-firma p {
    text-align: center;
}

.hc-cierre-nombre {
    font-weight: 800;
}

@container hc-entrega (inline-size < 42rem) {
    .hc-entrega-fila {
        grid-template-columns: minmax(0, 1fr);
        justify-content: stretch;
    }
}

.hc-acciones {
    position: static;
    flex: none;
    justify-content: flex-end;
    margin-top: 0.4rem;
    padding-top: 0.35rem;
    background: color-mix(in srgb, var(--color-superficie) 94%, white);
}

.hc-acciones button {
    border: 0;
    border-radius: 999px;
    padding: 0.48rem 0.95rem;
    background: var(--color-primario);
    color: contrast-color(var(--color-primario));
    font: inherit;
    font-weight: 700;
    cursor: pointer;
}

.hc-acciones button[type="submit"] {
    background: transparent;
    color: var(--color-primario);
    outline: 1px solid var(--color-primario);
}

.hc-acciones button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.hc-ficha-impresa {
    display: none;
}

@media print {
    body * {
        visibility: hidden;
    }

    .hc-ficha-impresa,
    .hc-ficha-impresa * {
        visibility: visible;
    }

    .hc-ficha-impresa {
        display: block;
        position: absolute;
        inset: 0 auto auto 0;
        width: 100%;
        background: white;
        color: black;
        font-family: var(--fuente-ui);
    }

    .hc-ficha-impresa :is(h1, h2, h3, p, th, td, li, span, button, caption, dt, dd) {
        font-family: var(--fuente-ui);
    }

    .hc-ficha-impresa .hc-membrete,
    .hc-ficha-impresa .hc-modulo h2 {
        background: var(--color-primario);
        color: #fff;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
    }
}
</style>
