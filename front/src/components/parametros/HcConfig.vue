<script>
import axios from "axios";
import { apiBaseUrl, authHeaders } from "@/api/session";
import { MODULOS_HC } from "@/hc/modulosHc";

export default {
  data: () => ({
    modulos: MODULOS_HC,
    tipos: [],
    profesionales: [],
    nombre: "",
    editando: "",
    orden: [],
    obligatorios: {},
    quitar: "",
    mensaje: "",
    fallo: "",
    guardando: false,
  }),
  computed: {
    disponibles() {
      return this.modulos.filter((modulo) => !this.orden.includes(modulo.clave));
    },
    elegidos() {
      return this.orden
        .map((clave) => this.modulos.find((modulo) => modulo.clave === clave))
        .filter(Boolean);
    },
  },
  created() {
    this.cargar();
  },
  methods: {
    async cargar() {
      this.fallo = "";
      try {
        const headers = authHeaders();
        const [tipos, profesionales] = await Promise.all([
          axios.get(`${apiBaseUrl}/api/hc-tipos`, { headers }),
          axios.get(`${apiBaseUrl}/api/hc-tipos/profesionales`, { headers }),
        ]);
        this.tipos = tipos.data.tipos || [];
        this.profesionales = profesionales.data.profesionales || [];
      } catch (error) {
        this.fallo = error?.response?.data?.error || "No se pudo cargar la configuración de historias.";
      }
    },
    agregar(clave) {
      if (!this.orden.includes(clave)) {
        this.orden = [...this.orden, clave];
        this.obligatorios = { ...this.obligatorios, [clave]: this.obligatorios[clave] || [] };
      }
    },
    quitarModulo(clave) {
      this.orden = this.orden.filter((item) => item !== clave);
    },
    mover(indice, delta) {
      const destino = indice + delta;
      if (destino < 0 || destino >= this.orden.length) {
        return;
      }
      const orden = [...this.orden];
      const [modulo] = orden.splice(indice, 1);
      orden.splice(destino, 0, modulo);
      this.orden = orden;
    },
    marcado(modulo, campo) {
      return (this.obligatorios[modulo] || []).includes(campo);
    },
    alternarCampo(modulo, campo, activo) {
      const actuales = new Set(this.obligatorios[modulo] || []);
      if (activo) {
        actuales.add(campo);
      } else {
        actuales.delete(campo);
      }
      this.obligatorios = { ...this.obligatorios, [modulo]: [...actuales] };
    },
    alternarTipo(profesional, tipo, activo) {
      const actuales = new Set(profesional.tipos || []);
      if (activo) {
        actuales.add(tipo);
      } else {
        actuales.delete(tipo);
      }
      profesional.tipos = [...actuales];
    },
    empezarEdicion(tipo) {
      this.editando = tipo.id;
      this.nombre = tipo.nombre;
      this.orden = (tipo.modulos || []).map((modulo) => modulo.clave);
      this.obligatorios = Object.fromEntries(
        (tipo.modulos || []).map((modulo) => [modulo.clave, [...(modulo.campos || [])]])
      );
      this.quitar = "";
      this.mensaje = "";
    },
    limpiarFormulario() {
      this.editando = "";
      this.nombre = "";
      this.orden = [];
      this.obligatorios = {};
      this.quitar = "";
    },
    payload() {
      return {
        nombre: this.nombre.trim(),
        modulos: this.orden.map((clave) => ({
          clave,
          campos: this.obligatorios[clave] || [],
        })),
      };
    },
    async guardarTipo() {
      this.mensaje = "";
      this.fallo = "";
      this.guardando = true;
      try {
        const headers = authHeaders();
        const cuerpo = this.payload();
        if (this.editando) {
          await axios.put(`${apiBaseUrl}/api/hc-tipos/${this.editando}`, cuerpo, { headers });
          this.mensaje = "Tipo de historia actualizado.";
        } else {
          await axios.post(`${apiBaseUrl}/api/hc-tipos`, cuerpo, { headers });
          this.mensaje = "Tipo de historia creado.";
        }
        this.limpiarFormulario();
        await this.cargar();
      } catch (error) {
        this.fallo = error?.response?.data?.error || "No se pudo guardar el tipo de historia.";
      } finally {
        this.guardando = false;
      }
    },
    async quitarTipo(tipo) {
      if (this.quitar !== tipo.id) {
        this.quitar = tipo.id;
        return;
      }
      this.guardando = true;
      this.fallo = "";
      try {
        await axios.delete(`${apiBaseUrl}/api/hc-tipos/${tipo.id}`, { headers: authHeaders() });
        if (this.editando === tipo.id) {
          this.limpiarFormulario();
        }
        this.quitar = "";
        this.mensaje = "Tipo de historia quitado.";
        await this.cargar();
      } catch (error) {
        this.fallo = error?.response?.data?.error || "No se pudo quitar el tipo de historia.";
      } finally {
        this.guardando = false;
      }
    },
    async guardarAsignaciones() {
      this.mensaje = "";
      this.fallo = "";
      this.guardando = true;
      try {
        await axios.put(
          `${apiBaseUrl}/api/hc-tipos/profesionales/asignaciones`,
          {
            asignaciones: this.profesionales.map((profesional) => ({
              id: profesional.id,
              tipos: profesional.tipos,
            })),
          },
          { headers: authHeaders() }
        );
        this.mensaje = "Tipos asignados a los profesionales.";
      } catch (error) {
        this.fallo = error?.response?.data?.error || "No se pudieron guardar las asignaciones.";
      } finally {
        this.guardando = false;
      }
    },
  },
};
</script>

<template>
  <div class="hc-config">
    <p id="hc-config-ayuda">Arma cada tipo con los módulos en el orden de la atención y marca los campos que deben llenarse. Luego indica qué tipos puede usar cada profesional.</p>

    <fieldset class="hc-config-caja">
      <legend>Tipos creados</legend>
      <p v-if="!tipos.length">Todavía no hay tipos de historia.</p>
      <ul v-else class="hc-config-tipos">
        <li v-for="tipo in tipos" :key="tipo.id">
          <span>{{ tipo.nombre }}</span>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="empezarEdicion(tipo)">Editar</button>
          <button type="button" class="btn btn-outline-danger btn-sm" :disabled="guardando" @click="quitarTipo(tipo)">
            {{ quitar === tipo.id ? "Confirmar quitar" : "Quitar" }}
          </button>
        </li>
      </ul>
    </fieldset>

    <form class="hc-config-caja" @submit.prevent="guardarTipo">
      <fieldset>
        <legend>{{ editando ? "Editar tipo de historia" : "Nuevo tipo de historia" }}</legend>
        <label for="hc-tipo-nombre">Nombre</label>
        <input id="hc-tipo-nombre" name="nombre" class="form-control form-control-sm" maxlength="80" required v-model="nombre" />
      </fieldset>

      <fieldset>
        <legend>Módulos y orden</legend>
        <p v-if="disponibles.length" id="hc-modulos-disponibles">Módulos disponibles</p>
        <div v-if="disponibles.length" class="hc-config-disponibles" role="group" aria-labelledby="hc-modulos-disponibles">
          <button v-for="modulo in disponibles" :key="modulo.clave" type="button" class="btn btn-outline-primary btn-sm" @click="agregar(modulo.clave)">
            {{ modulo.nombre }}
          </button>
        </div>
        <p v-if="!elegidos.length">Agrega los módulos en el orden en que deben aparecer.</p>
        <ol v-else class="hc-config-orden">
          <li v-for="(modulo, indice) in elegidos" :key="modulo.clave">
            <div class="hc-config-modulo">
              <strong>{{ indice + 1 }}. {{ modulo.nombre }}</strong>
              <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="indice === 0" @click="mover(indice, -1)">Subir</button>
              <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="indice === elegidos.length - 1" @click="mover(indice, 1)">Bajar</button>
              <button type="button" class="btn btn-outline-secondary btn-sm" @click="quitarModulo(modulo.clave)">Sacar</button>
            </div>
            <fieldset class="hc-config-campos">
              <legend>Campos obligatorios de {{ modulo.nombre }}</legend>
              <label v-for="campo in modulo.campos" :key="campo.clave">
                <input
                  type="checkbox"
                  :name="`obligatorio-${modulo.clave}`"
                  :checked="marcado(modulo.clave, campo.clave)"
                  @change="alternarCampo(modulo.clave, campo.clave, $event.target.checked)"
                />
                {{ campo.nombre }}
              </label>
            </fieldset>
          </li>
        </ol>
      </fieldset>

      <div class="hc-config-acciones">
        <button class="btn btn-primary btn-sm" type="submit" :disabled="guardando">{{ editando ? "Actualizar tipo" : "Crear tipo" }}</button>
        <button v-if="editando" class="btn btn-outline-secondary btn-sm" type="button" @click="limpiarFormulario">Cancelar edición</button>
      </div>
    </form>

    <form class="hc-config-caja" @submit.prevent="guardarAsignaciones">
      <fieldset>
        <legend>Profesionales</legend>
        <p>Con un solo tipo, la historia se abre con ese formato. Con varios, el profesional elige cuál diligenciar al atender.</p>
        <p v-if="!profesionales.length">No hay profesionales para asignar.</p>
        <div v-else class="hc-config-profesionales">
          <fieldset v-for="profesional in profesionales" :key="profesional.id">
            <legend>{{ profesional.nombre || "Profesional" }}</legend>
            <p v-if="!tipos.length">Crea un tipo para asignarlo.</p>
            <label v-for="tipo in tipos" :key="tipo.id">
              <input
                type="checkbox"
                :name="`profesional-${profesional.id}`"
                :checked="profesional.tipos.includes(tipo.id)"
                @change="alternarTipo(profesional, tipo.id, $event.target.checked)"
              />
              {{ tipo.nombre }}
            </label>
          </fieldset>
        </div>
      </fieldset>
      <button class="btn btn-primary btn-sm" type="submit" :disabled="guardando || !profesionales.length">Guardar asignaciones</button>
    </form>

    <p v-if="mensaje" class="hc-config-estado" role="status">{{ mensaje }}</p>
    <p v-if="fallo" class="hc-config-fallo" role="alert">{{ fallo }}</p>
  </div>
</template>

<style scoped>
.hc-config {
  container: hc-config / inline-size;
  display: grid;
  gap: 0.45rem;
}

.hc-config-caja,
.hc-config-caja fieldset,
.hc-config-campos {
  min-inline-size: 0;
  margin: 0;
  padding: 0.45rem;
  border: 1px solid var(--color-borde, #d7ddd9);
  border-radius: 0.4rem;
}

.hc-config-caja {
  display: grid;
  gap: 0.4rem;
}

.hc-config legend {
  float: none;
  width: auto;
  padding: 0 0.25rem;
  font-size: 0.85rem;
  font-weight: 700;
}

.hc-config label {
  display: grid;
  gap: 0.15rem;
  font-size: 0.85rem;
}

.hc-config-campos label,
.hc-config-profesionales label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.hc-config input[type="checkbox"] {
  appearance: auto;
  inline-size: 1rem;
  block-size: 1rem;
}

.hc-config-tipos,
.hc-config-orden {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.hc-config-tipos li,
.hc-config-modulo,
.hc-config-acciones,
.hc-config-disponibles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
}

.hc-config-campos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.7rem;
  margin-block-start: 0.3rem;
}

.hc-config-profesionales {
  display: grid;
  gap: 0.35rem;
}

@container hc-config (inline-size >= 42rem) {
  .hc-config-profesionales {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.hc-config-estado {
  margin: 0;
}

.hc-config-fallo {
  margin: 0;
  color: #9b1c1c;
  font-weight: 700;
}

@media (pointer: coarse) {
  .hc-config .btn,
  .hc-config input {
    min-block-size: 2.75rem;
  }
}
</style>
