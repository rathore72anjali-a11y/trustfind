import { useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  LockKeyhole,
  MailCheck,
  Save,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  UserRound
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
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
      await api('/auth/me', {
        method: 'PATCH',
        body: { currentPassword: password.current, newPassword: password.next }
      });
      setPassword({ current: '', next: '', confirm: '' });
      setPasswordErrors({});
      push('Password updated.');
    } catch (err) {
      setPasswordErrors({ current: err.message });
      focusFirstField({ current: err.message }, { current: 'settings-current-password' });
    } finally {
      setSaving('');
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
