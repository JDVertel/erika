import axios from "axios";
import {
  clearCachedUserProfile,
  getCachedUserProfile,
  setCachedUserProfile,
} from "@/security/accessControl";

const TOKEN_KEY = "fisio_auth_token";

export const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function hasAuthSession() {
  return Boolean(getAuthToken() && getCachedUserProfile());
}

export function setAuthSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  setCachedUserProfile(user);
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  clearCachedUserProfile();
}

export async function loginWithPassword(email, password) {
  const { data } = await axios.post(`${apiBaseUrl}/api/auth/login`, {
    email,
    password,
  });
  setAuthSession(data.token, data.user);
  return data.user;
}

export function authHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function replaceCachedUser(user) {
  const token = getAuthToken();
  if (!token || !user) {
    return;
  }
  setCachedUserProfile(user);
}

export async function changeOwnPassword(actual, nueva, confirmacion) {
  const { data } = await axios.put(
    `${apiBaseUrl}/api/auth/clave`,
    { actual, nueva, confirmacion },
    { headers: authHeaders() }
  );
  replaceCachedUser(data);
  return data;
}

export async function changeOwnPhoto(foto) {
  const { data } = await axios.put(
    `${apiBaseUrl}/api/auth/foto`,
    { foto },
    { headers: authHeaders() }
  );
  replaceCachedUser(data);
  return data;
}

export async function uploadImage(file) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await axios.post(`${apiBaseUrl}/api/archivos`, form, {
    headers: authHeaders(),
  });
  return data.url.startsWith("http") ? data.url : `${apiBaseUrl}${data.url}`;
}
