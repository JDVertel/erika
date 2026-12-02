<script>
import { mapState } from "vuex";
import { clearAuthSession } from "@/api/session";
import { apariencia as tema } from "@/theme";
import {
  getCachedUserProfile,
  hasModuleAccess,
  perfilDebeCambiarClave,
} from "@/security/accessControl";

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000;
const ACTIVITY_EVENTS = ["click", "keydown", "mousemove", "scroll", "touchstart"];

export default {
  name: "SidebarLayout",
  components: {},
  props: {
    params: {
      type: Array,
      default: () => [], // Valor por defecto si no se pasa nada
    },
  },
  data() {
    return {
      isNavbarOpen: false,
      imagenlogo: "./../assets/logo.png",
      inactivityTimerId: null,
      sessionProfile: getCachedUserProfile(),
      grupoAbierto: { usuario: false, agenda: false, vitrina: false },
    };
  },
  methods: {
    mapAction() {
      // Completar acción según necesidad
    },
    toggleNavbar() {
      this.isNavbarOpen = !this.isNavbarOpen;
    },
    toggleNavbarCloset() {
      this.isNavbarOpen = false;
    },
    openMenuIfRequested() {
      if (this.$route?.query?.openMenu === "1") {
        this.isNavbarOpen = true;
        const { openMenu, ...restQuery } = this.$route.query;
        this.$router.replace({ query: restQuery });
      }
    },
    alternarGrupo(nombre) {
      this.grupoAbierto = { ...this.grupoAbierto, [nombre]: !this.grupoAbierto[nombre] };
    },
    abrirGrupoActual() {
      const ruta = this.$route?.path || "";
      this.grupoAbierto = {
        usuario: ruta.startsWith("/profesional") || ruta.startsWith("/cuenta"),
        agenda: ruta.startsWith("/agendas") || ruta.startsWith("/reservas"),
        vitrina: ruta.startsWith("/vitrina") || ruta.startsWith("/inventario") || ruta.startsWith("/ventas"),
      };
    },
    reservasRoute() {
      const profile = getCachedUserProfile();
      return `/reservas/${profile?.uid || ""}`;
    },
    canAccess(moduleKey) {
      const profile = this.sessionProfile || getCachedUserProfile();
      return hasModuleAccess(profile, moduleKey);
    },
    syncSessionProfile() {
      this.sessionProfile = getCachedUserProfile();
    },
    clearInactivityTimer() {
      if (this.inactivityTimerId) {
        clearTimeout(this.inactivityTimerId);
        this.inactivityTimerId = null;
      }
    },
    scheduleInactivityTimer() {
      this.clearInactivityTimer();
      if (!this.hasActiveSession) {
        return;
      }
      this.inactivityTimerId = setTimeout(() => {
        this.performLogout(true);
      }, INACTIVITY_TIMEOUT_MS);
    },
    handleUserActivity() {
      if (!this.hasActiveSession) {
        return;
      }
      this.scheduleInactivityTimer();
    },
    async performLogout(isAutomatic = false) {
      this.clearInactivityTimer();
      clearAuthSession();
      this.sessionProfile = null;

      if (this.$route.name !== "login") {
        await this.$router.push({
          name: "login",
          query: isAutomatic ? { sessionExpired: "1" } : {},
        });
      }
    },
    attachActivityListeners() {
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.addEventListener(eventName, this.handleUserActivity, { passive: true });
      });
    },
    detachActivityListeners() {
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, this.handleUserActivity);
      });
    },
  },
  computed: {
    tema() {
      return tema;
    },
    ...mapState("Auth", ["rol", "id_ips", "id_user", "DataPagina"]),
    sloganBarra() {
      const texto = this.DataPagina?.[0]?.slogan;
      return texto && String(texto).trim() ? texto : "Tu recuperación es nuestro objetivo !";
    },
    hasActiveSession() {
      return Boolean(this.sessionProfile);
    },
    claveObligatoria() {
      return perfilDebeCambiarClave(this.sessionProfile);
    },
    isHome() {
      return this.$route?.name === "home";
    },
    isAdminSession() {
      return this.sessionProfile?.rol === "admin";
    },
    sessionDisplayName() {
      if (!this.sessionProfile) {
        return "Invitado";
      }

      const fullName = [this.sessionProfile.nombre, this.sessionProfile.apellido]
        .filter(Boolean)
        .join(" ")
        .trim();

      return fullName || this.sessionProfile.email || "Usuario autenticado";
    },
    sessionRoleLabel() {
      if (!this.sessionProfile?.rol) {
        return "Sin rol";
      }

      const roleMap = {
        admin: "Administrador",
        profesional: "Profesional",
        usuario: "Usuario",
      };

      return roleMap[this.sessionProfile.rol] || this.sessionProfile.rol;
    },
    sessionRoleClass() {
      const role = this.sessionProfile?.rol || "usuario";
      return `role-theme-${role}`;
    },
    sessionInitial() {
      return (this.sessionDisplayName || "U").slice(0, 1).toUpperCase();
    },

    // Determina si el grupo "Opciones principales" tiene al menos un ítem visible
    hasOpcionesPrincipales() {
      return (
        this.canAccess("users_admin") ||
        this.canAccess("informes") ||
        this.canAccess("hc") ||
        this.canAccess("parametros")
      );
    },
    hayMenuUsuario() {
      return this.canAccess("profesional") || this.hasActiveSession;
    },
    hayMenuAgenda() {
      return this.canAccess("agendas") || this.canAccess("reservas");
    },
    hayMenuVitrina() {
      return this.canAccess("vitrina") || this.canAccess("inventario") || this.canAccess("ventas");
    },
  },
  mounted() {
    this.syncSessionProfile();
    this.attachActivityListeners();
    this.scheduleInactivityTimer();
    this.abrirGrupoActual();
    this.openMenuIfRequested();
    window.addEventListener("fisio-perfil", this.syncSessionProfile);
  },
  watch: {
    $route() {
      this.syncSessionProfile();
      this.scheduleInactivityTimer();
      this.abrirGrupoActual();
      this.openMenuIfRequested();
    },
  },
  beforeUnmount() {
    this.clearInactivityTimer();
    this.detachActivityListeners();
    window.removeEventListener("fisio-perfil", this.syncSessionProfile);
  },
};
</script>

<template>
  <div>
    <div class="layout-wrapper">
      <!-- Overlay -->
      <div v-if="isNavbarOpen && !claveObligatoria" class="sidebar-overlay" @click="toggleNavbar"></div>

      <!-- Sidebar -->
      <nav v-if="!claveObligatoria" id="sidebar" :class="{ active: isNavbarOpen }">
        <div class="sidebar-header">
          <div class="d-flex justify-content-between align-items-center">
            <div class="sidebar-brand">
              <img v-if="tema.logoMenu" :src="tema.logoMenu" alt="Logo del menú" class="sidebar-logo" />
              <h3>FisioApp</h3>
            </div>
            <button class="btn-close btn-close-white" @click="toggleNavbar"></button>
          </div>
        </div>

        <ul class="list-unstyled components">
          <li v-if="canAccess('home')">
            <router-link to="/" @click="toggleNavbar" class="nav-link menu-home">
              <span>Home</span>
            </router-link>
          </li>
          <li v-if="canAccess('about')">
            <router-link to="/about" @click="toggleNavbar" class="nav-link menu-about">
              <span>About</span>
            </router-link>
          </li>
          <li>
            <router-link to="/reservas-virtuales" @click="toggleNavbar" class="nav-link menu-reservas">
              <span>Reservas virtuales</span>
            </router-link>
          </li>
          <li v-if="!hasActiveSession">
            <router-link to="/login" @click="toggleNavbar" class="nav-link menu-login">
              <span>Login</span>
            </router-link>
          </li>

          <template v-if="hasActiveSession">
            <template v-if="hasOpcionesPrincipales">
              <li class="menu-separator"></li>
              <li class="menu-section-title">Opciones principales</li>
            </template>
            <li v-if="canAccess('users_admin')">
              <router-link to="/dashboard/usuarios" @click="toggleNavbar" class="nav-link menu-usuarios">
                <span>Usuarios</span>
              </router-link>
            </li>
            <li v-if="isAdminSession">
              <router-link to="/pacientes" @click="toggleNavbar" class="nav-link menu-pacientes">
                <span>Pacientes</span>
              </router-link>
            </li>
            <li v-if="canAccess('informes')">
              <router-link to="/informes" @click="toggleNavbar" class="nav-link menu-informes">
                <span>Informes</span>
              </router-link>
            </li>
            <li v-if="canAccess('hc')">
              <router-link to="/buscar_hc" @click="toggleNavbar" class="nav-link menu-historia">
                <span>Historia Clínica</span>
              </router-link>
            </li>
            <li v-if="canAccess('parametros')">
              <router-link to="/parametros" @click="toggleNavbar" class="nav-link menu-parametros">
                <span>Parámetros</span>
              </router-link>
            </li>

            <li v-if="hayMenuUsuario" class="menu-grupo">
              <button type="button" class="nav-link menu-grupo-boton menu-usuarios" :aria-expanded="grupoAbierto.usuario ? 'true' : 'false'" aria-controls="menu-usuario" @click="alternarGrupo('usuario')">
                <span>Usuario</span>
              </button>
              <ul id="menu-usuario" :hidden="grupoAbierto.usuario ? null : true">
                <li v-if="canAccess('profesional')">
                  <router-link to="/profesional" @click="toggleNavbar" class="nav-link menu-profesional">
                    <span>Profesional</span>
                  </router-link>
                </li>
                <li>
                  <router-link to="/cuenta" @click="toggleNavbar" class="nav-link menu-cuenta">
                    <span>Tu cuenta · {{ sessionDisplayName }}</span>
                  </router-link>
                </li>
              </ul>
            </li>
            <li v-if="hayMenuAgenda" class="menu-grupo">
              <button type="button" class="nav-link menu-grupo-boton menu-agendas" :aria-expanded="grupoAbierto.agenda ? 'true' : 'false'" aria-controls="menu-agenda" @click="alternarGrupo('agenda')">
                <span>Agenda</span>
              </button>
              <ul id="menu-agenda" :hidden="grupoAbierto.agenda ? null : true">
                <li v-if="canAccess('agendas')">
                  <router-link to="/agendas" @click="toggleNavbar" class="nav-link menu-agendas">
                    <span>Agendas</span>
                  </router-link>
                </li>
                <li v-if="canAccess('reservas')">
                  <router-link :to="reservasRoute()" @click="toggleNavbar" class="nav-link menu-reservas">
                    <span>Reservas</span>
                  </router-link>
                </li>
              </ul>
            </li>
            <li v-if="hayMenuVitrina" class="menu-grupo">
              <button type="button" class="nav-link menu-grupo-boton menu-vitrina" :aria-expanded="grupoAbierto.vitrina ? 'true' : 'false'" aria-controls="menu-vitrina" @click="alternarGrupo('vitrina')">
                <span>Vitrina</span>
              </button>
              <ul id="menu-vitrina" :hidden="grupoAbierto.vitrina ? null : true">
                <li v-if="canAccess('vitrina')">
                  <router-link to="/vitrina" @click="toggleNavbar" class="nav-link menu-vitrina">
                    <span>Vitrina</span>
                  </router-link>
                </li>
                <li v-if="canAccess('inventario')">
                  <router-link to="/inventario" @click="toggleNavbar" class="nav-link menu-inventario">
                    <span>Inventario</span>
                  </router-link>
                </li>
                <li v-if="canAccess('ventas')">
                  <router-link to="/ventas" @click="toggleNavbar" class="nav-link menu-facturar">
                    <span>Facturar</span>
                  </router-link>
                </li>
              </ul>
            </li>
          </template>
        </ul>
      </nav>

      <!-- Main Content -->
      <div id="content">
        <!-- Top Navigation -->
        <nav v-if="!isHome && !claveObligatoria" class="navbar navbar-expand-lg session-topbar">
          <div class="container-fluid">
            <button type="button" id="sidebarCollapse" class="btn" @click="toggleNavbar">
              <span class="navbar-toggler-icon"> </span>
            </button>
            <span class="navbar-text barra-slogan">{{ sloganBarra }}</span>
          </div>
        </nav>
        <button
          v-if="isHome && !hasActiveSession && !claveObligatoria"
          type="button"
          class="inicio-menu"
          aria-label="Abrir menú"
          @click="toggleNavbar"
        >
          <span class="inicio-menu-icono" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>
          </span>
        </button>

        <div v-if="isHome && hasActiveSession" class="session-banner session-banner-top" :class="sessionRoleClass">
          <button v-if="!claveObligatoria" type="button" class="inicio-menu inicio-menu-en-barra" aria-label="Abrir menú" @click="toggleNavbar">
            <span class="inicio-menu-icono" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>
            </span>
          </button>
          <div class="session-banner-side">
            <span class="session-avatar-button">
              <img v-if="sessionProfile.foto" class="session-avatar" :src="sessionProfile.foto" :alt="`Foto de ${sessionDisplayName}`" />
              <span v-else class="session-avatar session-avatar-letra" aria-hidden="true">{{ sessionInitial }}</span>
            </span>
            <div class="session-banner-copy">
              <span class="session-banner-user">{{ sessionDisplayName }}</span>
              <span class="session-banner-role">{{ sessionRoleLabel }}</span>
            </div>
            <button type="button" class="session-banner-button" @click="performLogout(false)">Salir</button>
          </div>
        </div>

        <!-- Main Content -->
        <div class="content-body" :class="{ 'content-body-inicio': isHome }">
          <slot></slot>
        </div>

        <!-- Barra de sesión activa en el resto de páginas -->
        <div v-if="!isHome && hasActiveSession" class="session-banner" :class="sessionRoleClass">
          <div class="session-banner-side">
            <span class="session-avatar-button">
              <img v-if="sessionProfile.foto" class="session-avatar" :src="sessionProfile.foto" :alt="`Foto de ${sessionDisplayName}`" />
              <span v-else class="session-avatar session-avatar-letra" aria-hidden="true">{{ sessionInitial }}</span>
            </span>
            <div class="session-banner-copy">
              <span class="session-banner-user">{{ sessionDisplayName }}</span>
              <span class="session-banner-role">{{ sessionRoleLabel }}</span>
            </div>
            <button type="button" class="session-banner-button" @click="performLogout(false)">Salir</button>
          </div>
        </div>


      </div>
    </div>
  </div>
</template>

<style scoped>
.layout-wrapper {
  position: relative;
  min-height: 100vh;
}

/* Menú lateral. Todo se mide en em sobre --tamano-menu (configurador de
   Apariencia → "Tamaño del menú"), así un solo valor escala ancho, márgenes,
   iconos y textos. */
.sidebar-overlay {
  position: fixed;
  inset: 0;
  background-color: rgb(0 0 0 / 0.42);
  backdrop-filter: blur(2px);
  z-index: 1040;
}

@media (prefers-reduced-motion: no-preference) {
  .sidebar-overlay {
    animation: menu-velo 0.22s ease-out;
  }
}

@keyframes menu-velo {
  from {
    opacity: 0;
  }
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.6em;
  min-width: 0;
}

.sidebar-logo {
  width: 2.1em;
  height: 2.1em;
  object-fit: contain;
  border-radius: 0.45em;
  background: #fff;
}

#sidebar {
  --menu-tinta: var(--color-menu, #fff);
  --menu-hover: color-mix(in srgb, var(--menu-tinta) 13%, transparent);
  --menu-activo: color-mix(in srgb, var(--menu-tinta) 20%, transparent);
  container: menu / inline-size;
  position: fixed;
  inset-block-start: 0;
  inset-inline-start: 0;
  z-index: 1050;
  display: flex;
  flex-direction: column;
  inline-size: 15.5em;
  block-size: 100vh;
  block-size: 100dvh;
  overflow: hidden;
  font-size: var(--tamano-menu, 0.875rem);
  background: linear-gradient(to bottom, color-mix(in srgb, var(--color-primario) 92%, white), var(--color-primario) 30%, color-mix(in srgb, var(--color-primario) 88%, black));
  color: var(--menu-tinta);
  border-start-end-radius: 1.1em;
  border-end-end-radius: 1.1em;
  box-shadow: none;
  transform: translateX(calc(-100% - 1rem));
  visibility: hidden;
  transition: transform 0.28s cubic-bezier(0.22, 0.8, 0.3, 1), box-shadow 0.28s, visibility 0s linear 0.28s;
}

#sidebar.active {
  transform: none;
  visibility: visible;
  box-shadow: 0.25em 0 1.6em rgb(0 0 0 / 0.22);
  transition: transform 0.28s cubic-bezier(0.22, 0.8, 0.3, 1), box-shadow 0.28s, visibility 0s;
}

.sidebar-header {
  flex: none;
  padding: 1em 1em 0.9em;
  background: color-mix(in srgb, var(--color-primario) 78%, black);
}

#sidebar ul.components {
  flex: 1 1 auto;
  min-block-size: 0;
  margin: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.6em 0.55em 1em;
  scroll-padding-block-end: 1em;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--menu-tinta) 45%, transparent) transparent;
}

.sidebar-header :is(h3, h3[class]) {
  color: inherit;
  margin: 0;
  padding: 0;
  font-size: 1.1em !important;
  line-height: 1.25;
}

#sidebar ul {
  padding: 0;
  list-style: none;
}

#sidebar ul li {
  margin-block-end: 0.15em;
}

.menu-separator {
  border-top: 1px solid color-mix(in srgb, var(--menu-tinta) 22%, transparent);
  margin: 0.7em 0.6em;
}

.menu-grupo > ul {
  margin: 0.1em 0 0.3em;
  padding-inline-start: 0.85em;
  border-inline-start: 1px solid color-mix(in srgb, var(--menu-tinta) 18%, transparent);
  margin-inline-start: 1.3em;
}

.menu-grupo > ul[hidden] {
  display: none;
}

.menu-grupo-boton::after {
  content: "";
  flex: none;
  margin-inline-start: auto;
  inline-size: 0.42em;
  block-size: 0.42em;
  border-inline-end: 2px solid currentColor;
  border-block-end: 2px solid currentColor;
  transform: rotate(45deg) translate(-0.1em, -0.1em);
  opacity: 0.8;
  transition: transform 0.2s ease;
}

.menu-grupo-boton[aria-expanded="true"]::after {
  transform: rotate(225deg) translate(-0.1em, -0.1em);
}

.menu-section-title {
  color: var(--menu-tinta);
  font-size: 0.7em;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  opacity: 0.7;
  padding: 0.2em 1em 0.5em;
}

#sidebar ul li :is(a, button.nav-link) {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.7em;
  inline-size: 100%;
  padding: 0.6em 0.85em;
  border: 0;
  border-radius: 0.6em;
  background: transparent;
  color: var(--menu-tinta);
  font: inherit;
  font-size: 1em;
  font-weight: 500;
  line-height: 1.3;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

#sidebar ul li :is(a, button.nav-link):hover {
  background: var(--menu-hover);
}

#sidebar ul li :is(a, button.nav-link):focus-visible {
  outline: 2px solid var(--menu-tinta);
  outline-offset: -2px;
}

/* Página actual: fondo más marcado y una barra del color de acento. */
#sidebar ul li a:is([aria-current="page"], .router-link-exact-active) {
  background: var(--menu-activo);
  font-weight: 700;
}

#sidebar ul li a:is([aria-current="page"], .router-link-exact-active)::after {
  content: "";
  position: absolute;
  inset-block: 0.45em;
  inset-inline-start: 0;
  inline-size: 0.22em;
  border-radius: 0 0.2em 0.2em 0;
  background: var(--color-acento, var(--menu-tinta));
}

@media (prefers-reduced-motion: no-preference) {
  #sidebar .nav-link::before {
    transition: transform 0.18s ease;
  }

  #sidebar ul li :is(a, button.nav-link):hover::before {
    transform: translateX(0.15em) scale(1.06);
  }
}

@media (prefers-reduced-motion: reduce) {
  #sidebar,
  #sidebar.active {
    transition: none;
  }
}

#sidebar {
  --icon-home: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12 3.2 3.5 10.2V20.5h6.1v-5.6h4.8v5.6h6.1V10.2z'/%3E%3C/svg%3E");
  --icon-about: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM11 10.2h2V17h-2zm0-4.2h2v2h-2z'/%3E%3C/svg%3E");
  --icon-login: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M8.2 10.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zm3.2 1.2 2.2 2.2-1.5 1.5 1.4 1.4-1.6 1.6L10.4 17l-1.5 1.5L7.3 17l1.6-1.6-1.5-1.5 2.4-2.5z'/%3E%3C/svg%3E");
  --icon-usuarios: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12 12.2a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.2 20.5c.7-3.4 3.6-5.4 7.8-5.4s7.1 2 7.8 5.4V22H4.2z'/%3E%3C/svg%3E");
  --icon-pacientes: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M8 3.2h8.2L20 7v13.2a1.6 1.6 0 0 1-1.6 1.6H8A1.6 1.6 0 0 1 6.4 20.2V4.8A1.6 1.6 0 0 1 8 3.2zM9.2 11.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM6.6 17.4c.4-1.8 1.8-2.8 4.2-2.8s3.8 1 4.2 2.8z'/%3E%3C/svg%3E");
  --icon-informes: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M5 19.5h14v2H5zM6.5 17V9.5h3V17zm4.2 0V5.5h3V17zm4.3 0v-5h3v5z'/%3E%3C/svg%3E");
  --icon-agendas: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M7 2.5h2V5h6V2.5h2V5h2.2A1.8 1.8 0 0 1 21 6.8v12.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 19.2V6.8A1.8 1.8 0 0 1 4.8 5H7zM5 10v9h14v-9z'/%3E%3C/svg%3E");
  --icon-historia: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M8 3.2h5.2L19 9v11.2a1.6 1.6 0 0 1-1.6 1.6H8A1.6 1.6 0 0 1 6.4 20.2V4.8A1.6 1.6 0 0 1 8 3.2zm4.6 1.6v4.4H17zM9.2 13.2h7.2v1.6H9.2zm0 3.2h5.2v1.6H9.2z'/%3E%3C/svg%3E");
  --icon-vitrina: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M4 9.2 5.2 4.5h13.6L20 9.2a3 3 0 0 1-5.2 2 3 3 0 0 1-5.6 0 3 3 0 0 1-5.2-2zM6 13.2h12v7.3H6z'/%3E%3C/svg%3E");
  --icon-parametros: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M3 6.2h8.2a2.6 2.6 0 0 0 5.1 0H21v2.2h-4.7a2.6 2.6 0 0 0-5.1 0H3zm0 9.4h4.4a2.6 2.6 0 0 0 5.1 0H21v2.2h-8.5a2.6 2.6 0 0 0-5.1 0H3z'/%3E%3C/svg%3E");
  --icon-reservas: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M7 3.2h2.2V5h5.6V3.2H17V5h2.4A1.6 1.6 0 0 1 21 6.6v12.2a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 18.8V6.6A1.6 1.6 0 0 1 4.6 5H7zm-2 6.2v9h14v-9zm4.2 2.2 1.5 1.5 3.3-3.3 1.2 1.2-4.5 4.5-2.7-2.7z'/%3E%3C/svg%3E");
  --icon-facturar: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M7 2.8h10a1.6 1.6 0 0 1 1.6 1.6v16.2l-2.2-1.4-2.1 1.4-2.3-1.4-2.3 1.4-2.1-1.4-2.2 1.4V4.4A1.6 1.6 0 0 1 7 2.8zm1.4 5h7.2v1.7H8.4zm0 3.4h7.2V13H8.4zm0 3.4h4.6v1.7H8.4z'/%3E%3C/svg%3E");
  --icon-inventario: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M3 8.2 12 4l9 4.2v9.6L12 22 3 17.8zm9-1.7L6.2 8.8 12 11.5l5.8-2.7zm1 4.4v7.7l7-3.3V10zM4 10v5.6l7 3.3v-7.7z'/%3E%3C/svg%3E");
  --icon-profesional: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12 12a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM5.2 19.8c.6-3 3-4.8 6.8-4.8 1.3 0 2.4.2 3.4.6l1.2-1.2 1.3 1.3-1 1c.5.5.8 1.2.8 2v1.1H5.2zM16.6 13.2l1.2 1.2 2.6-2.6-1.2-1.2z'/%3E%3C/svg%3E");
  --icon-cuenta: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12 12.2a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zM4.4 20.6c.8-3.5 3.8-5.5 7.6-5.5s6.8 2 7.6 5.5v1.2H4.4z'/%3E%3C/svg%3E");
}

#sidebar .nav-link::before {
  content: "";
  flex: none;
  inline-size: 1.2em;
  block-size: 1.2em;
  opacity: 0.92;
  background-color: currentColor;
  mask: var(--menu-icon) center / contain no-repeat;
  pointer-events: none;
  forced-color-adjust: none;
}

.menu-home { --menu-icon: var(--icon-home); }
.menu-about { --menu-icon: var(--icon-about); }
.menu-login { --menu-icon: var(--icon-login); }
.menu-usuarios { --menu-icon: var(--icon-usuarios); }
.menu-pacientes { --menu-icon: var(--icon-pacientes); }
.menu-informes { --menu-icon: var(--icon-informes); }
.menu-agendas { --menu-icon: var(--icon-agendas); }
.menu-historia { --menu-icon: var(--icon-historia); }
.menu-vitrina { --menu-icon: var(--icon-vitrina); }
.menu-parametros { --menu-icon: var(--icon-parametros); }
.menu-reservas { --menu-icon: var(--icon-reservas); }
.menu-facturar { --menu-icon: var(--icon-facturar); }
.menu-inventario { --menu-icon: var(--icon-inventario); }
.menu-profesional { --menu-icon: var(--icon-profesional); }
.menu-cuenta { --menu-icon: var(--icon-cuenta); }

#content {
  width: 100%;
  min-height: 100vh;
  transition: all 0.3s;
  display: flex;
  flex-direction: column;
}

.navbar-text {
  color: #fff;
  min-inline-size: 0;
  overflow-wrap: anywhere;
  text-wrap: balance;
}

.session-topbar {
  background-color: var(--color-primario);
  color: #fff;
  color: contrast-color(var(--color-primario));
  transition: background-color 0.25s ease;
}

#sidebarCollapse {
  background-color: transparent;
  border: none;
  color: white;
}

#sidebarCollapse:hover {
  background-color: color-mix(in srgb, var(--color-primario) 72%, black);
}

.session-banner {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  padding: 0.2rem 0.5rem;
  color: #ffffff;
  transition: background-color 0.25s ease;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1030;
}

.session-banner-side {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  margin-inline-start: auto;
  min-inline-size: 0;
}

.session-avatar-button {
  display: inline-grid;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  line-height: 0;
}

.session-avatar {
  inline-size: 1.65rem;
  block-size: 1.65rem;
  border-radius: 50%;
  object-fit: cover;
  background: #fff;
}

.session-avatar-letra {
  display: grid;
  place-items: center;
  color: #0b4f8a;
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1;
}

.session-banner-copy {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
  min-inline-size: 0;
}

.session-banner-user {
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-inline-size: 9rem;
}

.session-banner-role {
  font-size: 0.68rem;
  opacity: 0.9;
  white-space: nowrap;
}

.session-banner-button {
  flex: none;
  padding: 0.12rem 0.4rem;
  border: 0;
  border-radius: 0.35rem;
  background: #fff;
  color: #0b4f8a;
  font-size: 0.72rem;
  line-height: 1.2;
}

.session-banner-button:hover {
  color: #08375f;
}

.role-theme-admin {
  background: linear-gradient(90deg, #0b4f8a 0%, #1273c4 100%);
}

.role-theme-profesional {
  background: linear-gradient(90deg, #1f6f78 0%, #2ea3b0 100%);
}

.role-theme-usuario {
  background: linear-gradient(90deg, #5c6f7b 0%, #7f97a6 100%);
}

.session-banner-top {
  position: sticky;
  top: 0;
  bottom: auto;
  order: -1;
}

.inicio-menu {
  position: fixed;
  z-index: 1031;
  top: 0.7rem;
  inset-inline-start: 0.7rem;
  inline-size: 2.5rem;
  block-size: 2.5rem;
  padding: 0;
  border: 0;
  border-radius: 0.55rem;
  background: color-mix(in srgb, var(--color-primario) 82%, black);
  color: #fff;
}

.inicio-menu-en-barra {
  position: static;
  flex: none;
  inline-size: 1.8rem;
  block-size: 1.8rem;
}

.inicio-menu-icono {
  display: grid;
  place-items: center;
  inline-size: 100%;
  block-size: 100%;
  color: #fff;
}

.inicio-menu-icono svg {
  inline-size: 1.35rem;
  block-size: 1.35rem;
  fill: currentColor;
}

.content-body {
  padding: 20px;
  padding-bottom: 3rem;
  flex: 1;
}

.content-body-inicio {
  padding-top: 0;
  padding-bottom: 20px;
}

@media (max-width: 48rem) {
  #sidebar {
    inline-size: min(17em, calc(100vw - 2.5rem));
    padding-block: env(safe-area-inset-top, 0px) env(safe-area-inset-bottom, 0px);
  }

  #sidebar ul.components > li,
  .sidebar-brand {
    min-inline-size: 0;
  }

  .session-banner {
    flex-wrap: wrap;
    padding-block-end: max(0.2rem, env(safe-area-inset-bottom, 0px));
    padding-inline: max(0.5rem, env(safe-area-inset-left, 0px)) max(0.5rem, env(safe-area-inset-right, 0px));
  }

  .session-banner-user {
    max-inline-size: 42vw;
  }

  .content-body {
    padding: 0.75rem;
    padding-bottom: calc(3.4rem + env(safe-area-inset-bottom, 0px));
  }
}

@media (pointer: coarse) {
  #sidebarCollapse,
  #sidebar .btn-close,
  .inicio-menu,
  .session-banner-button {
    min-block-size: 2.75rem;
    min-inline-size: 2.75rem;
  }

  #sidebar ul li :is(a, button.nav-link) {
    min-block-size: 2.75rem;
  }
}

</style>
