<script>
import frontal from "@/assets/images/HC_mapa_calor/cuerpohumano_1.jpeg";
import posterior from "@/assets/images/HC_mapa_calor/cuerpohumano_2.jpeg";

const VISTAS = [
    { id: "imagen1", titulo: "Frontal", src: frontal, alt: "Vista frontal del cuerpo", ancho: 392, alto: 403 },
    { id: "imagen2", titulo: "Posterior", src: posterior, alt: "Vista posterior del cuerpo", ancho: 186, alto: 407 },
];

const DOLOR = [
    [0, "Sin dolor"],
    [2, "Poco"],
    [4, "Moderado"],
    [6, "Fuerte"],
    [8, "Muy fuerte"],
    [10, "Insoportable"],
];

const CLAVES_OCULTAS = new Set(["id", "idhc", "idHC", "idpaciente", "idprofesional", "idips", "bd", "name", "imgPrevia", "timestamp"]);

const ETIQUETAS = {
    motivoConsulta: "Motivo de consulta",
    Enfermedad: "Enfermedad actual",
    TratPrevios: "Tratamientos previos",
    MedPrevios: "Medicamentos previos",
    peso: "Peso",
    talla: "Talla",
    estatura: "Estatura",
    imc: "IMC",
    temp: "Temperatura",
    fcardiaca: "Frecuencia cardiaca",
    frespiratoria: "Frecuencia respiratoria",
    tarterial: "Tensión arterial",
    ant: "Antecedentes",
    dataObserv: "Observación",
    dataeval: "Evaluación",
    Acualitativo: "Análisis cualitativo",
    Acuantitativo: "Análisis cuantitativo",
    D_escala: "Escala de dolor",
    D_ubicacion: "Ubicación del dolor",
    D_semiologia: "Semiología",
    imgDiag: "Imagen",
    tipoimg: "Tipo de imagen",
    descImagen: "Descripción",
    imagenes: "Imágenes",
    Data_observaciones: "Observaciones",
    Data_SOseo: "Sistema óseo",
    Data_EvalMSuperior: "Miembro superior",
    Data_EvalMInferior: "Miembro inferior",
    dataSistMuscular: "Sistema muscular",
    dataEvalMuscularGeneral: "Evaluación muscular general",
    dataEvalMuscDetallada: "Evaluación muscular detallada",
    Data_analisis: "Detalle",
    planTratamiento: "Plan de tratamiento",
    objetivos: "Objetivos",
    DataOMedica: "Orden",
    tipoActividad: "Tipo de actividad",
    enfermedad: "Diagnóstico",
    tdiagnostico: "Tipo de diagnóstico",
    codigo: "Código",
    descripcion: "Descripción",
    fecha: "Fecha",
    Circunstancias: "Circunstancias",
    Tipo: "Tipo",
    Antiguedad: "Antigüedad",
    "Localización": "Localización",
    "Irradiación": "Irradiación",
    Aumento: "Aumento",
    "Atenuación": "Atenuación",
    "Duración": "Duración",
    Actividades: "Actividades",
    elemento: "Zona",
    tipoDolor: "Tipo de dolor",
    intensidad: "Intensidad",
};

function esImagen(valor) {
    return typeof valor === "string" && (/\/uploads\//.test(valor) || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(valor));
}

export default {
    name: "HcValor",
    props: {
        valor: { default: null },
    },
    data() {
        return { vistas: VISTAS };
    },
    methods: {
        esImagen,
        esSimple(valor) {
            return valor === null || valor === undefined || ["string", "number", "boolean"].includes(typeof valor);
        },
        texto(valor) {
            if (valor === null || valor === undefined || valor === "") {
                return "—";
            }
            if (typeof valor === "boolean") {
                return valor ? "Sí" : "No";
            }
            return String(valor);
        },
        entradas(valor) {
            return Object.entries(valor).filter(([clave, item]) => {
                if (CLAVES_OCULTAS.has(clave) || item === null || item === undefined || item === "") {
                    return false;
                }
                if (typeof item === "string" && item.startsWith("blob:")) {
                    return false;
                }
                return !(Array.isArray(item) && item.length === 0);
            });
        },
        etiqueta(clave) {
            return ETIQUETAS[clave] || String(clave).replace(/_/g, " ");
        },
        esDiagnostica(valor) {
            return Boolean(valor && typeof valor === "object" && !Array.isArray(valor) && esImagen(valor.imgDiag));
        },
        esUbicacion(valor) {
            const marcas = valor?.marcadores;
            return Array.isArray(marcas) && marcas.some((marca) => marca && (marca.posicionX != null || marca.x != null));
        },
        esEscala(valor) {
            if (!valor || typeof valor !== "object" || Array.isArray(valor) || valor.escala === undefined || valor.escala === "") {
                return false;
            }
            return this.entradas(valor).every(([clave]) => clave === "escala");
        },
        marcas(valor, vista) {
            return (valor?.marcadores || []).filter((marca) => (marca.imagen || marca.imagenId) === vista);
        },
        numeroEscala(valor) {
            const numero = Number(valor?.escala);
            if (!Number.isFinite(numero)) {
                return 0;
            }
            return Math.min(10, Math.max(0, numero));
        },
        textoDolor(valor) {
            const numero = this.numeroEscala(valor);
            const punto = [...DOLOR].reverse().find(([umbral]) => numero >= umbral);
            return punto ? punto[1] : "";
        },
        estiloMarca(marca) {
            const intensidad = Number(marca.intensidad) || 0;
            const tono = Math.max(0, 60 - intensidad * 6);
            return {
                left: `${marca.posicionX ?? marca.x}%`,
                top: `${marca.posicionY ?? marca.y}%`,
                background: `hsl(${tono} 92% 52%)`,
            };
        },
        tipoDolor(marca) {
            const tipos = { agudo: "Agudo", cronico: "Crónico", punzante: "Punzante", quemante: "Quemante" };
            return tipos[marca.tipoDolor] || marca.tipoDolor || "";
        },
        ancho(clave, item) {
            if (this.esUbicacion(item) || this.esEscala(item) || Array.isArray(item) || (item && typeof item === "object")) {
                return true;
            }
            return typeof item === "string" && item.length > 48;
        },
    },
};
</script>

<template>
    <div class="hc-valor">
        <div v-if="esUbicacion(valor)" class="hc-mapas">
            <figure v-for="vista in vistas" :key="vista.id">
                <div class="hc-mapa">
                    <img :src="vista.src" :alt="vista.alt" :width="vista.ancho" :height="vista.alto">
                    <span v-for="(marca, indice) in marcas(valor, vista.id)" :key="indice" class="hc-marca" :style="estiloMarca(marca)">{{ marca.intensidad }}</span>
                </div>
                <figcaption>{{ vista.titulo }}</figcaption>
                <ul v-if="marcas(valor, vista.id).length">
                    <li v-for="(marca, indice) in marcas(valor, vista.id)" :key="indice">
                        {{ marca.intensidad }}/10
                        <template v-if="marca.elemento"> · {{ marca.elemento }}</template>
                        <template v-if="tipoDolor(marca)"> · {{ tipoDolor(marca) }}</template>
                    </li>
                </ul>
                <p v-else>Sin marcas</p>
            </figure>
        </div>
        <div v-else-if="esEscala(valor)" class="hc-escala">
            <meter min="0" max="10" :value="numeroEscala(valor)" :aria-label="`Dolor ${numeroEscala(valor)} de 10, ${textoDolor(valor)}`">{{ numeroEscala(valor) }} de 10</meter>
            <ol>
                <li v-for="n in 11" :key="n" :class="{ activa: n - 1 === numeroEscala(valor) }">{{ n - 1 }}</li>
            </ol>
            <p>{{ numeroEscala(valor) }}/10 · {{ textoDolor(valor) }}</p>
        </div>
        <figure v-else-if="esDiagnostica(valor)" class="hc-diag">
            <img :src="valor.imgDiag" :alt="valor.descImagen || valor.tipoimg || 'Imagen diagnóstica'">
            <figcaption>
                <span>{{ valor.tipoimg || "Imagen" }}</span>
                <span v-if="valor.descImagen">{{ valor.descImagen }}</span>
            </figcaption>
        </figure>
        <img v-else-if="esImagen(valor)" :src="valor" alt="">
        <p v-else-if="esSimple(valor)">{{ texto(valor) }}</p>
        <ol v-else-if="Array.isArray(valor)">
            <li v-for="(item, indice) in valor" :key="indice">
                <HcValor :valor="item" />
            </li>
        </ol>
        <dl v-else>
            <div v-for="(entrada, indice) in entradas(valor)" :key="indice" :class="{ 'hc-ancho': ancho(entrada[0], entrada[1]) }">
                <dt>{{ etiqueta(entrada[0]) }}</dt>
                <dd><HcValor :valor="entrada[1]" /></dd>
            </div>
        </dl>
    </div>
</template>
