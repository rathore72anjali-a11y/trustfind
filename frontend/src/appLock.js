import { isNative, readSecure, writeSecure, removeSecure } from './secureStore';

const LOCK_KEY = 'tf_app_lock';
export const LOCK_IDLE_MS = 60000;

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPin(pin, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This device cannot hash the PIN securely. Update Android System WebView and try again.');
  }
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  return toHex(await globalThis.crypto.subtle.digest('SHA-256', data));
}

export function appLockSupported() {
  return isNative;
}

export async function getAppLock() {
  if (!isNative) return null;
  const raw = await readSecure(LOCK_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.hash && parsed?.salt ? parsed : null;
  } catch {
    return null;
  }
}

export async function setAppLock(pin) {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('Choose a 4–6 digit PIN.');
  }
  const salt = toHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPin(pin, salt);
  await writeSecure(LOCK_KEY, JSON.stringify({ salt, hash, setAt: Date.now() }));
}

export async function clearAppLock() {
  await removeSecure(LOCK_KEY);
}

export async function verifyAppLock(pin) {
  const config = await getAppLock();
  if (!config) return true;
  if (!/^\d{4,6}$/.test(String(pin || ''))) return false;
  const hash = await hashPin(String(pin), config.salt);
  // Constant-time-ish comparison; the PIN space is tiny anyway, so the real
  // protection is the retry delay below in AppLockGate.
  if (hash.length !== config.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i += 1) diff |= hash.charCodeAt(i) ^ config.hash.charCodeAt(i);
  return diff === 0;
}
