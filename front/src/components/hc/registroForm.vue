<script setup>
import { ref } from "vue";
import { useStore } from "vuex";
import localApi from "@/api/localApi";

const props = defineProps({
  tipoInicial: { type: String, default: "" },
  numeroInicial: { type: String, default: "" },
});

const store = useStore();
const error = ref("");
const enviando = ref(false);
const paciente = ref({
  nombre1: "",
  nombre2: "",
  apellido1: "",
  apellido2: "",
  tipoDocumento: props.tipoInicial || "",
  numdoc: props.numeroInicial || "",
  sexo: "",
  fnacimiento: "",
  telefono: "",
  email: "",
  direccion: "",
});

async function registrar() {
  enviando.value = true;
  error.value = "";
  const datos = paciente.value;
  const numdoc = `${datos.tipoDocumento}${datos.numdoc}`.trim();
  try {
    const { data } = await localApi.post("/pacientes.json", {
      numdoc,
      tipo_documento: datos.tipoDocumento,
      name1: datos.nombre1.trim(),
      name2: datos.nombre2.trim(),
      apell1: datos.apellido1.trim(),
      apell2: datos.apellido2.trim(),
      sexo: datos.sexo,
      fnacimiento: datos.fnacimiento,
      celular: datos.telefono.trim(),
      email: datos.email.trim(),
      dir: datos.direccion.trim(),
    });
    store.commit("Agendas/setStatePaciente", [{
      id: data.id || data.name,
      numdoc,
      tipo_documento: datos.tipoDocumento,
      name1: datos.nombre1.trim(),
      name2: datos.nombre2.trim(),
      apell1: datos.apellido1.trim(),
      apell2: datos.apellido2.trim(),
      sexo: datos.sexo,
      fnacimiento: data.fnacimiento || datos.fnacimiento,
      celular: datos.telefono.trim(),
      email: datos.email.trim(),
      dir: datos.direccion.trim(),
    }]);
  } catch (fallo) {
    error.value = fallo?.response?.data?.error || "No se pudo registrar el paciente.";
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <form class="hc-registro" @submit.prevent="registrar">
    <h2>Registrar paciente</h2>
    <p>El primer nombre, el primer apellido, el tipo y el número de documento, el teléfono, la fecha de nacimiento y el sexo son obligatorios.</p>
    <p v-if="error" class="hc-aviso">{{ error }}</p>
    <div class="row g-2">
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_nombre1">Primer nombre</label>
        <input id="reg_nombre1" name="given-name" class="form-control" autocomplete="given-name" v-model="paciente.nombre1" required>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_nombre2">Segundo nombre</label>
        <input id="reg_nombre2" name="additional-name" class="form-control" autocomplete="additional-name" v-model="paciente.nombre2">
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_apellido1">Primer apellido</label>
        <input id="reg_apellido1" name="family-name" class="form-control" autocomplete="family-name" v-model="paciente.apellido1" required>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_apellido2">Segundo apellido</label>
        <input id="reg_apellido2" class="form-control" v-model="paciente.apellido2">
      </div>
      <div class="col-12 col-md-4">
        <label class="form-label" for="reg_tipodoc">Tipo de documento</label>
        <select id="reg_tipodoc" name="tipo-documento" class="form-select" v-model="paciente.tipoDocumento" required>
          <option value="">Seleccione</option>
          <option value="CC">CC</option>
          <option value="TI">TI</option>
          <option value="CE">CE</option>
          <option value="PA">PAS</option>
        </select>
      </div>
      <div class="col-12 col-md-8">
        <label class="form-label" for="reg_numdoc">Número de documento</label>
        <input id="reg_numdoc" name="numdoc" class="form-control" inputmode="numeric" autocomplete="off" v-model="paciente.numdoc" required>
      </div>
      <div class="col-12 col-md-4">
        <label class="form-label" for="reg_sexo">Sexo</label>
        <select id="reg_sexo" name="sex" class="form-select" autocomplete="sex" v-model="paciente.sexo" required>
          <option value="">Seleccione</option>
          <option value="Femenino">Femenino</option>
          <option value="Masculino">Masculino</option>
        </select>
      </div>
      <div class="col-12 col-md-4">
        <label class="form-label" for="reg_fnacimiento">Fecha de nacimiento</label>
        <input id="reg_fnacimiento" name="bday" class="form-control" type="date" autocomplete="bday" v-model="paciente.fnacimiento" required>
      </div>
      <div class="col-12 col-md-4">
        <label class="form-label" for="reg_tel">Teléfono</label>
        <input id="reg_tel" name="tel" class="form-control" type="tel" inputmode="tel" autocomplete="tel" v-model="paciente.telefono" required>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_email">Correo</label>
        <input id="reg_email" name="email" class="form-control" type="email" autocomplete="email" v-model="paciente.email">
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label" for="reg_direccion">Dirección</label>
        <input id="reg_direccion" name="street-address" class="form-control" autocomplete="street-address" v-model="paciente.direccion">
      </div>
    </div>
    <button class="btn btn-success mt-3" type="submit" :disabled="enviando">{{ enviando ? "Guardando…" : "Registrar paciente" }}</button>
  </form>
</template>
