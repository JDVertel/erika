<script>
import axios from "axios";
import { mapActions, mapGetters, mapState } from "vuex";
import { apiBaseUrl, authHeaders, replaceCachedUser, uploadImage } from "@/api/session";
import { getCachedUserProfile, MODULE_OPTIONS } from "@/security/accessControl";

export default {
  name: "DashboardUsers",
  data() {
    return {
      editingUid: "",
      form: {
        email: "",
        foto: "",
        nombre: "",
        apellido: "",
        telefono: "",
        rol: "usuario",
        id_ips: "1",
        estado: "activo",
        modulosPermitidos: [],
        // Campos exclusivos de profesional
        tipo_documento: "CC",
        num_documento: "",
        tipo_consulta: "",
        tarjeta_profesional: "",
        tiposHc: [],
      },
      tiposHc: [],
      moduleOptions: MODULE_OPTIONS,
      archivoFoto: null,
      previewFoto: "",
      claveTemporal: "",
      claveEmail: "",
      eliminarUid: "",
      eliminarEmail: "",
    };
  },
  computed: {
    ...mapState("users", ["users", "loading", "error", "successMessage"]),
    ...mapGetters("users", ["totalUsers"]),
    isEditing() {
      return Boolean(this.editingUid);
    },
    canPromoteUsers() {
      const profile = getCachedUserProfile();
      return profile?.rol === "admin";
    },
    // Filtra módulos para excluir aquellos que no requieren permisos
    permissionRequiredModules() {
      const alwaysAccessible = ["home", "quienes_somos", "about"];
      return this.moduleOptions.filter(
        (module) => !alwaysAccessible.includes(module.key)
      );
    },
  },
  methods: {
    ...mapActions("users", [
      "loadUsers",
      "createUserWithProfile",
      "updateUserProfile",
      "deleteUserData",
      "resetUserPassword",
      "clearUserMessages",
    ]),

    elegirFoto(event) {
      const file = event.target.files?.[0] || null;
      this.archivoFoto = file;
      this.previewFoto = file ? URL.createObjectURL(file) : this.form.foto || "";
    },

    async fotoParaGuardar() {
      if (!this.archivoFoto) {
        return this.form.foto || "";
      }
      return uploadImage(this.archivoFoto);
    },

    mostrarClaveTemporal(email, password) {
      this.claveEmail = email;
      this.claveTemporal = password;
      this.$nextTick(() => this.$refs.claveDialog?.showModal());
    },

    async submitForm() {
      const foto = await this.fotoParaGuardar();
      if (this.isEditing) {
        await this.updateUserProfile({
          uid: this.editingUid,
          nombre: this.form.nombre,
          apellido: this.form.apellido,
          telefono: this.form.telefono,
          rol: this.form.rol,
          id_ips: this.form.id_ips,
          estado: this.form.estado,
          foto,
          modulosPermitidos: this.form.modulosPermitidos,
          tipo_documento: this.form.tipo_documento,
          num_documento: this.form.num_documento,
          tipo_consulta: this.form.tipo_consulta,
          tarjeta_profesional: this.form.tarjeta_profesional,
          tiposHc: this.form.rol === "profesional" ? this.form.tiposHc : undefined,
        });
        if (!this.error) {
          this.resetForm();
        }
        return;
      }

      const created = await this.createUserWithProfile({
        email: this.form.email,
        nombre: this.form.nombre,
        apellido: this.form.apellido,
        telefono: this.form.telefono,
        rol: this.form.rol,
        id_ips: this.form.id_ips,
        foto,
        modulosPermitidos: this.form.modulosPermitidos,
        tipo_documento: this.form.tipo_documento,
        num_documento: this.form.num_documento,
        tipo_consulta: this.form.tipo_consulta,
        tarjeta_profesional: this.form.tarjeta_profesional,
        tiposHc: this.form.rol === "profesional" ? this.form.tiposHc : undefined,
      });

      if (created?.temporaryPassword) {
        this.mostrarClaveTemporal(created.email, created.temporaryPassword);
        this.resetForm();
      }
    },

    editUser(user) {
      this.editingUid = user.uid;
      this.form.email = user.email || "";
      this.form.foto = user.foto || "";
      this.previewFoto = user.foto || "";
      this.archivoFoto = null;
      this.form.nombre = user.nombre || "";
      this.form.apellido = user.apellido || "";
      this.form.telefono = user.telefono || "";
      this.form.rol = user.rol || "usuario";
      this.form.id_ips = user.id_ips || "";
      this.form.estado = user.estado || "activo";
      this.form.modulosPermitidos = Array.isArray(user.modulosPermitidos)
        ? [...user.modulosPermitidos]
        : [];
      // Cargar campos de profesional si existen
      this.form.tipo_documento = user.tipo_documento || "CC";
      this.form.num_documento = user.num_documento || "";
      this.form.tipo_consulta = user.tipo_consulta || "";
      this.form.tarjeta_profesional = user.tarjeta_profesional || "";
      this.form.tiposHc = Array.isArray(user.tiposHc) ? [...user.tiposHc] : [];
      this.clearUserMessages();
    },

    pedirEliminar(user) {
      this.eliminarUid = user.uid;
      this.eliminarEmail = user.email;
      this.$refs.eliminarDialog?.showModal();
    },
    async confirmarEliminar() {
      const dialog = this.$refs.eliminarDialog;
      const choice = dialog?.returnValue;
      if (dialog) {
        dialog.returnValue = "";
      }
      if (choice !== "eliminar" || !this.eliminarUid) {
        return;
      }
      const uid = this.eliminarUid;
      await this.deleteUserData(uid);
      if (this.editingUid === uid) {
        this.resetForm();
      }
    },
    async restablecerClave(user) {
      const reset = await this.resetUserPassword(user.uid);
      if (!reset?.temporaryPassword) {
        return;
      }
      const session = getCachedUserProfile();
      if (session?.uid === user.uid) {
        replaceCachedUser({ ...session, debeCambiarClave: true });
      }
      this.mostrarClaveTemporal(reset.email, reset.temporaryPassword);
    },
    async alternarEstado(user) {
      await this.updateUserProfile({
        uid: user.uid,
        estado: user.estado === "activo" ? "inactivo" : "activo",
      });
    },

    resetForm() {
      this.editingUid = "";
      this.form = {
        email: "",
        foto: "",
        nombre: "",
        apellido: "",
        telefono: "",
        rol: "usuario",
        id_ips: "1",
        estado: "activo",
        modulosPermitidos: [],
        tipo_documento: "CC",
        num_documento: "",
        tipo_consulta: "",
        tarjeta_profesional: "",
        tiposHc: [],
      };
      this.archivoFoto = null;
      this.previewFoto = "";
      this.clearUserMessages();
    },
    alternarTipoHc(tipoId) {
      if (this.form.tiposHc.includes(tipoId)) {
        this.form.tiposHc = this.form.tiposHc.filter((item) => item !== tipoId);
        return;
      }
      this.form.tiposHc = [...this.form.tiposHc, tipoId];
    },
    async cargarTiposHc() {
      try {
        const { data } = await axios.get(`${apiBaseUrl}/api/hc-tipos`, { headers: authHeaders() });
        this.tiposHc = data.tipos || [];
      } catch (error) {
        this.tiposHc = [];
      }
    },
    toggleModule(moduleKey) {
      if (this.form.modulosPermitidos.includes(moduleKey)) {
        this.form.modulosPermitidos = this.form.modulosPermitidos.filter(
          (item) => item !== moduleKey
        );
        return;
      }
      this.form.modulosPermitidos = [...this.form.modulosPermitidos, moduleKey];
    },
    async promoteToAdmin(user) {
      const confirmed = window.confirm(`¿Promover a ${user.email} como administrador?`);
      if (!confirmed) {
        return;
      }

      await this.updateUserProfile({
        uid: user.uid,
        nombre: user.nombre || "",
        apellido: user.apellido || "",
        telefono: user.telefono || "",
        rol: "admin",
        id_ips: user.id_ips || "",
        estado: user.estado || "activo",
        modulosPermitidos: this.permissionRequiredModules.map((item) => item.key),
      });
    },
    hintId(user, accion) {
      return `hint-${accion}-${user.uid}`;
    },
    anclaNombre(user, accion) {
      const limpio = String(user.uid).replace(/[^A-Za-z0-9_-]/g, "");
      return `--hint-${accion}-${limpio}`;
    },
    ancla(user, accion) {
      return { anchorName: this.anclaNombre(user, accion) };
    },
    anclaHint(user, accion) {
      return { positionAnchor: this.anclaNombre(user, accion) };
    },
    async cargarApoyos() {
      if (!("interestForElement" in HTMLButtonElement.prototype)) {
        await import("interestfor");
      }
      if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
        await import("@oddbird/popover-polyfill");
      }
      if (!CSS.supports("anchor-name: --a")) {
        await import("@oddbird/css-anchor-positioning");
      }
    },
    cablearAcciones() {
      this.$el?.querySelectorAll("[interestfor]").forEach((trigger) => {
        const hint = document.getElementById(trigger.getAttribute("interestfor"));
        if (!hint || hint.getAttribute("popover") !== "hint") {
          return;
        }
        const nombre = (trigger.getAttribute("aria-label") || trigger.textContent || "").replace(/\s+/g, " ").trim();
        const texto = (hint.textContent || "").replace(/\s+/g, " ").trim();
        if (nombre && nombre === texto) {
          return;
        }
        if (!hint.getAttribute("role")) {
          hint.setAttribute("role", "tooltip");
        }
        if (!nombre && !trigger.hasAttribute("aria-labelledby")) {
          trigger.setAttribute("aria-labelledby", hint.id);
        } else if (nombre && !trigger.hasAttribute("aria-describedby")) {
          trigger.setAttribute("aria-describedby", hint.id);
        }
      });
    },
    userModuleLabels(user) {
      if (user?.rol === "admin") {
        return ["Todos los módulos"];
      }

      const allowed = Array.isArray(user?.modulosPermitidos)
        ? user.modulosPermitidos
        : [];

      if (!allowed.length) {
        return ["Sin módulos"];
      }

      return allowed.map((key) => {
        const found = this.moduleOptions.find((item) => item.key === key);
        return found ? found.label : key;
      });
    },
  },
  async created() {
    await Promise.all([this.loadUsers(), this.cargarTiposHc()]);
  },
  async mounted() {
    await this.cargarApoyos();
    this.cablearAcciones();
  },
  updated() {
    this.cablearAcciones();
  },
};
</script>

<template>
  <div class="users-admin-page">
    <div class="users-admin-header">
      <h1>Gestión de Usuarios y Perfiles</h1>
      <p>Crea el usuario y entrega la contraseña temporal. Cada persona la cambia al iniciar sesión.</p>
    </div>

    <div v-if="error" class="alert alert-danger" role="alert">
      {{ error }}
    </div>

    <div v-if="successMessage" class="alert alert-success" role="alert">
      {{ successMessage }}
    </div>

    <div class="row g-4">
      <div class="col-12 col-xl-6">
        <div class="panel-card">
          <h2>{{ isEditing ? "Editar perfil" : "Crear usuario" }}</h2>

          <form @submit.prevent="submitForm" class="form-grid">

            <div class="col-half">
              <label class="form-label" for="usuario-correo">Correo</label>
              <input
                id="usuario-correo"
                v-model="form.email"
                name="email"
                type="email"
                class="form-control form-control-sm"
                autocomplete="off"
                spellcheck="false"
                :disabled="isEditing"
                required
                placeholder="correo@dominio.com"
              />
            </div>
            <div class="col-half">
              <label class="form-label" for="usuario-foto">Foto</label>
              <input id="usuario-foto" class="form-control form-control-sm" type="file" accept="image/png,image/jpeg,image/webp" @change="elegirFoto" />
              <img v-if="previewFoto" class="usuario-foto" :src="previewFoto" alt="Vista previa de la foto" />
              <p v-if="!isEditing" class="usuario-ayuda">Al crear se genera una contraseña temporal.</p>
            </div>

            <!-- Fila 2: Nombre + Apellido -->
            <div class="col-half">
              <label class="form-label">Nombre</label>
              <input v-model="form.nombre" type="text" class="form-control form-control-sm" required />
            </div>
            <div class="col-half">
              <label class="form-label">Apellido</label>
              <input v-model="form.apellido" type="text" class="form-control form-control-sm" required />
            </div>

            <!-- Fila 3: Teléfono + ID IPS -->
            <div class="col-half">
              <label class="form-label">Teléfono</label>
              <input v-model="form.telefono" type="text" class="form-control form-control-sm" placeholder="3001234567" />
            </div>
            <div class="col-half">
              <label class="form-label">ID IPS</label>
              <input v-model="form.id_ips" type="text" class="form-control form-control-sm" disabled />
            </div>

            <!-- Fila 4: Rol + Estado -->
            <div class="col-half">
              <label class="form-label">Rol</label>
              <select v-model="form.rol" class="form-select form-select-sm">
                <option value="admin">admin</option>
                <option value="profesional">profesional</option>
                <option value="usuario">usuario</option>
              </select>
            </div>
            <div class="col-half">
              <label class="form-label">Estado</label>
              <select v-model="form.estado" class="form-select form-select-sm">
                <option value="activo">activo</option>
                <option value="inactivo">inactivo</option>
              </select>
            </div>

            <!-- Sección exclusiva para profesionales -->
            <template v-if="form.rol === 'profesional'">
              <div class="col-full">
                <div class="profesional-section-title">
                  <span>Datos del Profesional</span>
                </div>
              </div>

              <!-- Fila: Tipo doc + Núm. doc -->
              <div class="col-half">
                <label class="form-label">Tipo de documento</label>
                <select v-model="form.tipo_documento" class="form-select form-select-sm">
                  <option value="CC">Cédula de ciudadanía (CC)</option>
                  <option value="CE">Cédula de extranjería (CE)</option>
                  <option value="PA">Pasaporte (PA)</option>
                </select>
              </div>
              <div class="col-half">
                <label class="form-label">Número de documento</label>
                <input v-model="form.num_documento" type="text" class="form-control form-control-sm" placeholder="Ej: 12345678" />
              </div>

              <div class="col-half">
                <label class="form-label">Tarjeta / Registro profesional</label>
                <input v-model="form.tarjeta_profesional" type="text" class="form-control form-control-sm" placeholder="Ej: FT-12345" />
              </div>

              <!-- Tipo de consulta -->
              <div class="col-half">
                <label class="form-label" for="usuario-tipo-profesional">Tipo de profesional</label>
                <select id="usuario-tipo-profesional" v-model="form.tipo_consulta" class="form-select form-select-sm">
                  <option value="">-- Selecciona --</option>
                  <option value="fisioterapia">fisioterapia</option>
                  <option value="consulta">Consulta</option>
                  <option value="clases">Clase</option>
                </select>
              </div>

              <fieldset v-if="canPromoteUsers" class="col-full hc-usuario-tipos">
                <legend>Historias clínicas que puede usar</legend>
                <p v-if="!tiposHc.length">Crea los tipos en Configuración, panel HC Configuración.</p>
                <div v-else class="modules-grid">
                  <label v-for="tipo in tiposHc" :key="tipo.id" class="module-checkbox">
                    <input
                      type="checkbox"
                      :checked="form.tiposHc.includes(tipo.id)"
                      @change="alternarTipoHc(tipo.id)"
                    />
                    <span>{{ tipo.nombre }}</span>
                  </label>
                </div>
              </fieldset>
            </template>

            <!-- Módulos -->
            <div class="col-full">
              <label class="form-label">Módulos permitidos</label>
              <div class="modules-grid">
                <label v-for="moduleItem in permissionRequiredModules" :key="moduleItem.key" class="module-checkbox">
                  <input
                    type="checkbox"
                    :checked="form.modulosPermitidos.includes(moduleItem.key)"
                    @change="toggleModule(moduleItem.key)"
                  />
                  <span>{{ moduleItem.label }}</span>
                </label>
              </div>
            </div>

            <!-- Botones -->
            <div class="col-full actions-row">
              <button type="submit" class="btn btn-success btn-sm" :disabled="loading">
                {{ loading ? "Procesando..." : isEditing ? "Guardar cambios" : "Crear usuario" }}
              </button>
              <button type="button" class="btn btn-outline-secondary btn-sm" @click="resetForm" :disabled="loading">
                Limpiar
              </button>
            </div>
          </form>
        </div>
      </div>

      <div class="col-12 col-xl-6">
        <div class="panel-card">
          <div class="list-header">
            <h2>Usuarios registrados</h2>
            <span class="users-count">{{ totalUsers }} registros</span>
          </div>

          <div class="table-responsive">
            <table class="table table-striped align-middle">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Módulos</th>
                  <th>Estado</th>
                  <th class="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="user in users" :key="user.uid">
                  <td>
                    <span class="usuario-fila">
                      <img v-if="user.foto" class="usuario-mini" :src="user.foto" alt="" />
                      <span v-else class="usuario-mini" aria-hidden="true">{{ (user.nombre || user.email || "?").slice(0, 1).toUpperCase() }}</span>
                      {{ user.nombre }} {{ user.apellido }}
                    </span>
                  </td>
                  <td>{{ user.email }}</td>
                  <td>{{ user.rol }}</td>
                  <td>
                    <div class="modules-cell">
                      <span
                        v-for="label in userModuleLabels(user)"
                        :key="`${user.uid}-${label}`"
                        class="module-pill"
                      >
                        {{ label }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span class="badge" :class="user.estado === 'activo' ? 'bg-success' : 'bg-secondary'">
                      {{ user.estado || "activo" }}
                    </span>
                  </td>
                  <td class="text-end">
                    <div class="acciones-usuario">
                      <button type="button" class="accion-icono" aria-label="Editar" :interestfor="hintId(user, 'editar')" :style="ancla(user, 'editar')" @click="editUser(user)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.2V21h3.8l11-11-3.8-3.8-11 11zM20.7 7a1 1 0 0 0 0-1.4L18.4 3.3a1 1 0 0 0-1.4 0L15.2 5.1l3.8 3.8L20.7 7z"/></svg>
                      </button>
                      <div :id="hintId(user, 'editar')" popover="hint" class="accion-hint" :style="anclaHint(user, 'editar')">Editar</div>

                      <button v-if="canPromoteUsers && user.rol !== 'admin'" type="button" class="accion-icono" aria-label="Hacer administrador" :interestfor="hintId(user, 'admin')" :style="ancla(user, 'admin')" @click="promoteToAdmin(user)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2 20 5.2v6.1c0 4.7-3.2 7.9-8 9.5-4.8-1.6-8-4.8-8-9.5V5.2l8-3z"/></svg>
                      </button>
                      <div v-if="canPromoteUsers && user.rol !== 'admin'" :id="hintId(user, 'admin')" popover="hint" class="accion-hint" :style="anclaHint(user, 'admin')">Hacer administrador</div>

                      <button type="button" class="accion-icono" aria-label="Nueva clave" :interestfor="hintId(user, 'clave')" :style="ancla(user, 'clave')" @click="restablecerClave(user)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 15a5 5 0 1 1 4.6-7H21v3h-2v2h-2v2h-2.6A5 5 0 0 1 8 15zm0-2.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"/></svg>
                      </button>
                      <div :id="hintId(user, 'clave')" popover="hint" class="accion-hint" :style="anclaHint(user, 'clave')">Nueva clave</div>

                      <button type="button" class="accion-icono" :aria-label="user.estado === 'activo' ? 'Inactivar' : 'Activar'" :interestfor="hintId(user, 'estado')" :style="ancla(user, 'estado')" @click="alternarEstado(user)">
                        <svg v-if="user.estado === 'activo'" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.2v14H7zm6.8 0H17v14h-3.2z"/></svg>
                        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 16.2 4.8 11.8 3.2 13.4l6 6 12-12-1.6-1.6z"/></svg>
                      </button>
                      <div :id="hintId(user, 'estado')" popover="hint" class="accion-hint" :style="anclaHint(user, 'estado')">{{ user.estado === "activo" ? "Inactivar" : "Activar" }}</div>

                      <button type="button" class="accion-icono accion-icono-peligro" aria-label="Eliminar" :interestfor="hintId(user, 'eliminar')" :style="ancla(user, 'eliminar')" @click="pedirEliminar(user)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h5v2H3V5h5l1-2zm1 6h2v9h-2zm4 0h2v9h-2zM7 9h2v9H7z"/></svg>
                      </button>
                      <div :id="hintId(user, 'eliminar')" popover="hint" class="accion-hint" :style="anclaHint(user, 'eliminar')">Eliminar</div>
                    </div>
                  </td>
                </tr>

                <tr v-if="!loading && users.length === 0">
                  <td colspan="6" class="text-center py-4">No hay usuarios registrados.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <dialog ref="claveDialog" class="users-dialog" aria-labelledby="clave-temporal-titulo" @close="claveTemporal = ''">
      <h1 id="clave-temporal-titulo">Contraseña temporal</h1>
      <p>Entrégala a {{ claveEmail }}. Deberá cambiarla al iniciar sesión.</p>
      <label for="clave-temporal">Contraseña</label>
      <input id="clave-temporal" :value="claveTemporal" readonly />
      <form method="dialog">
        <button value="listo" autofocus>Listo</button>
      </form>
    </dialog>

    <dialog ref="eliminarDialog" class="users-dialog" aria-labelledby="eliminar-titulo" @close="confirmarEliminar">
      <h1 id="eliminar-titulo">Eliminar usuario</h1>
      <p>Se eliminará {{ eliminarEmail }}.</p>
      <form method="dialog">
        <button value="cancelar" autofocus>Cancelar</button>
        <button value="eliminar">Eliminar</button>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.users-admin-page {
  min-height: 100vh;
  background: linear-gradient(115deg, #ecf7f2 0%, #f8fafc 52%, #e8f0ff 100%);
  padding: 28px;
}

.users-admin-header {
  margin-bottom: 20px;
}

.users-admin-header h1 {
  margin: 0;
  color: var(--color-titulo);
  font-size: 1rem;
  font-weight: 700;
}

.users-admin-header p {
  margin-top: 6px;
  color: #2e5f52;
}

.panel-card {
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 6px 24px rgba(23, 72, 59, 0.1);
  padding: 18px;
}

.panel-card h2 {
  color: var(--color-titulo);
  margin-bottom: 14px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.col-half {
  grid-column: span 1;
}

.col-full {
  grid-column: span 2;
}

.hc-usuario-tipos {
  min-inline-size: 0;
  margin: 0;
  padding: 0.45rem;
  border: 1px solid #d8e7e1;
  border-radius: 8px;
}

.hc-usuario-tipos legend {
  float: none;
  width: auto;
  padding: 0 0.25rem;
  font-size: 0.85rem;
  font-weight: 700;
}

.hc-usuario-tipos p {
  margin: 0 0 0.35rem;
}

@media (pointer: coarse) {
  .hc-usuario-tipos .module-checkbox {
    min-block-size: 2.75rem;
  }
}

.actions-row {
  display: flex;
  gap: 10px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.users-count {
  background: #d7efe6;
  color: #225f49;
  border-radius: 999px;
  padding: 4px 12px;
  font-weight: 600;
}

.modules-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.module-checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #d8e7e1;
  border-radius: 8px;
  padding: 6px 8px;
}

.modules-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.module-pill {
  display: inline-block;
  background: #eaf5f1;
  color: #1f5b4b;
  border: 1px solid #cce5dc;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 0.74rem;
  line-height: 1.2;
}

.usuario-ayuda {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
}

.usuario-foto,
.usuario-mini {
  inline-size: 1.7rem;
  block-size: 1.7rem;
  border-radius: 50%;
  object-fit: cover;
}

.usuario-foto {
  display: block;
  margin-top: 0.3rem;
  inline-size: 3rem;
  block-size: 3rem;
}

.usuario-fila {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.acciones-usuario {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
}

.acciones-usuario:has([interestfor]:is(:interest-source, .interest-source)) [interestfor] {
  --interest-delay-start: 0s;
  interest-delay-start: var(--interest-delay-start);
}

.accion-icono {
  display: grid;
  place-items: center;
  inline-size: 1.75rem;
  block-size: 1.75rem;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--color-primario) 35%, white);
  border-radius: 0.35rem;
  background: #fff;
  color: var(--color-primario);
  --interest-delay-start: 0.2s;
  --interest-delay-end: 0.1s;
  interest-delay-start: var(--interest-delay-start);
  interest-delay-end: var(--interest-delay-end);
}

.accion-icono svg {
  inline-size: 1rem;
  block-size: 1rem;
  fill: currentColor;
}

.accion-icono:hover,
.accion-icono:focus-visible {
  background: color-mix(in srgb, var(--color-primario) 12%, white);
}

.accion-icono-peligro {
  color: #9b1c1c;
  border-color: color-mix(in srgb, #9b1c1c 35%, white);
}

.accion-hint {
  padding: 0.2rem 0.45rem;
  border: 0;
  border-radius: 0.3rem;
  background: #1e2a26;
  color: #fff;
  font-size: 0.75rem;
  inset: auto;
  margin: 0;
  top: anchor(bottom);
  left: anchor(left);
}

.accion-hint:is(:popover-open, .\:popover-open) {
  display: block;
}

@supports not selector(:popover-open) {
  .accion-hint:not(.\:popover-open) {
    display: none;
  }
}

.usuario-mini {
  display: grid;
  place-items: center;
  flex: none;
  background: #d7efe6;
  color: #1f5b4b;
  font-size: 0.75rem;
  font-weight: 700;
}

.users-dialog {
  inline-size: min(22rem, calc(100vw - 1.5rem));
  margin: auto;
  padding: 0.75rem 0.85rem;
  border: 0;
  border-radius: 0.6rem;
}

.users-dialog[open] {
  display: grid;
  gap: 0.4rem;
}

.users-dialog h1 {
  margin: 0;
}

.users-dialog p,
.users-dialog label {
  margin: 0;
}

.users-dialog form {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}

.users-dialog:modal {
  overscroll-behavior: contain;
}

.users-dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgb(0 0 0 / 35%);
}

.profesional-section-title {
  background: linear-gradient(90deg, #1f6f78 0%, #2ea3b0 100%);
  color: #fff;
  border-radius: 8px;
  padding: 6px 14px;
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  margin-top: 4px;
}

@container pagina (inline-size < 40rem) {
  .users-admin-page {
    padding: 14px;
  }

  .col-half {
    grid-column: span 2;
  }

  .actions-row {
    flex-direction: column;
  }

  .modules-grid {
    grid-template-columns: 1fr;
  }
}
</style>
