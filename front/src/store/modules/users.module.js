import axios from "axios";
import { apiBaseUrl, authHeaders } from "@/api/session";
import { getCachedUserProfile } from "@/security/accessControl";

function withTimeout(promise, timeoutMs = 2500, timeoutCode = "unavailable") {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject({ code: timeoutCode }), timeoutMs);
    }),
  ]);
}

function getApiErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.error || fallbackMessage;
}

async function apiRequest(method, url, body) {
  const response = await axios({
    method,
    url: `${apiBaseUrl}${url}`,
    data: body,
    headers: authHeaders(),
  });
  return response.data;
}

function mapRealtimeUsers(data) {
  if (!data || typeof data !== "object") {
    return [];
  }

  return Object.entries(data).map(([uid, profile]) => ({ uid, ...profile }));
}

function buildLegacyDoc(profile) {
  if (profile.doc) {
    return profile.doc;
  }

  const tipo = profile.tipo_documento || "";
  const numero = profile.num_documento || "";
  return `${tipo}${numero}`.trim();
}

function buildProfesionalRecord(uid, profile) {
  return {
    id: uid,
    id_ips: profile.id_ips || "1",
    rol: "profesional",
    name1: profile.nombre || "",
    apell1: profile.apellido || "",
    tipo: profile.tipo_consulta || "",
    doc: buildLegacyDoc(profile),
    cel: profile.telefono || "",
    correo: profile.email || "",
    reg_medico: profile.tarjeta_profesional || "",
    tarjeta_profesional: profile.tarjeta_profesional || "",
    tipo_documento: profile.tipo_documento || "",
    num_documento: profile.num_documento || "",
    email: profile.email || "",
    telefono: profile.telefono || "",
    estado: profile.estado || "activo",
  };
}

function buildCurrentSessionUser() {
  const cachedProfile = getCachedUserProfile();
  if (!cachedProfile?.uid) {
    return null;
  }
  return {
    estado: "activo",
    modulosPermitidos: [],
    ...cachedProfile,
  };
}

function mergeUsersWithSessionUser(users) {
  const currentSessionUser = buildCurrentSessionUser();
  if (!currentSessionUser?.uid) {
    return users;
  }

  const existingIndex = users.findIndex((item) => item.uid === currentSessionUser.uid);
  if (existingIndex === -1) {
    return [currentSessionUser, ...users];
  }

  const mergedUsers = [...users];
  mergedUsers[existingIndex] = {
    ...mergedUsers[existingIndex],
    ...currentSessionUser,
  };
  return mergedUsers;
}

const state = () => ({
  users: [],
  loading: false,
  error: "",
  successMessage: "",
});

const getters = {
  totalUsers: (state) => state.users.length,
  
  // Retorna profesionales (usuarios con rol === "profesional")
  // Mapeados al formato legacy esperado por módulos de agendas
  getProfessionals: (state) => {
    return state.users
      .filter(user => user.rol === "profesional" && user.estado === "activo")
      .map(user => ({
        id: user.uid,
        id_ips: user.id_ips || "1",
        uid: user.uid,
        rol: "profesional",
        name1: user.nombre || "",
        apell1: user.apellido || "",
        nombre: user.nombre || "",
        apellido: user.apellido || "",
        tipo: user.tipo_consulta || "",
        tipo_consulta: user.tipo_consulta || "",
        doc: user.doc || `${user.tipo_documento || ""}${user.num_documento || ""}`,
        cel: user.telefono || "",
        telefono: user.telefono || "",
        correo: user.email || "",
        email: user.email || "",
        reg_medico: user.tarjeta_profesional || "",
        tarjeta_profesional: user.tarjeta_profesional || "",
        tipo_documento: user.tipo_documento || "",
        num_documento: user.num_documento || "",
        estado: user.estado || "activo",
      }));
  },

  // Retorna profesionales filtrados por IPS
  getProfessionalsByIps: (state) => (id_ips = "1") => {
    return state.users
      .filter(user => user.rol === "profesional" && user.id_ips === id_ips && user.estado === "activo")
      .map(user => ({
        id: user.uid,
        id_ips: user.id_ips || "1",
        uid: user.uid,
        rol: "profesional",
        name1: user.nombre || "",
        apell1: user.apellido || "",
        nombre: user.nombre || "",
        apellido: user.apellido || "",
        tipo: user.tipo_consulta || "",
        tipo_consulta: user.tipo_consulta || "",
        doc: user.doc || `${user.tipo_documento || ""}${user.num_documento || ""}`,
        cel: user.telefono || "",
        telefono: user.telefono || "",
        correo: user.email || "",
        email: user.email || "",
        reg_medico: user.tarjeta_profesional || "",
        tarjeta_profesional: user.tarjeta_profesional || "",
        tipo_documento: user.tipo_documento || "",
        num_documento: user.num_documento || "",
        estado: user.estado || "activo",
      }));
  },
};

const mutations = {
  setLoading(state, value) {
    state.loading = value;
  },
  setUsers(state, users) {
    state.users = users;
  },
  setError(state, message) {
    state.error = message;
  },
  setSuccessMessage(state, message) {
    state.successMessage = message;
  },
  clearMessages(state) {
    state.error = "";
    state.successMessage = "";
  },
  upsertUser(state, user) {
    const index = state.users.findIndex((item) => item.uid === user.uid);
    if (index === -1) {
      state.users = [...state.users, user];
      return;
    }
    const updated = [...state.users];
    updated[index] = { ...updated[index], ...user };
    state.users = updated;
  },
  removeUser(state, uid) {
    state.users = state.users.filter((user) => user.uid !== uid);
  },
};

const actions = {
  clearUserMessages({ commit }) {
    commit("clearMessages");
  },

  async ensureCurrentSessionUser({ commit }) {
    const currentSessionUser = buildCurrentSessionUser();
    if (!currentSessionUser?.uid) {
      return null;
    }
    commit("upsertUser", currentSessionUser);
    return currentSessionUser;
  },

  async loadUsers({ commit, dispatch }) {
    commit("setLoading", true);
    commit("setError", "");

    try {
      const users = await apiRequest("get", "/api/usuarios");
      commit("setUsers", mergeUsersWithSessionUser(users));
    } catch (error) {
      commit("setError", getApiErrorMessage(error, "No se pudo cargar el listado de usuarios."));
    } finally {
      await dispatch("ensureCurrentSessionUser");
      commit("setLoading", false);
    }
  },

  async createUserWithProfile({ commit, dispatch }, payload) {
    commit("setLoading", true);
    commit("clearMessages");

    try {
      const created = await apiRequest("post", "/api/usuarios", payload);
      const { temporaryPassword, ...user } = created;
      commit("upsertUser", user);
      commit("setSuccessMessage", "Usuario creado. Entrega la contraseña temporal.");
      dispatch("loadUsers");
      return { ...user, temporaryPassword };
    } catch (error) {
      commit("setError", getApiErrorMessage(error, "No se pudo crear el usuario."));
    } finally {
      commit("setLoading", false);
    }
  },

  async updateUserProfile({ commit }, payload) {
    commit("setLoading", true);
    commit("clearMessages");

    try {
      const updated = await apiRequest("put", `/api/usuarios/${payload.uid}`, payload);
      commit("upsertUser", updated);
      commit("setSuccessMessage", "Perfil actualizado.");
    } catch (error) {
      commit("setError", getApiErrorMessage(error, "No se pudo actualizar el perfil."));
    } finally {
      commit("setLoading", false);
    }
    return null;
  },

  async resetUserPassword({ commit }, uid) {
    commit("setLoading", true);
    commit("clearMessages");

    try {
      const reset = await apiRequest("post", `/api/usuarios/${uid}/restablecer`);
      const { temporaryPassword, ...user } = reset;
      commit("upsertUser", user);
      commit("setSuccessMessage", "Contraseña temporal generada.");
      return { ...user, temporaryPassword };
    } catch (error) {
      commit("setError", getApiErrorMessage(error, "No se pudo restablecer la contraseña."));
      return null;
    } finally {
      commit("setLoading", false);
    }
  },

  async deleteUserData({ commit }, uid) {
    commit("setLoading", true);
    commit("clearMessages");

    try {
      await apiRequest("delete", `/api/usuarios/${uid}`);
      commit("removeUser", uid);
      commit("setSuccessMessage", "Usuario eliminado.");
    } catch (error) {
      commit("setError", getApiErrorMessage(error, "No se pudo eliminar el usuario."));
    } finally {
      commit("setLoading", false);
    }
  },
};

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions,
};
