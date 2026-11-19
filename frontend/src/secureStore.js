import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export const isNative = Capacitor.isNativePlatform();

/**
 * On the Android build the session token and app-lock verifier live in the
 * native Preferences store instead of the WebView's localStorage, which is
 * readable by any injected script in the page context. The browser build keeps
 * using localStorage because it has no native bridge.
 */
export async function readSecure(key) {
  if (isNative) {
    const { value } = await Preferences.get({ key });
    return value ?? null;
  }
  return localStorage.getItem(key);
}

export async function writeSecure(key, value) {
  if (isNative) {
    await Preferences.set({ key, value });
    return;
  }
  localStorage.setItem(key, value);
}

export async function removeSecure(key) {
  if (isNative) {
    await Preferences.remove({ key });
    return;
  }
  localStorage.removeItem(key);
}
