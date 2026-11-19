import { useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  LOCK_IDLE_MS,
  appLockSupported,
  clearAppLock,
  getAppLock,
  verifyAppLock
} from '../appLock';
import { useToast } from './Toast';

/**
 * PIN gate for the installed Android app. The web build renders straight
 * through; the gate only exists when a lock has been configured on this device.
 */
export default function AppLockGate({ children }) {
  const { logout } = useAuth();
  const { push } = useToast();
  const [checking, setChecking] = useState(appLockSupported());
  const [hasLock, setHasLock] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failures, setFailures] = useState(0);
  const hiddenAt = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!appLockSupported()) return undefined;
    let active = true;
    getAppLock()
      .then((config) => {
        if (!active) return;
        setHasLock(Boolean(config));
        setLocked(Boolean(config));
      })
      .finally(() => active && setChecking(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!appLockSupported()) return undefined;
    let handle = null;
    let active = true;
    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        hiddenAt.current = Date.now();
        return;
      }
      if (hiddenAt.current && Date.now() - hiddenAt.current > LOCK_IDLE_MS) {
        setLocked(true);
      }
      hiddenAt.current = null;
    }).then((created) => {
      if (active) handle = created;
      else created.remove();
    });
    return () => {
      active = false;
      handle?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!appLockSupported()) return undefined;
    function sync() {
      getAppLock().then((config) => {
        setHasLock(Boolean(config));
        // Enabling the lock takes effect on the next background/resume cycle,
        // not while the user is still on the settings screen that enabled it.
        if (!config) setLocked(false);
      });
    }
    window.addEventListener('tf:app-lock-changed', sync);
    return () => window.removeEventListener('tf:app-lock-changed', sync);
  }, []);

  useEffect(() => {
    if (locked) inputRef.current?.focus();
  }, [locked]);

  async function unlock(event) {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Enter your 4–6 digit PIN.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ok = await verifyAppLock(pin);
      if (!ok) {
        setFailures((n) => n + 1);
        setPin('');
        setError('That PIN is not correct.');
        return;
      }
      setFailures(0);
      setPin('');
      setLocked(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function resetLock() {
    await clearAppLock();
    setHasLock(false);
    setLocked(false);
    setPin('');
    await logout().catch(() => {});
    push('App lock removed and session signed out.', 'info');
    window.dispatchEvent(new Event('tf:app-lock-changed'));
  }

  if (checking) {
    return (
      <div className="app-lock" aria-busy="true">
        <div className="app-lock-card">
          <span className="app-lock-icon">
            <ShieldCheck size={26} aria-hidden="true" />
          </span>
          <p>Checking device security…</p>
        </div>
      </div>
    );
  }

  if (hasLock && locked) {
    return (
      <div className="app-lock" role="dialog" aria-modal="true" aria-labelledby="app-lock-title">
        <form className="app-lock-card" onSubmit={unlock}>
          <span className="app-lock-icon">
            <LockKeyhole size={26} aria-hidden="true" />
          </span>
          <h1 id="app-lock-title">TrustFind is locked</h1>
          <p>Enter your device PIN to continue.</p>
          <input
            ref={inputRef}
            className="code-input app-lock-pin"
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, '').slice(0, 6));
              setError('');
            }}
            inputMode="numeric"
            type="password"
            autoComplete="off"
            maxLength={6}
            aria-label="App lock PIN"
          />
          {error && (
            <p className="app-lock-error" role="alert">
              {error}
            </p>
          )}
          {failures >= 3 && (
            <p className="app-lock-hint">
              Repeated failures? Remove the lock and sign in again. Your reports stay safe.
            </p>
          )}
          <button className="btn block" disabled={busy}>
            {busy ? 'Checking…' : 'Unlock'}
          </button>
          <button type="button" className="link-btn" onClick={resetLock}>
            Forgot PIN? Remove lock and sign out
          </button>
        </form>
      </div>
    );
  }

  return children;
}
