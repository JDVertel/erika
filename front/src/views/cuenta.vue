<script>
import axios from "axios";
import { apiBaseUrl, authHeaders, changeOwnPassword, changeOwnPhoto, clearAuthSession, replaceCachedUser, uploadImage } from "@/api/session";
import { getCachedUserProfile } from "@/security/accessControl";

const ROLES = {
  admin: "Administrador",
  profesional: "Profesional",
  usuario: "Usuario",
};

export default {
  name: "Cuenta",
  data() {
    return {
      perfil: getCachedUserProfile(),
      fotoArchivo: null,
      fotoGuardando: false,
      fotoError: "",
      fotoMensaje: "",
      claveActual: "",
      claveNueva: "",
      claveConfirmacion: "",
      claveGuardando: false,
      claveError: "",
      claveMensaje: "",
      mostrarClaves: false,
      perfilListo: false,
      camposInvalidos: {},
      firmaAviso: "",
      firmaError: "",
      firmaArchivoInvalido: false,
      firmaGuardando: false,
      firmaTrazada: false,
    };
  },
  computed: {
    esProfesional() {
      return this.perfil?.rol === "profesional";
    },
    idProfesional() {
      return this.perfil?.uid || this.perfil?.id || "";
    },
    nombre() {
      const completo = [this.perfil?.nombre, this.perfil?.apellido].filter(Boolean).join(" ").trim();
      return completo || this.usuario || "Usuario";
    },
    usuario() {
      return this.perfil?.email || "";
    },
    rol() {
      return ROLES[this.perfil?.rol] || this.perfil?.rol || "Sin rol";
    },
    inicial() {
      return (this.nombre || "U").slice(0, 1).toUpperCase();
    },
    debeCambiarClave() {
      const valor = this.perfil?.debeCambiarClave;
      return valor === true || valor === 1 || valor === "1";
    },
    reglasClave() {
      const clave = this.claveNueva;
      return [
        { id: "largo", texto: "Mínimo 6 caracteres", ok: clave.length >= 6 },
        { id: "letra", texto: "Al menos una letra", ok: /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(clave) },
        { id: "numero", texto: "Al menos un número", ok: /\d/.test(clave) },
      ];
    },
    clavesCoinciden() {
      return this.reglasClave.every((regla) => regla.ok) && this.claveNueva === this.claveConfirmacion;
    },
  },
  async mounted() {
    await this.cargarUsuario();
    this.cargarFirma();
    if (window.CSS?.supports?.("selector(:user-invalid)")) {
      return;
    }
    this.$el.addEventListener("focusout", this.marcarRespaldo);
    this.$el.addEventListener("invalid", this.marcarRespaldo, true);
  },
  beforeUnmount() {
    this.$el.removeEventListener("focusout", this.marcarRespaldo);
    this.$el.removeEventListener("invalid", this.marcarRespaldo, true);
  },
  methods: {
    async cargarUsuario() {
      try {
        const { data } = await axios.get(`${apiBaseUrl}/api/auth/me`, { headers: authHeaders() });
        replaceCachedUser(data);
        this.publicarPerfil(data);
      } catch (error) {
        this.perfil = getCachedUserProfile();
      } finally {
        this.perfilListo = true;
      }
    },
    salirAlLogin() {
      clearAuthSession();
      window.dispatchEvent(new Event("fisio-perfil"));
      this.$router.push({ name: "login" });
    },
    publicarPerfil(perfil) {
      this.perfil = perfil;
      window.dispatchEvent(new Event("fisio-perfil"));
    },
    sincronizarClaves(forzar) {
      const confirma = this.$refs.claveConfirmacion;
      if (!confirma) {
        return;
      }
      const distinto = this.claveConfirmacion.length > 0 && this.claveNueva !== this.claveConfirmacion;
      const yaInteractuo = forzar || confirma.matches(":user-invalid") || confirma.classList.contains("user-invalid-fallback");
      confirma.setCustomValidity(distinto && yaInteractuo ? "La repetición no coincide con la contraseña nueva." : "");
    },
    actualizarCampo(evento) {
      this.sincronizarClaves();
      const campo = evento.target;
      if (!campo?.matches?.("input")) {
        return;
      }
      const invalido = campo.matches(":user-invalid") || campo.classList.contains("user-invalid-fallback");
      campo.setAttribute("aria-invalid", invalido ? "true" : "false");
      this.camposInvalidos = { ...this.camposInvalidos, [campo.id]: invalido };
    },
    marcarRespaldo(evento) {
      const campo = evento.target;
      if (!campo?.matches?.("input")) {
        return;
      }
      const invalido = !campo.validity.valid && (campo.value !== "" || evento.type === "invalid");
      campo.classList.toggle("user-invalid-fallback", invalido);
      this.actualizarCampo(evento);
    },
    descrito(id, ayuda, error) {
      return this.camposInvalidos[id] ? `${ayuda} ${error}` : ayuda;
    },
    async guardarFoto() {
      this.fotoGuardando = true;
      this.fotoError = "";
      this.fotoMensaje = "";
      try {
        const url = await uploadImage(this.fotoArchivo);
        const user = await changeOwnPhoto(url);
        this.publicarPerfil(user);
        this.fotoArchivo = null;
        if (this.$refs.fotoCuenta) {
          this.$refs.fotoCuenta.value = "";
        }
        this.fotoMensaje = "Foto actualizada.";
      } catch (error) {
        this.fotoError = error?.response?.data?.error || "No se pudo guardar la foto.";
      } finally {
        this.fotoGuardando = false;
      }
    },
    async guardarClave() {
      this.sincronizarClaves(true);
      const formulario = this.$refs.claveForm;
      if (formulario && !formulario.checkValidity()) {
        formulario.reportValidity();
        const primero = formulario.querySelector(":invalid");
        primero?.focus();
        if (primero) {
          this.actualizarCampo({ target: primero });
        }
        this.claveError = primero?.validationMessage || "Revisa la contraseña nueva y su repetición.";
        return;
      }
      this.claveError = "";
      this.claveGuardando = true;
      this.claveError = "";
      this.claveMensaje = "";
      try {
        const user = await changeOwnPassword(this.claveActual, this.claveNueva, this.claveConfirmacion);
        this.publicarPerfil(user);
        this.claveMensaje = "Contraseña actualizada.";
        this.camposInvalidos = {};
        this.claveActual = "";
        this.claveNueva = "";
        this.claveConfirmacion = "";
        await this.$nextTick();
        this.$refs.claveConfirmacion?.setCustomValidity("");
        this.$refs.claveForm?.querySelectorAll("input").forEach((campo) => {
          campo.setCustomValidity("");
          campo.classList.remove("user-invalid-fallback");
          campo.setAttribute("aria-invalid", "false");
        });
        this.$refs.claveForm?.reset();
      } catch (error) {
        this.claveError = error?.response?.data?.error || "No se pudo cambiar la contraseña.";
      } finally {
        this.claveGuardando = false;
      }
    },
    lienzoFirma() {
      return this.$refs.firmaLienzo;
    },
    prepararLienzo() {
      const canvas = this.lienzoFirma();
      if (!canvas) {
        return;
      }
      const contexto = canvas.getContext("2d");
      contexto.fillStyle = "#fff";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      contexto.strokeStyle = "#1e2a26";
      contexto.lineWidth = 2.6;
      contexto.lineCap = "round";
      contexto.lineJoin = "round";
    },
    puntoFirma(evento) {
      const canvas = this.lienzoFirma();
      const caja = canvas.getBoundingClientRect();
      return {
        x: ((evento.clientX - caja.left) / caja.width) * canvas.width,
        y: ((evento.clientY - caja.top) / caja.height) * canvas.height,
      };
    },
    iniciarFirma(evento) {
      const canvas = this.lienzoFirma();
      canvas.setPointerCapture(evento.pointerId);
      const contexto = canvas.getContext("2d");
      const punto = this.puntoFirma(evento);
      contexto.beginPath();
      contexto.moveTo(punto.x, punto.y);
      this.firmaTrazada = true;
      this.firmaError = "";
      this.firmaArchivoInvalido = false;
    },
    moverFirma(evento) {
      if (!evento.currentTarget.hasPointerCapture(evento.pointerId)) {
        return;
      }
      const contexto = this.lienzoFirma().getContext("2d");
      const puntos = evento.getCoalescedEvents ? evento.getCoalescedEvents() : [evento];
      puntos.forEach((puntoEvento) => {
        const punto = this.puntoFirma(puntoEvento);
        contexto.lineTo(punto.x, punto.y);
      });
      contexto.stroke();
    },
    pintarFirma(origen) {
      const canvas = this.lienzoFirma();
      if (!canvas || !origen) {
        return;
      }
      const imagen = new Image();
      imagen.onload = () => {
        const contexto = canvas.getContext("2d");
        contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
        this.firmaTrazada = true;
      };
      imagen.src = origen;
    },
    async cargarFirma() {
      if (!this.esProfesional || !this.idProfesional) {
        return;
      }
      this.firmaTrazada = false;
      this.prepararLienzo();
      try {
        const { data } = await axios.get(
          `${apiBaseUrl}/api/profesionales/${this.idProfesional}`,
          { headers: authHeaders() }
        );
        if (data?.firma) {
          this.pintarFirma(data.firma);
        }
      } catch (error) {
        this.firmaAviso = "";
      }
    },
    limpiarFirma() {
      this.firmaTrazada = false;
      this.firmaAviso = "";
      this.firmaError = "";
      this.firmaArchivoInvalido = false;
      if (this.$refs.firmaArchivo) {
        this.$refs.firmaArchivo.value = "";
      }
      this.prepararLienzo();
    },
    cargarArchivoFirma(evento) {
      const archivo = evento.target.files?.[0] || null;
      if (!archivo) {
        return;
      }
      const tipos = ["image/png", "image/jpeg", "image/webp"];
      if (!tipos.includes(archivo.type) || archivo.size > 2 * 1024 * 1024) {
        this.firmaArchivoInvalido = true;
        this.firmaError = tipos.includes(archivo.type)
          ? "La imagen supera 2 MB. Elige un archivo más liviano."
          : "Usa una imagen PNG, JPG o WebP.";
        this.firmaAviso = "";
        evento.target.value = "";
        this.$nextTick(() => this.$refs.firmaArchivo?.focus());
        return;
      }
      const url = URL.createObjectURL(archivo);
      const imagen = new Image();
      imagen.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = this.lienzoFirma();
        this.prepararLienzo();
        const contexto = canvas.getContext("2d");
        const escala = Math.min(canvas.width / imagen.width, canvas.height / imagen.height);
        const ancho = imagen.width * escala;
        const alto = imagen.height * escala;
        contexto.drawImage(imagen, (canvas.width - ancho) / 2, (canvas.height - alto) / 2, ancho, alto);
        this.firmaTrazada = true;
        this.firmaArchivoInvalido = false;
        this.firmaError = "";
        this.firmaAviso = "Imagen lista. Guarda la firma para usarla en la historia clínica.";
        evento.target.value = "";
      };
      imagen.onerror = () => {
        URL.revokeObjectURL(url);
        this.firmaArchivoInvalido = true;
        this.firmaError = "No se pudo leer esa imagen.";
        this.firmaAviso = "";
        evento.target.value = "";
        this.$nextTick(() => this.$refs.firmaArchivo?.focus());
      };
      imagen.src = url;
    },
    firmaParaGuardar() {
      const canvas = this.lienzoFirma();
      let datos = canvas.toDataURL("image/png");
      if (datos.length <= 180000) {
        return datos;
      }
      const reducido = document.createElement("canvas");
      const contexto = reducido.getContext("2d");
      let ancho = canvas.width;
      let alto = canvas.height;
      while (datos.length > 180000 && ancho > 200) {
        ancho = Math.round(ancho * 0.85);
        alto = Math.round(alto * 0.85);
        reducido.width = ancho;
        reducido.height = alto;
        contexto.fillStyle = "#fff";
        contexto.fillRect(0, 0, ancho, alto);
        contexto.drawImage(canvas, 0, 0, ancho, alto);
        datos = reducido.toDataURL("image/png");
      }
      return datos;
    },
    async guardarFirma() {
      if (!this.firmaTrazada) {
        this.firmaError = "Dibuja la firma o carga una imagen antes de guardarla.";
        this.firmaAviso = "";
        this.$nextTick(() => this.lienzoFirma()?.focus());
        return;
      }
      const firma = this.firmaParaGuardar();
      if (firma.length > 180000) {
        this.firmaError = "La imagen sigue siendo demasiado grande. Usa una firma más simple.";
        this.$nextTick(() => this.$refs.firmaArchivo?.focus());
        return;
      }
      this.firmaGuardando = true;
      this.firmaError = "";
      this.firmaAviso = "";
      try {
        await axios.put(
          `${apiBaseUrl}/api/profesionales/${this.idProfesional}/firma`,
          { firma },
          { headers: authHeaders() }
        );
        this.firmaAviso = "Firma guardada. Ya puedes cerrar la historia clínica.";
      } catch (error) {
        this.firmaError = error?.response?.data?.error || "No se pudo guardar la firma.";
        this.$nextTick(() => this.$refs.firmaError?.focus());
      } finally {
        this.firmaGuardando = false;
      }
    },
  },
};
</script>

<template>
  <main class="cuenta">
    <header class="cuenta-cabecera">
      <p class="cuenta-kicker">{{ rol }}</p>
      <h1>Tu cuenta</h1>
      <button v-if="debeCambiarClave" type="button" class="btn btn-sm btn-outline-secondary" @click="salirAlLogin">Salir y volver al login</button>
      <p v-if="usuario" class="cuenta-usuario">{{ usuario }}</p>
    </header>

    <p v-if="debeCambiarClave" id="cuenta-aviso" class="cuenta-aviso">
      Debes cambiar la contraseña temporal antes de continuar.
    </p>

    <div class="cuenta-rejilla">
      <form v-if="!debeCambiarClave" class="cuenta-tarjeta cuenta-perfil" @submit.prevent="guardarFoto">
        <div class="cuenta-media">
          <div class="cuenta-media-vista">
            <img v-if="perfil?.foto" class="cuenta-foto" :src="perfil.foto" :alt="`Foto de ${nombre}`" />
            <span v-else class="cuenta-foto cuenta-foto-letra" aria-hidden="true">{{ inicial }}</span>
            <p class="cuenta-nombre">{{ nombre }}</p>
            <p v-if="usuario" class="cuenta-usuario">{{ usuario }}</p>
          </div>
          <div class="cuenta-media-controles">
            <div class="cuenta-campo">
              <label class="form-label" for="foto-cuenta">Nueva imagen</label>
              <input
                id="foto-cuenta"
                ref="fotoCuenta"
                class="form-control form-control-sm"
                name="foto"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                required
                aria-invalid="false"
                @change="fotoArchivo = $event.target.files?.[0] || null"
              />
            </div>
            <div class="cuenta-acciones">
              <button type="submit" class="btn btn-sm btn-marca" :disabled="fotoGuardando">{{ fotoGuardando ? "Guardando…" : "Guardar foto" }}</button>
            </div>
          </div>
        </div>
        <p v-if="fotoError" class="alert alert-danger" role="alert">{{ fotoError }}</p>
        <p v-if="fotoMensaje" class="alert alert-success">{{ fotoMensaje }}</p>
      </form>

      <form v-if="perfilListo" ref="claveForm" class="cuenta-tarjeta" autocomplete="off" @submit.prevent="guardarClave">
        <fieldset class="cuenta-claves" :class="{ 'cuenta-claves-nueva': debeCambiarClave }">
          <legend>{{ debeCambiarClave ? "Nueva contraseña" : "Contraseña" }}</legend>
          <div v-if="!debeCambiarClave" class="cuenta-campo">
            <label class="form-label" for="clave-actual">Contraseña actual</label>
            <p id="clave-actual-ayuda" class="cuenta-ayuda">La que usas para entrar.</p>
            <input
              id="clave-actual"
              v-model="claveActual"
              class="form-control form-control-sm"
              name="current-password"
              :type="mostrarClaves ? 'text' : 'password'"
              autocomplete="current-password"
              enterkeyhint="next"
              required
              aria-invalid="false"
              :aria-describedby="descrito('clave-actual', 'clave-actual-ayuda', 'clave-actual-error')"
              @blur="actualizarCampo"
              @input="actualizarCampo"
              @invalid="actualizarCampo"
            />
            <p id="clave-actual-error" class="cuenta-error-campo">Escribe la contraseña actual.</p>
          </div>
          <div class="cuenta-campo">
            <label class="form-label" for="clave-nueva">Contraseña nueva</label>
            <ul id="clave-reglas" class="cuenta-reglas">
              <li v-for="regla in reglasClave" :key="regla.id" :class="{ 'cuenta-regla-ok': regla.ok }">
                <span aria-hidden="true">{{ regla.ok ? "✓" : "○" }}</span>
                {{ regla.texto }}
              </li>
            </ul>
            <input
              id="clave-nueva"
              v-model="claveNueva"
              class="form-control form-control-sm"
              name="new-password"
              :type="mostrarClaves ? 'text' : 'password'"
              autocomplete="new-password"
              enterkeyhint="next"
              minlength="6"
              pattern="(?=.*\d)(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]).{6,}"
              required
              aria-invalid="false"
              :aria-describedby="descrito('clave-nueva', 'clave-reglas', 'clave-nueva-error')"
              :autofocus="debeCambiarClave || undefined"
              @blur="actualizarCampo"
              @input="actualizarCampo"
              @invalid="actualizarCampo"
            />
            <p id="clave-nueva-error" class="cuenta-error-campo">Usa al menos 6 caracteres, una letra y un número.</p>
          </div>
          <div class="cuenta-campo">
            <label class="form-label" for="clave-confirmacion">Repite la contraseña nueva</label>
            <p id="clave-confirmacion-ayuda" class="cuenta-ayuda">Debe ser igual a la contraseña nueva.</p>
            <input
              id="clave-confirmacion"
              ref="claveConfirmacion"
              v-model="claveConfirmacion"
              class="form-control form-control-sm"
              name="new-password-confirm"
              :type="mostrarClaves ? 'text' : 'password'"
              autocomplete="new-password"
              enterkeyhint="done"
              required
              aria-invalid="false"
              :aria-describedby="descrito('clave-confirmacion', clavesCoinciden ? 'clave-coincide' : 'clave-confirmacion-ayuda', 'clave-confirmacion-error')"
              @blur="actualizarCampo"
              @input="actualizarCampo"
              @invalid="actualizarCampo"
            />
            <p id="clave-coincide" class="cuenta-coincide" role="status">
              <span v-if="clavesCoinciden"><span aria-hidden="true">✓</span> Las dos contraseñas coinciden.</span>
            </p>
            <p id="clave-confirmacion-error" class="cuenta-error-campo">La repetición debe ser igual a la contraseña nueva.</p>
          </div>
        </fieldset>
        <p v-if="claveError" class="alert alert-danger" role="alert">{{ claveError }}</p>
        <p v-if="claveMensaje" class="alert alert-success">{{ claveMensaje }}</p>
        <div class="cuenta-acciones">
          <button type="button" class="btn btn-sm btn-outline-secondary" @click="mostrarClaves = !mostrarClaves">{{ mostrarClaves ? "Ocultar contraseñas" : "Mostrar contraseñas" }}</button>
          <button type="submit" class="btn btn-sm btn-marca" :disabled="claveGuardando">{{ claveGuardando ? "Guardando…" : "Guardar contraseña" }}</button>
        </div>
      </form>

      <form v-if="esProfesional && !debeCambiarClave" class="cuenta-tarjeta cuenta-firma-panel" @submit.prevent="guardarFirma">
        <fieldset>
          <legend>Firma</legend>
          <div class="cuenta-media">
            <div class="cuenta-media-vista">
              <canvas
                ref="firmaLienzo"
                class="cuenta-firma"
                width="640"
                height="160"
                tabindex="0"
                aria-label="Área para dibujar la firma"
                :aria-invalid="firmaError ? 'true' : 'false'"
                :aria-describedby="firmaError ? 'firma-ayuda firma-error' : 'firma-ayuda'"
                @pointerdown="iniciarFirma"
                @pointermove="moverFirma"
              ></canvas>
            </div>
            <div class="cuenta-media-controles">
              <p id="firma-ayuda" class="cuenta-ayuda">Dibuja la firma o carga una imagen. Hace falta para cerrar una historia clínica.</p>
              <div class="cuenta-campo">
                <label class="form-label" for="firma-archivo">Cargar imagen</label>
                <input
                  id="firma-archivo"
                  ref="firmaArchivo"
                  class="form-control form-control-sm"
                  name="firma"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  :aria-invalid="firmaArchivoInvalido ? 'true' : 'false'"
                  :aria-describedby="firmaError ? 'firma-ayuda firma-error' : 'firma-ayuda'"
                  @change="cargarArchivoFirma"
                />
              </div>
              <div class="cuenta-acciones">
                <button type="button" class="btn btn-sm btn-outline-secondary" @click="limpiarFirma">Borrar</button>
                <button type="submit" class="btn btn-sm btn-marca" :disabled="firmaGuardando">{{ firmaGuardando ? "Guardando…" : "Guardar firma" }}</button>
              </div>
              <p v-if="firmaError" id="firma-error" ref="firmaError" class="alert alert-danger" tabindex="-1">{{ firmaError }}</p>
              <p v-if="firmaAviso" class="alert alert-success">{{ firmaAviso }}</p>
            </div>
          </div>
        </fieldset>
      </form>
    </div>
  </main>
</template>

<style scoped>
.cuenta {
  container: cuenta / inline-size;
  inline-size: 100%;
  max-inline-size: none;
  display: grid;
  gap: 0.65rem;
  min-inline-size: 0;
}

.cuenta-cabecera h1 {
  margin: 0;
  color: var(--color-titulo, var(--color-primario));
  text-wrap: balance;
}

.cuenta-kicker,
.cuenta-nombre {
  margin: 0;
  color: var(--color-primario);
  font-weight: 800;
}

.cuenta-kicker {
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.cuenta-nombre {
  text-wrap: balance;
}

.cuenta-usuario {
  margin: 0.15rem 0 0;
  color: var(--color-texto, #1e2a26);
  font-size: 0.8rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.cuenta-ayuda,
.cuenta-aviso,
.cuenta-error-campo {
  margin: 0;
  text-wrap: pretty;
  font-size: 0.75rem;
}

.cuenta-error-campo {
  display: none;
}

.cuenta-reglas {
  display: grid;
  gap: 0.12rem;
  margin: 0;
  padding: 0;
  list-style: none;
  color: #3d4a46;
  font-size: 0.75rem;
}

.cuenta-regla-ok {
  color: var(--color-primario);
  font-weight: 700;
}

.cuenta-campo:has(:user-invalid) .cuenta-reglas li:not(.cuenta-regla-ok),
.cuenta-campo:has(.user-invalid-fallback) .cuenta-reglas li:not(.cuenta-regla-ok) {
  color: #9b1c1c;
  font-weight: 700;
}

.cuenta-coincide {
  min-block-size: 1.1rem;
  margin: 0;
  color: var(--color-primario);
  font-size: 0.75rem;
  font-weight: 700;
}

.cuenta-aviso,
.cuenta-error,
.cuenta-error-campo {
  color: #9b1c1c;
  font-weight: 700;
}

.cuenta-ok {
  color: var(--color-primario);
  font-weight: 700;
}

.cuenta-error-campo {
  display: none;
}

.cuenta-rejilla {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 0.65rem;
}

.cuenta-tarjeta {
  inline-size: 100%;
  min-inline-size: 0;
  padding: 0.7rem 0.8rem;
  border: 0;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 6px 24px rgba(23, 72, 59, 0.1);
  display: grid;
  gap: 0.35rem;
  align-content: start;
}

.cuenta-tarjeta fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  min-inline-size: 0;
  display: grid;
  gap: 0.45rem;
}

.cuenta-tarjeta legend {
  float: none;
  width: auto;
  padding: 0;
  margin-block-end: 0.1rem;
  color: var(--color-titulo);
  font-size: 1rem;
  font-weight: 700;
}

.cuenta-campo {
  min-inline-size: 0;
  display: grid;
  gap: 0.15rem;
}

.cuenta .form-label {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 650;
}

.cuenta .form-control {
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 1.85rem;
  padding-block: 0.15rem;
  font-size: 0.85rem;
}

.cuenta .alert {
  margin: 0;
  padding: 0.3rem 0.55rem;
  font-size: 0.8rem;
}

.cuenta input:user-invalid,
.cuenta input.user-invalid-fallback {
  border-color: #9b1c1c;
  outline: 2px solid #9b1c1c;
}

.cuenta-campo:has(:user-invalid) .cuenta-error-campo,
.cuenta-campo:has(.user-invalid-fallback) .cuenta-error-campo {
  display: block;
}

.cuenta :focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.cuenta-media {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 0.75rem;
}

.cuenta-media-vista,
.cuenta-media-controles {
  min-inline-size: 0;
}

.cuenta-media-vista {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.cuenta-media-controles {
  display: grid;
  align-content: center;
  gap: 0.4rem;
}

.cuenta-claves {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.cuenta-claves-nueva {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.cuenta-claves legend {
  grid-column: 1 / -1;
}

.cuenta-foto {
  display: block;
  inline-size: auto;
  block-size: auto;
  max-inline-size: 100%;
  max-block-size: 8rem;
  object-fit: contain;
  border-radius: 0.35rem;
}

.cuenta-foto-letra {
  inline-size: 3rem;
  block-size: 3rem;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--color-primario) 18%, white);
  color: var(--color-titulo, var(--color-primario));
  font-weight: 800;
}

.cuenta-acciones {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.4rem;
}

.cuenta .btn {
  min-block-size: 1.85rem;
  padding: 0.15rem 0.7rem;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  font-weight: 650;
}

.cuenta .btn-marca {
  border: 0;
  background: var(--color-primario);
  color: #fff;
  color: contrast-color(var(--color-primario));
}

.cuenta .btn-marca:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-primario) 82%, black);
}

.cuenta .btn:disabled {
  opacity: 0.65;
}

.cuenta-firma {
  display: block;
  inline-size: 100%;
  block-size: auto;
  aspect-ratio: 640 / 160;
  max-block-size: none;
  object-fit: contain;
  touch-action: none;
  background: #fff;
  border: 1px solid color-mix(in srgb, var(--color-primario) 35%, white);
  border-radius: 0.45rem;
  cursor: crosshair;
}

.cuenta-firma[aria-invalid="true"] {
  outline: 2px solid #9b1c1c;
  outline-offset: 2px;
}

@container cuenta (inline-size < 40rem) {
  .cuenta-media,
  .cuenta-claves {
    grid-template-columns: minmax(0, 1fr);
  }
}

</style>
