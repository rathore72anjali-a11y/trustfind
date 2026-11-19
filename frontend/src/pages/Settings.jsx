import { useEffect, useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  LogOut,
  MailCheck,
  MonitorSmartphone,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  TriangleAlert,
  UserRound
} from 'lucide-react';
import { api, setToken } from '../api';
import { actionLabel } from '../auditLabels';
import { useAuth } from '../AuthContext';
import { useI18n } from '../i18n';
import {
  appLockSupported,
  clearAppLock,
  getAppLock,
  setAppLock
} from '../appLock';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { Avatar, Badge, Breadcrumbs, Field, PageHeader } from '../components/ui';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'security', label: 'Security', icon: LockKeyhole },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'delete-account', label: 'Delete account', icon: Trash2 }
];

function focusFirstField(errors, fieldIds) {
  const first = Object.keys(errors)[0];
  if (first) document.getElementById(fieldIds[first])?.focus();
}

function passwordScore(value) {
  const text = String(value || '');
  if (text.length < 8) return 0;
  let score = 1;
  if (text.length >= 12) score += 1;
  if (/[a-z]/.test(text) && /[A-Z]/.test(text)) score += 1;
  if (/\d/.test(text) && /[^a-z0-9]/i.test(text)) score += 1;
  return Math.min(score, 4);
}

const SCORE_LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function SectionHead({ id, icon: Icon, title, description }) {
  return (
    <div className="settings-head">
      <span className="icon-tile small" aria-hidden="true">
        <Icon size={16} />
      </span>
      <div>
        <h2 id={id}>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, error, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>
    </Field>
  );
}

function SwitchRow({ title, description, checked, onChange }) {
  return (
    <div className="switch-row">
      <div className="switch-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      <label className="switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={title} />
        <span />
      </label>
    </div>
  );
}

export default function Settings() {
  const { user, preferences, otpVerifiedRecently, refresh, logout } = useAuth();
  const { changeLanguage } = useI18n();
  const { push } = useToast();
  const prefs = preferences || {};

  const [profile, setProfile] = useState({
    fullName: user.fullName || '',
    phone: user.phone || '',
    locale: user.locale || 'en'
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [privacy, setPrivacy] = useState({
    hideEmail: user.privacyHideEmail !== false,
    hidePhone: user.privacyHidePhone !== false
  });
  const [notifications, setNotifications] = useState({
    inApp: prefs.in_app !== 0,
    emailMatches: prefs.email_matches !== 0,
    emailClaims: prefs.email_claims !== 0,
    emailRecovery: prefs.email_recovery !== 0
  });
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [otpError, setOtpError] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState('');
  const [otpBusy, setOtpBusy] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(user.twoFactorEnabled));
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorNotice, setTwoFactorNotice] = useState('');
  const [twoFactorError, setTwoFactorError] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [lockConfigured, setLockConfigured] = useState(false);
  const [lockPin, setLockPin] = useState('');
  const [lockConfirm, setLockConfirm] = useState('');
  const [lockError, setLockError] = useState('');
  const [lockBusy, setLockBusy] = useState('');
  const [activity, setActivity] = useState([]);
  const [activityError, setActivityError] = useState('');
  const [activityBusy, setActivityBusy] = useState(false);
  const [confirmSignOutAll, setConfirmSignOutAll] = useState(false);

  const score = passwordScore(password.next);

  function loadActivity() {
    setActivityError('');
    api('/auth/activity')
      .then((data) => setActivity(data.activity || []))
      .catch((err) => setActivityError(err.message));
  }

  useEffect(() => {
    loadActivity();
  }, []);

  useEffect(() => {
    setTwoFactorEnabled(Boolean(user.twoFactorEnabled));
  }, [user.twoFactorEnabled]);

  useEffect(() => {
    if (!appLockSupported()) return;
    getAppLock().then((config) => setLockConfigured(Boolean(config)));
  }, []);

  async function requestTwoFactor() {
    setTwoFactorBusy('request');
    setTwoFactorError('');
    setTwoFactorNotice('');
    try {
      const data = await api('/auth/2fa/request', { method: 'POST', body: {} });
      setTwoFactorNotice(
        `${data.message}${data.devCode ? ` Local development code: ${data.devCode}` : ''}`
      );
    } catch (err) {
      setTwoFactorError(err.message);
    } finally {
      setTwoFactorBusy('');
    }
  }

  async function enableTwoFactor(event) {
    event.preventDefault();
    setTwoFactorError('');
    if (!/^\d{6}$/.test(twoFactorCode.trim())) {
      setTwoFactorError('Enter the 6-digit code from your email.');
      document.getElementById('settings-2fa-code')?.focus();
      return;
    }
    setTwoFactorBusy('enable');
    try {
      await api('/auth/2fa/enable', { method: 'POST', body: { code: twoFactorCode.trim() } });
      setTwoFactorEnabled(true);
      setTwoFactorCode('');
      setTwoFactorNotice('Two-factor sign-in is on. Every sign-in now asks for an emailed code.');
      await refresh();
      push('Two-factor sign-in enabled.', 'success');
    } catch (err) {
      setTwoFactorError(err.message);
    } finally {
      setTwoFactorBusy('');
    }
  }

  async function disableTwoFactor(event) {
    event.preventDefault();
    setTwoFactorError('');
    if (!disablePassword) {
      setTwoFactorError('Enter your password to turn off two-factor sign-in.');
      return;
    }
    setTwoFactorBusy('disable');
    try {
      await api('/auth/2fa/disable', { method: 'POST', body: { password: disablePassword } });
      setTwoFactorEnabled(false);
      setDisablePassword('');
      setTwoFactorNotice('Two-factor sign-in is off.');
      await refresh();
      push('Two-factor sign-in disabled.', 'info');
    } catch (err) {
      setTwoFactorError(err.message);
    } finally {
      setTwoFactorBusy('');
    }
  }

  async function saveAppLock(event) {
    event.preventDefault();
    setLockError('');
    if (!/^\d{4,6}$/.test(lockPin)) {
      setLockError('Choose a 4–6 digit PIN.');
      return;
    }
    if (lockPin !== lockConfirm) {
      setLockError('The two PINs do not match.');
      return;
    }
    setLockBusy('save');
    try {
      await setAppLock(lockPin);
      setLockPin('');
      setLockConfirm('');
      setLockConfigured(true);
      window.dispatchEvent(new Event('tf:app-lock-changed'));
      push('App lock enabled. The PIN is needed after a minute in the background.', 'success');
    } catch (err) {
      setLockError(err.message);
    } finally {
      setLockBusy('');
    }
  }

  async function removeAppLock() {
    setLockBusy('remove');
    try {
      await clearAppLock();
      setLockConfigured(false);
      window.dispatchEvent(new Event('tf:app-lock-changed'));
      push('App lock removed.', 'info');
    } catch (err) {
      setLockError(err.message);
    } finally {
      setLockBusy('');
    }
  }

  function updateProfile(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
    setProfileErrors((current) => (current[field] ? { ...current, [field]: '' } : current));
  }

  async function saveProfile(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!profile.fullName.trim()) nextErrors.fullName = 'Enter your full name.';
    if (profile.phone && !/^[\d+\-()\s]{7,25}$/.test(profile.phone.trim())) {
      nextErrors.phone = 'Use 7–25 digits, spaces, +, -, or parentheses.';
    }
    if (Object.keys(nextErrors).length) {
      setProfileErrors(nextErrors);
      focusFirstField(nextErrors, { fullName: 'settings-name', phone: 'settings-phone' });
      push('Check the highlighted fields.', 'error');
      return;
    }
    setSaving('profile');
    try {
      await api('/auth/me', {
        method: 'PATCH',
        body: {
          fullName: profile.fullName.trim(),
          phone: profile.phone.trim(),
          locale: profile.locale
        }
      });
      await refresh();
      changeLanguage(profile.locale);
      push('Profile updated.');
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setSaving('');
    }
  }

  async function savePrivacy() {
    setSaving('privacy');
    try {
      await api('/auth/me', {
        method: 'PATCH',
        body: { privacyHideEmail: privacy.hideEmail, privacyHidePhone: privacy.hidePhone }
      });
      await refresh();
      push('Privacy settings updated.');
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setSaving('');
    }
  }

  async function saveNotifications() {
    setSaving('notifications');
    try {
      await api('/auth/me', {
        method: 'PATCH',
        body: {
          preferences: {
            inApp: notifications.inApp,
            emailMatches: notifications.emailMatches,
            emailClaims: notifications.emailClaims,
            emailRecovery: notifications.emailRecovery
          }
        }
      });
      await refresh();
      push('Notification preferences updated.');
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setSaving('');
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!password.current) nextErrors.current = 'Enter your current password.';
    if (password.next.length < 8) nextErrors.next = 'Use at least 8 characters.';
    else if (!/[a-z]/i.test(password.next) || !/\d/.test(password.next)) {
      nextErrors.next = 'Include at least one letter and one number.';
    }
    if (password.confirm !== password.next) nextErrors.confirm = 'Passwords do not match.';
    if (Object.keys(nextErrors).length) {
      setPasswordErrors(nextErrors);
      focusFirstField(nextErrors, {
        current: 'settings-current-password',
        next: 'settings-new-password',
        confirm: 'settings-confirm-password'
      });
      return;
    }
    setSaving('password');
    try {
      const data = await api('/auth/me', {
        method: 'PATCH',
        body: { currentPassword: password.current, newPassword: password.next }
      });
      // Changing the password revokes every other session; keep this device
      // signed in with the fresh token the server returns.
      if (data.token) setToken(data.token);
      setPassword({ current: '', next: '', confirm: '' });
      setPasswordErrors({});
      push('Password updated. Other devices were signed out.');
      loadActivity();
    } catch (err) {
      setPasswordErrors({ current: err.message });
      focusFirstField({ current: err.message }, { current: 'settings-current-password' });
    } finally {
      setSaving('');
    }
  }

  async function signOutEverywhere() {
    setActivityBusy(true);
    try {
      await api('/auth/logout-all', { method: 'POST', body: {} });
      setConfirmSignOutAll(false);
      push('Every session was signed out. Sign in again to continue.', 'info');
      await logout({ remote: false });
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setActivityBusy(false);
    }
  }

  async function requestOtp() {
    setOtpBusy('request');
    setOtpError('');
    setOtpNotice('');
    try {
      const data = await api('/auth/otp/request', { method: 'POST', body: { channel: 'email' } });
      setOtpNotice(`${data.message}${data.devCode ? ` Local development code: ${data.devCode}` : ''}`);
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpBusy('');
    }
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setOtpError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError('Enter the 6-digit code from your email.');
      document.getElementById('settings-otp')?.focus();
      return;
    }
    setOtpBusy('verify');
    try {
      const data = await api('/auth/otp/verify', { method: 'POST', body: { code: otpCode.trim() } });
      setOtpNotice(data.message);
      setOtpCode('');
      await refresh();
      push('One-time code verified.');
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpBusy('');
    }
  }

  function askDelete(e) {
    e.preventDefault();
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Enter your password to continue.');
      document.getElementById('settings-delete-password')?.focus();
      return;
    }
    setConfirmDelete(true);
  }

  async function destroy() {
    setSaving('delete');
    setDeleteError('');
    try {
      await api('/auth/me', { method: 'DELETE', body: { password: deletePassword } });
      await logout({ remote: false });
      push('Your account has been scheduled for deletion.', 'success');
    } catch (err) {
      setDeleteError(err.message);
      setConfirmDelete(false);
      push(err.message, 'error');
    } finally {
      setSaving('');
    }
  }

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }]} current="Settings" />
      <PageHeader
        eyebrow="Your account"
        title="Account settings"
        description="Manage how you appear to other members, how TrustFind contacts you, and how your account is secured."
      />

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <a key={section.id} href={`#${section.id}`}>
                <Icon size={16} aria-hidden="true" />
                {section.label}
              </a>
            );
          })}
        </nav>

        <div className="settings-content">
          <section className="settings-card" id="profile" aria-labelledby="profile-heading">
            <div className="profile-summary">
              <Avatar name={user.fullName} />
              <div>
                <strong>{user.fullName}</strong>
                <span>{user.email}</span>
              </div>
            </div>
            <div className="profile-badges">
              <Badge tone="neutral">{user.role}</Badge>
              {user.emailVerified ? (
                <Badge tone="green" icon={MailCheck}>
                  Email verified
                </Badge>
              ) : (
                <Badge tone="amber">Email not verified</Badge>
              )}
              {otpVerifiedRecently && (
                <Badge tone="teal" icon={ShieldCheck}>
                  Code verified recently
                </Badge>
              )}
            </div>

            <SectionHead
              id="profile-heading"
              icon={UserRound}
              title="Profile"
              description="Your name and contact details are shown only where a report needs them."
            />
            <form onSubmit={saveProfile} noValidate>
              <div className="form-grid">
                <Field label="Full name" htmlFor="settings-name" error={profileErrors.fullName}>
                  <input
                    id="settings-name"
                    value={profile.fullName}
                    onChange={(e) => updateProfile('fullName', e.target.value)}
                    autoComplete="name"
                    aria-invalid={Boolean(profileErrors.fullName)}
                    aria-describedby={profileErrors.fullName ? 'settings-name-error' : undefined}
                  />
                </Field>
                <Field label="Phone (optional)" htmlFor="settings-phone" error={profileErrors.phone}>
                  <input
                    id="settings-phone"
                    value={profile.phone}
                    onChange={(e) => updateProfile('phone', e.target.value)}
                    autoComplete="tel"
                    inputMode="tel"
                    aria-invalid={Boolean(profileErrors.phone)}
                    aria-describedby={profileErrors.phone ? 'settings-phone-error' : undefined}
                  />
                </Field>
                <Field label="Language" htmlFor="settings-locale" hint="Used in reports and the assistant.">
                  <select
                    id="settings-locale"
                    value={profile.locale}
                    onChange={(e) => updateProfile('locale', e.target.value)}
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </Field>
                <Field label="Email" htmlFor="settings-email" hint="Contact support to change your sign-in email.">
                  <input id="settings-email" value={user.email} readOnly />
                </Field>
              </div>
              <div className="settings-actions">
                <button className="btn" type="submit" disabled={saving === 'profile'}>
                  <Save size={15} aria-hidden="true" />
                  {saving === 'profile' ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          </section>

          <section className="settings-card" id="privacy" aria-labelledby="privacy-heading">
            <SectionHead
              id="privacy-heading"
              icon={ShieldCheck}
              title="Privacy"
              description="Choose whether your contact details are visible to other members."
            />
            <SwitchRow
              title="Hide my email from other members"
              description="Your email is never included in public listings, member lists, or match notifications."
              checked={privacy.hideEmail}
              onChange={(checked) => setPrivacy((current) => ({ ...current, hideEmail: checked }))}
            />
            <SwitchRow
              title="Hide my phone number from other members"
              description="Only you and moderators reviewing a claim can see your phone number."
              checked={privacy.hidePhone}
              onChange={(checked) => setPrivacy((current) => ({ ...current, hidePhone: checked }))}
            />
            <p className="form-note">
              <LockKeyhole size={15} aria-hidden="true" />
              <span>
                Private claim answers and recovery details are never governed by these switches. They
                stay visible only to the claim parties and moderators.
              </span>
            </p>
            <div className="settings-actions">
              <button className="btn" type="button" onClick={savePrivacy} disabled={saving === 'privacy'}>
                <Save size={15} aria-hidden="true" />
                {saving === 'privacy' ? 'Saving…' : 'Save privacy settings'}
              </button>
            </div>
          </section>

          <section className="settings-card" id="security" aria-labelledby="security-heading">
            <SectionHead
              id="security-heading"
              icon={LockKeyhole}
              title="Security"
              description="Change your password and verify control of your email address."
            />
            <form onSubmit={changePassword} noValidate>
              <div className="form-grid">
                <div className="span-2">
                  <PasswordField
                    id="settings-current-password"
                    label="Current password"
                    value={password.current}
                    onChange={(e) => {
                      setPassword((current) => ({ ...current, current: e.target.value }));
                      setPasswordErrors((current) => ({ ...current, current: '' }));
                    }}
                    error={passwordErrors.current}
                    autoComplete="current-password"
                  />
                </div>
                <PasswordField
                  id="settings-new-password"
                  label="New password"
                  value={password.next}
                  onChange={(e) => {
                    setPassword((current) => ({ ...current, next: e.target.value }));
                    setPasswordErrors((current) => ({ ...current, next: '' }));
                  }}
                  error={passwordErrors.next}
                  autoComplete="new-password"
                />
                <PasswordField
                  id="settings-confirm-password"
                  label="Confirm new password"
                  value={password.confirm}
                  onChange={(e) => {
                    setPassword((current) => ({ ...current, confirm: e.target.value }));
                    setPasswordErrors((current) => ({ ...current, confirm: '' }));
                  }}
                  error={passwordErrors.confirm}
                  autoComplete="new-password"
                />
              </div>
              {password.next && (
                <div className="pw-meter" aria-live="polite">
                  <div className="pw-meter-bars" aria-hidden="true">
                    {[0, 1, 2, 3].map((index) => (
                      <span key={index} className={index < score ? 'on' : ''} />
                    ))}
                  </div>
                  <span className="pw-meter-label">
                    Password strength: {SCORE_LABELS[score]}
                    {score < 3 ? ' — add length, capitals, and a symbol.' : ''}
                  </span>
                </div>
              )}
              <div className="settings-actions">
                <button className="btn" type="submit" disabled={saving === 'password'}>
                  <Save size={15} aria-hidden="true" />
                  {saving === 'password' ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>

            <div className="otp-panel">
              <div className="otp-panel-head">
                <span className="icon-tile small" aria-hidden="true">
                  <MailCheck size={16} />
                </span>
                <div>
                  <h3>Email control check</h3>
                  <p>
                    A one-time code confirms you can open this inbox. It is never treated as proof that
                    you own an item.
                  </p>
                </div>
              </div>
              {otpVerifiedRecently && (
                <p className="otp-status">
                  <Badge tone="green" icon={ShieldCheck}>
                    Code verified recently
                  </Badge>
                </p>
              )}
              {otpNotice && (
                <p className="banner ok" role="status">
                  {otpNotice}
                </p>
              )}
              {otpError && (
                <p className="banner error" role="alert">
                  {otpError}
                </p>
              )}
              <div className="otp-actions">
                <button className="btn secondary" type="button" onClick={requestOtp} disabled={otpBusy === 'request'}>
                  {otpBusy === 'request' ? 'Sending…' : 'Send code'}
                </button>
                <form className="otp-row" onSubmit={verifyOtp} noValidate>
                  <Field label="One-time code" htmlFor="settings-otp">
                    <input
                      id="settings-otp"
                      className="code-input"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                    />
                  </Field>
                  <button className="btn" type="submit" disabled={otpBusy === 'verify'}>
                    {otpBusy === 'verify' ? 'Verifying…' : 'Verify code'}
                  </button>
                </form>
              </div>
            </div>

            <div className="otp-panel">
              <div className="otp-panel-head">
                <span className="icon-tile small" aria-hidden="true">
                  <KeyRound size={16} />
                </span>
                <div>
                  <h3>
                    Two-factor sign-in{' '}
                    {twoFactorEnabled ? (
                      <Badge tone="green" icon={ShieldCheck}>
                        On
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Off</Badge>
                    )}
                  </h3>
                  <p>
                    When on, every password sign-in also asks for a 6-digit code sent to your email.
                    The code confirms control of the inbox, not ownership of an item.
                  </p>
                </div>
              </div>
              {twoFactorNotice && (
                <p className="banner ok" role="status">
                  {twoFactorNotice}
                </p>
              )}
              {twoFactorError && (
                <p className="banner error" role="alert">
                  {twoFactorError}
                </p>
              )}
              {twoFactorEnabled ? (
                <form className="otp-actions" onSubmit={disableTwoFactor} noValidate>
                  <Field label="Password" htmlFor="settings-2fa-password">
                    <input
                      id="settings-2fa-password"
                      type="password"
                      value={disablePassword}
                      onChange={(event) => setDisablePassword(event.target.value)}
                      autoComplete="current-password"
                    />
                  </Field>
                  <button className="btn ghost" type="submit" disabled={twoFactorBusy === 'disable'}>
                    {twoFactorBusy === 'disable' ? 'Turning off…' : 'Turn off two-factor'}
                  </button>
                </form>
              ) : (
                <div className="otp-actions">
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={requestTwoFactor}
                    disabled={twoFactorBusy === 'request'}
                  >
                    {twoFactorBusy === 'request' ? 'Sending…' : 'Send setup code'}
                  </button>
                  <form className="otp-row" onSubmit={enableTwoFactor} noValidate>
                    <Field label="Setup code" htmlFor="settings-2fa-code">
                      <input
                        id="settings-2fa-code"
                        className="code-input"
                        value={twoFactorCode}
                        onChange={(event) =>
                          setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="000000"
                      />
                    </Field>
                    <button className="btn" type="submit" disabled={twoFactorBusy === 'enable'}>
                      {twoFactorBusy === 'enable' ? 'Enabling…' : 'Turn on two-factor'}
                    </button>
                  </form>
                </div>
              )}
            </div>

            {appLockSupported() && (
              <div className="otp-panel">
                <div className="otp-panel-head">
                  <span className="icon-tile small" aria-hidden="true">
                    <Smartphone size={16} />
                  </span>
                  <div>
                    <h3>
                      App lock{' '}
                      {lockConfigured ? (
                        <Badge tone="green" icon={LockKeyhole}>
                          On
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Off</Badge>
                      )}
                    </h3>
                    <p>
                      Require a 4–6 digit PIN when TrustFind returns from the background. The PIN is
                      stored as a salted hash on this device, never in the page.
                    </p>
                  </div>
                </div>
                {lockError && (
                  <p className="banner error" role="alert">
                    {lockError}
                  </p>
                )}
                {lockConfigured ? (
                  <div className="settings-actions">
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={removeAppLock}
                      disabled={lockBusy === 'remove'}
                    >
                      {lockBusy === 'remove' ? 'Removing…' : 'Remove app lock'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={saveAppLock} noValidate>
                    <div className="form-grid">
                      <Field label="New PIN" htmlFor="settings-lock-pin">
                        <input
                          id="settings-lock-pin"
                          type="password"
                          inputMode="numeric"
                          autoComplete="new-password"
                          maxLength={6}
                          value={lockPin}
                          onChange={(event) =>
                            setLockPin(event.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                        />
                      </Field>
                      <Field label="Confirm PIN" htmlFor="settings-lock-confirm">
                        <input
                          id="settings-lock-confirm"
                          type="password"
                          inputMode="numeric"
                          autoComplete="new-password"
                          maxLength={6}
                          value={lockConfirm}
                          onChange={(event) =>
                            setLockConfirm(event.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                        />
                      </Field>
                    </div>
                    <div className="settings-actions">
                      <button className="btn" type="submit" disabled={lockBusy === 'save'}>
                        <LockKeyhole size={15} aria-hidden="true" />
                        {lockBusy === 'save' ? 'Saving…' : 'Enable app lock'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            <div className="otp-panel">
              <div className="otp-panel-head">
                <span className="icon-tile small" aria-hidden="true">
                  <MonitorSmartphone size={16} />
                </span>
                <div>
                  <h3>Active sessions</h3>
                  <p>
                    Signing out here revokes this session. Use the button to revoke every device at
                    once, for example after losing a phone or seeing a sign-in you do not recognise.
                  </p>
                </div>
              </div>
              <div className="settings-actions">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => setConfirmSignOutAll(true)}
                  disabled={activityBusy}
                >
                  <LogOut size={15} aria-hidden="true" />
                  Sign out of all devices
                </button>
              </div>

              <div className="activity-head">
                <h4>Recent security activity</h4>
                <button
                  type="button"
                  className="link-btn"
                  onClick={loadActivity}
                  disabled={activityBusy}
                >
                  <RefreshCw size={12} aria-hidden="true" /> Refresh
                </button>
              </div>
              {activityError ? (
                <p className="help">{activityError}</p>
              ) : activity.length === 0 ? (
                <p className="help">No account activity has been recorded yet.</p>
              ) : (
                <ul className="activity-list">
                  {activity.slice(0, 8).map((entry, index) => (
                    <li className="activity-row" key={`${entry.action}-${entry.created_at}-${index}`}>
                      <span className="activity-dot" aria-hidden="true" />
                      <span className="activity-copy">
                        <strong>{actionLabel(entry.action)}</strong>
                        <span>
                          {formatWhen(entry.created_at)}
                          {entry.ip_address ? ` · ${entry.ip_address}` : ''}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="settings-card" id="notifications" aria-labelledby="notifications-heading">
            <SectionHead
              id="notifications-heading"
              icon={Bell}
              title="Notifications"
              description="Pick which events reach you in the app and by email."
            />
            <SwitchRow
              title="In-app notifications"
              description="Match suggestions, claim updates, and private messages appear behind the bell."
              checked={notifications.inApp}
              onChange={(checked) => setNotifications((current) => ({ ...current, inApp: checked }))}
            />
            <SwitchRow
              title="Email match alerts"
              description="An email when a new possible match is found for one of your reports."
              checked={notifications.emailMatches}
              onChange={(checked) => setNotifications((current) => ({ ...current, emailMatches: checked }))}
            />
            <SwitchRow
              title="Email claim updates"
              description="An email when a moderator reviews or requests more information on a claim."
              checked={notifications.emailClaims}
              onChange={(checked) => setNotifications((current) => ({ ...current, emailClaims: checked }))}
            />
            <SwitchRow
              title="Email recovery reminders"
              description="Reminders about a handover that is being arranged."
              checked={notifications.emailRecovery}
              onChange={(checked) => setNotifications((current) => ({ ...current, emailRecovery: checked }))}
            />
            <p className="form-note">
              <MailCheck size={15} aria-hidden="true" />
              <span>
                Email delivery depends on the mail provider configured for this deployment. In local
                development, messages may be printed to the server log instead.
              </span>
            </p>
            <div className="settings-actions">
              <button
                className="btn"
                type="button"
                onClick={saveNotifications}
                disabled={saving === 'notifications'}
              >
                <Save size={15} aria-hidden="true" />
                {saving === 'notifications' ? 'Saving…' : 'Save notification settings'}
              </button>
            </div>
          </section>

          <section className="settings-card danger-zone" id="delete-account" aria-labelledby="delete-heading">
            <SectionHead
              id="delete-heading"
              icon={TriangleAlert}
              title="Delete account"
              description="This disables sign-in and removes your contact details. Moderators may retain anonymized recovery records."
            />
            {deleteError && (
              <p className="banner error" id="settings-delete-error" role="alert">
                {deleteError}
              </p>
            )}
            <form onSubmit={askDelete} noValidate>
              <div className="danger-row">
                <Field label="Confirm your password" htmlFor="settings-delete-password">
                  <input
                    id="settings-delete-password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => {
                      setDeletePassword(e.target.value);
                      setDeleteError('');
                    }}
                    autoComplete="current-password"
                    aria-invalid={Boolean(deleteError)}
                    aria-describedby={deleteError ? 'settings-delete-error' : undefined}
                  />
                </Field>
                <button className="btn danger" type="submit" disabled={saving === 'delete'}>
                  <Trash2 size={15} aria-hidden="true" />
                  Delete my account
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOutAll}
        title="Sign out of every device?"
        description="All sessions, including this one, will be revoked immediately. You will need your password to sign in again. Two-factor settings are unchanged."
        confirmLabel="Sign out everywhere"
        cancelLabel="Stay signed in"
        busy={activityBusy}
        onConfirm={signOutEverywhere}
        onCancel={() => {
          if (!activityBusy) setConfirmSignOutAll(false);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this account?"
        description={`Sign-in will be disabled for ${user.email}, and your contact details will be removed. Moderators may keep anonymized recovery records. This action cannot be undone from the app.`}
        confirmLabel="Delete account"
        cancelLabel="Keep my account"
        busy={saving === 'delete'}
        onConfirm={destroy}
        onCancel={() => {
          if (saving !== 'delete') setConfirmDelete(false);
        }}
      />
    </>
  );
}
