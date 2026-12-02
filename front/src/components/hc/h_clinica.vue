<script>
import D_consulta from "./1_datos_consulta/Dconsult.vue";
import D_observacion from "./2_observacion/Dobs.vue";
import D_inspestatica from "./3_ins_estatica/Dinspestatica.vue";
import D_eval_post from "./4_eval_postural/Deval_post.vue";
import D_insp_dinam from "./5_insp_dinamica/Dinsp_dinam.vue";
import D_esc_visual from "./6_esc_visual/Desc_visual.vue";
import D_imagenes from "./7_imagenes/Dimagenes.vue";
import D_exp_fisica from "./8_exp_fisica/Dexp_fisica.vue";
import D_sis_muscular from "./9_sistema_muscular/sistema_muscular.vue";
import D_analisis from "./10_analisis/D_analisis.vue";
import D_diagnostico from "./11_diagnostico/D_diagnostico.vue";
import D_tratamiento from "./12_tratamiento/Dtratamiento.vue";
import D_ordenmedica from "./13_orden_medica/Dorden_medica.vue";
import axios from "axios";
import { mapState } from "vuex";
import { apiBaseUrl, authHeaders } from "@/api/session";
import { getCachedUserProfile } from "@/security/accessControl";
import { MODULOS_HC } from "@/hc/modulosHc";

function registroAbierto(valor) {
  if (Array.isArray(valor)) {
    return valor[0] || null;
  }
  return valor || null;
}

export default {
  props: {
    tipoHc: {
      type: Object,
      default: null,
    },
  },
  data: () => ({
    avisoCierre: "",
    cerrando: false,
  }),

  components: {
    D_consulta,
    D_observacion,
    D_inspestatica,
    D_eval_post,
    D_insp_dinam,
    D_esc_visual,
    D_imagenes,
    D_exp_fisica,
    D_sis_muscular,
    D_analisis,
    D_diagnostico,
    D_tratamiento,
    D_ordenmedica,
  },
  methods: {
    componenteDe(modulo) {
      const referencia = this.$refs[modulo.ref];
      return Array.isArray(referencia) ? referencia[0] : referencia;
    },
    faltantes() {
      const mensajes = [];
      for (const modulo of this.modulosVisibles) {
        const componente = this.componenteDe(modulo);
        const claves = componente?.faltanObligatorios?.() || [];
        if (!claves.length) {
          continue;
        }
        const nombres = claves.map(
          (clave) => modulo.campos.find((campo) => campo.clave === clave)?.nombre || clave
        );
        mensajes.push(`${modulo.nombre}: ${nombres.join(", ")}`);
      }
      return mensajes.length ? `Faltan campos obligatorios. ${mensajes.join(". ")}.` : "";
    },
    async guardarTodo() {
      this.avisoCierre = "";
      const registro = registroAbierto(this.StateNumRegHC);
      const idhc = registro?.idHC || registro?.id;
      const idprofesional = registro?.idprofesional;
      if (!idhc || !idprofesional) {
        this.avisoCierre = "No hay una historia abierta para cerrar.";
        this.$nextTick(() => this.$refs.avisoCierre?.focus());
        return;
      }
      const faltante = this.faltantes();
      if (faltante) {
        this.avisoCierre = faltante;
        this.$nextTick(() => this.$refs.avisoCierre?.focus());
        return;
      }
      this.cerrando = true;
      try {
        await axios.post(
          `${apiBaseUrl}/api/hc/cabeceras/${idhc}/cerrar`,
          {},
          { headers: authHeaders() }
        );
      } catch (error) {
        this.cerrando = false;
        const perfil = getCachedUserProfile() || {};
        const propia = String(perfil.uid || perfil.id || "") === String(idprofesional);
        if (error?.response?.status === 409) {
          this.avisoCierre = propia
            ? "No puedes cerrar la historia sin firma. Agrégala en Tu cuenta."
            : "No se puede cerrar: el profesional de esta historia no tiene firma en su perfil.";
        } else {
          this.avisoCierre = error?.response?.data?.error || "No se pudo cerrar la historia.";
        }
        this.$nextTick(() => this.$refs.avisoCierre?.focus());
        return;
      }

      try {
        for (const modulo of this.modulosVisibles) {
          const componente = this.componenteDe(modulo);
          if (componente?.[modulo.guardar]) {
            await componente[modulo.guardar]();
          }
        }

        this.$router.push("/profesional");
      } catch (error) {
        this.avisoCierre = "La firma está registrada, pero no se pudieron guardar todas las secciones.";
        this.$nextTick(() => this.$refs.avisoCierre?.focus());
      } finally {
        this.cerrando = false;
      }
    },
  },
  computed: {
    ...mapState("hc", ["StateNumRegHC"]),
    modulosVisibles() {
      const pedido = Array.isArray(this.tipoHc?.modulos) ? this.tipoHc.modulos : [];
      if (!pedido.length) {
        return MODULOS_HC.map((modulo) => ({ ...modulo, obligatorios: [] }));
      }
      return pedido
        .map((item) => {
          const base = MODULOS_HC.find((modulo) => modulo.clave === item.clave);
          if (!base) {
            return null;
          }
          const permitidos = new Set(base.campos.map((campo) => campo.clave));
          const obligatorios = (Array.isArray(item.campos) ? item.campos : []).filter((clave) => permitidos.has(clave));
          return { ...base, obligatorios };
        })
        .filter(Boolean);
    },
  },
};
</script>

<template>
  <div class="accordion custom-header" id="accordionPanelsStayOpenExample">
    <p v-if="tipoHc" class="hc-tipo-activo">{{ tipoHc.nombre }}</p>
    <component
      v-for="modulo in modulosVisibles"
      :key="modulo.clave"
      :is="modulo.componente"
      :obligatorios="modulo.obligatorios"
      :ref="modulo.ref"
    />

    <br />
    <div class="row">
      <p v-if="avisoCierre" id="hc-cierre-error" ref="avisoCierre" class="hc-cierre-error" tabindex="-1">{{ avisoCierre }}</p>
      <button type="button" class="btn btn-warning btn-sm mb-3" :disabled="cerrando" @click="guardarTodo">
        <i class="bi bi-floppy2"></i> {{ cerrando ? "Guardando…" : "Guardar historia clinica" }}
      </button>
    </div>

    <br />
  </div>
</template>

<style src="./hc-iconos.css"></style>
<style scoped>
.hc-cierre-error {
  margin: 0 0 0.5rem;
  color: #9b1c1c;
  font-weight: 700;
}

.hc-tipo-activo {
  margin: 0 0 0.4rem;
  font-weight: 700;
}
</style>
