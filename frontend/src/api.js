import { isNative, readSecure, removeSecure, writeSecure } from './secureStore';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'tf_token';

// The token is hydrated asynchronously from the native store on start-up.
// Callers still read it synchronously, so it is kept in this module cache.
let tokenCache = null;
let tokenReady = false;

export async function initToken() {
  if (tokenReady) return tokenCache;
  if (isNative) {
    tokenCache = await readSecure(TOKEN_KEY);
    // One-time move of a token written by an older build into localStorage.
    const legacy = localStorage.getItem(TOKEN_KEY);
    if (!tokenCache && legacy) {
      tokenCache = legacy;
      await writeSecure(TOKEN_KEY, legacy);
    }
    localStorage.removeItem(TOKEN_KEY);
  } else {
    tokenCache = localStorage.getItem(TOKEN_KEY);
  }
  tokenReady = true;
  return tokenCache;
}

export function getToken() {
  return tokenCache;
}

export function setToken(token) {
  tokenCache = token || null;
  tokenReady = true;
  if (token) {
    writeSecure(TOKEN_KEY, token).catch(() => {});
  } else {
    removeSecure(TOKEN_KEY).catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  await initToken();
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API}${path}`, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
