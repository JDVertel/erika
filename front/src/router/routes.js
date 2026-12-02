import { createRouter, createWebHistory } from "vue-router";
import { hasAuthSession, clearAuthSession } from "@/api/session";
import {
  PUBLIC_ROUTE_NAMES,
  getCachedUserProfile,
  hasModuleAccess,
  perfilDebeCambiarClave,
} from "@/security/accessControl";
//aplicacion
import Home from "./../views/home.vue";
import About from "./../views/about.vue";
/* import Header from "./../views/header.vue"; */
// agendas
import Agendas from "./../components/agendas/agendas/index.vue";
//informes
import Informes from  "./../components/informes/index.vue";
//contenido web
import HomeVitrina from "./../components/vitrina/vitrinahome.vue";
//hc
import hc from "./../components/hc/hc.vue";
import buscar_hc from "./../components/hc/buscar_hc.vue";
//dashboard
import login from "./../views/login.vue";
//dashboard
import dashboardUsers from "./../components/dashboard/users/index.vue";
import pacientesAdmin from "./../components/dashboard/pacientes/index.vue";
//quienesomos
import quienes_somos from "./../components/quienes_somos/index.vue";
import parametros from "./../components/parametros/index.vue";
import reservas from "./../components/agendas/reservas/rcitas.vue";
import reservasVirtuales from "./../components/agendas/reservas/virtuales.vue";
import ventas from "./../components/vitrina/ventas.vue";
import inventario from "./../components/vitrina/inventario.vue";
import profesional from "./../components/profesional/index.vue";
import cuenta from "./../views/cuenta.vue";

const routes = [

  //home
  { path: "/", name: "home", component: Home },
  { path: "/reservas-virtuales", name: "reservasVirtuales", component: reservasVirtuales },
  /* --------------------------------------------------------------- */
  //profesionales
  {
    path: "/profesional",
    component: profesional,
    name: "profesional",
    meta: { requiresAuth: true, moduleKey: "profesional" },
  },
  /* -------------------------------------------------------------------------------- */
  //usuarios -----
  { path: "/dashboard/usuarios", component: dashboardUsers, name: "dashboardUsuarios", meta: { requiresAuth: true, moduleKey: "users_admin" } },
  { path: "/pacientes", component: pacientesAdmin, name: "pacientesAdmin", meta: { requiresAuth: true, moduleKey: "pacientes" } },
  /* ------------- */
  // agendas
  { path: "/agendas", component: Agendas, name: "agendas", meta: { requiresAuth: true, moduleKey: "agendas" } },
  
  //buscar hc
  { path: '/buscar_hc', component: buscar_hc, name: "buscar_hc", meta: { requiresAuth: true, moduleKey: "hc" } },

  //hc
  { path: "/hc/:idpaciente/:idprofesional/:idips/:tipoC", component: hc, name: "hc", meta: { requiresAuth: true, moduleKey: "hc" } },

  /* -------------------------------------------------------------------------------- */
  { path: "/informes", component: Informes, name: "informes", meta: { requiresAuth: true, moduleKey: "informes" } },

  //login
  {
    path: "/login",
    component: login,
    name: "login",
  },
  /* ---------------------------------------------------------------- */
  //about
  { path: "/about", component: About, name: "about" },



  /* ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++ */

  //contenido web
  {
    path: "/vitrina",
    component: HomeVitrina,
    name: "vitrina",
  },
//quienessomos
 { path: "/quienes_somos", component: quienes_somos, name: "quienes_somos" },

  //parametros
  { path: "/parametros", component: parametros, name: "parametros", meta: { requiresAuth: true, moduleKey: "parametros" } },
  { path: "/reservas/:id_user?", component: reservas, name: "reservas", meta: { requiresAuth: true, moduleKey: "reservas" } },
  { path: "/ventas", component: ventas, name: "ventas", meta: { requiresAuth: true, moduleKey: "ventas" } },
  { path: "/inventario", component: inventario, name: "inventario", meta: { requiresAuth: true, moduleKey: "inventario" } },
  { path: "/cuenta", component: cuenta, name: "cuenta", meta: { requiresAuth: true } },




  /* { path: "/header", component: Header, name: "header" }, */
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to) => {
  const profile = getCachedUserProfile();
  if (hasAuthSession() && perfilDebeCambiarClave(profile) && to.name !== "cuenta") {
    return { name: "cuenta" };
  }

  if (!to.meta?.requiresAuth || PUBLIC_ROUTE_NAMES.includes(to.name)) {
    return true;
  }

  if (!hasAuthSession()) {
    clearAuthSession();
    return { name: "login", query: { redirect: to.fullPath } };
  }

  if (!hasModuleAccess(profile, to.meta?.moduleKey)) {
    return { name: "home", query: { denied: to.name } };
  }

  return true;
});

export default router;
