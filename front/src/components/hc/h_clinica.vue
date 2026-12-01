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

function registroAbierto(valor) {
  if (Array.isArray(valor)) {
    return valor[0] || null;
  }
  return valor || null;
}

export default {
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
        await this.$refs.G_consulta.guardarInfo1();
        await this.$refs.G_observacion.guardarInfo2();
        await this.$refs.G_inspestatica.guardarInfo3();
        await this.$refs.G_eval_post.guardarInfo4();
        await this.$refs.G_insp_dinam.guardarInfo5();
        await this.$refs.G_esc_visual.guardarInfo6();
        await this.$refs.G_imagenes.uploadImage_p7();
        await this.$refs.G_exp_fisica.guardarInfo8();
        await this.$refs.G_sis_muscular.guardarInfo9();
        await this.$refs.G_analisis.guardarInfo10();
        await this.$refs.G_diagnostico.guardarInfo11();
        await this.$refs.G_tratamiento.guardarInfo12();
        await this.$refs.G_ordenmedica.guardarInfo13();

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
  },
};
</script>

<template>
  <div class="accordion custom-header" id="accordionPanelsStayOpenExample">
    <D_consulta ref="G_consulta" />
    <D_observacion ref="G_observacion" />
    <D_inspestatica ref="G_inspestatica" />
    <D_eval_post ref="G_eval_post" />
    <D_insp_dinam ref="G_insp_dinam" />
    <D_esc_visual ref="G_esc_visual" />
    <D_imagenes ref="G_imagenes" />
    <D_exp_fisica ref="G_exp_fisica" />
    <D_sis_muscular ref="G_sis_muscular" />
    <D_analisis ref="G_analisis" />
    <D_diagnostico ref="G_diagnostico" />
    <D_tratamiento ref="G_tratamiento" />
    <D_ordenmedica ref="G_ordenmedica" />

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
</style>
