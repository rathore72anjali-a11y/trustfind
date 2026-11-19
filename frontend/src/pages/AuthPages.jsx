import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  CircleAlert,
  Eye,
  EyeOff,
  Handshake,
  LockKeyhole,
  MailCheck,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useI18n } from '../i18n';
import { useToast } from '../components/Toast';
import Logo from '../components/Logo';
import { Field } from '../components/ui';

const LoginScene = lazy(() => import('../components/LoginScene'));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TRUST_POINTS = [
  'Claims are reviewed by people, not decided by a similarity score',
  'Conversations stay inside TrustFind — contact details are not published',
  'Passwords are hashed with bcrypt and sessions expire'
];

function AuthShell({ title, intro, children, footer }) {
  return (
    <div className="auth-wrap">
      <aside className="auth-aside">
        <div className="auth-aside-media">
          <img src="/images/auth-secure-claims.webp" alt="" />
        </div>
        <div className="auth-aside-brand">
          <Logo to="/" light />
        </div>
        <div className="auth-aside-content">
          <h2>Private claims. Fair returns.</h2>
          <p>
            TrustFind connects lost and found reports with careful, human-reviewed claims. Private
            answers and evidence never appear on public pages.
          </p>
          <ul className="auth-points">
            {TRUST_POINTS.map((point) => (
              <li key={point}>
                <ShieldCheck size={15} aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="auth-main">
        <Logo to="/" />
        <h1>{title}</h1>
        {intro && <p className="auth-intro">{intro}</p>}
        {children}
        {footer && <p className="auth-switch">{footer}</p>}
        <Link className="auth-back" to="/">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </div>
  );
}

function PasswordInput({ id, name, label, autoComplete, value, onChange, error }) {
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="password-wrap">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          required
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

function FormError({ children }) {
  return (
    <div className="banner error" role="alert">
      <CircleAlert size={16} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function Login() {
  const { login, verifyTwoFactor } = useAuth();
  const { push } = useToast();
  const { t, lang, changeLanguage } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    document.body.classList.add('login-body');
    return () => document.body.classList.remove('login-body');
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    const next = {};
    if (!form.email.trim()) next.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setError('');
    setLoading(true);
    try {
      const result = await login(form.email.trim(), form.password);
      if (result.twoFactorRequired) {
        setChallenge(result);
        setCode('');
        push(`A 6-digit code was sent to ${result.sentTo}.`, 'info');
        return;
      }
      push(`Signed in as ${result.fullName || result.email}.`, 'success');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function onVerify(event) {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit code from your email.');
      document.getElementById('login-otp')?.focus();
      return;
    }
    setLoading(true);
    try {
      const user = await verifyTwoFactor(challenge.challengeToken, code.trim());
      push(`Signed in as ${user.fullName || user.email}.`, 'success');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    setError('');
    setLoading(true);
    try {
      const result = await login(form.email.trim(), form.password);
      if (result.twoFactorRequired) {
        setChallenge(result);
        setCode('');
        push(t('login.codeSent'), 'success');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <a className="skip-link" href="#login-form">
        Skip to sign-in
      </a>
      <div className="login-ambient" aria-hidden="true">
        <span className="login-orb orb-one" />
        <span className="login-orb orb-two" />
        <span className="login-orb orb-three" />
      </div>

      <div className="login-shell">
        <section className="login-visual" aria-labelledby="login-visual-title">
          <div className="login-visual-top">
            <span className="login-visual-tag">
              <Sparkles size={14} aria-hidden="true" />
              Find · Match · Return
            </span>
            <Link to="/" className="login-ghost-link">
              <ArrowLeft size={15} aria-hidden="true" />
              Back to home
            </Link>
          </div>

          <div className="login-stage">
            <Suspense
              fallback={
                <div className="login-scene-loading" aria-hidden="true">
                  <span className="login-loader-ring" />
                </div>
              }
            >
              <LoginScene />
            </Suspense>
          </div>

          <div className="login-visual-scrim" aria-hidden="true" />

          <div className="login-visual-copy">
            <span className="login-eyebrow">
              <span className="login-ping" aria-hidden="true" />
              AI-assisted · human-reviewed
            </span>
            <h2 id="login-visual-title">
              Lost in the crowd.
              <br />
              <em>Found</em> in one place.
            </h2>
            <p>
              Report what&apos;s missing, follow potential matches, and verify ownership privately —
              all in one secure place.
            </p>
            <div className="login-proof">
              <span>
                <ShieldCheck size={15} aria-hidden="true" />
                Private by default
              </span>
              <span>
                <Handshake size={15} aria-hidden="true" />
                Human-reviewed claims
              </span>
            </div>
          </div>
        </section>

        <section className="login-panel" aria-labelledby="login-title">
          <div className="login-card">
            <div className="login-card-top">
              <Logo to="/" light />
              <div className="login-card-top-actions">
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => changeLanguage(lang === 'en' ? 'hi' : 'en')}
                >
                  {lang === 'en' ? 'हिंदी' : 'English'}
                </button>
                <Link to="/" className="login-card-home">
                  <ArrowLeft size={14} aria-hidden="true" />
                  Home
                </Link>
              </div>
            </div>

            <div className="login-card-heading">
              <span className="login-kicker">
                <LockKeyhole size={13} aria-hidden="true" />
                {t('login.secure')}
              </span>
              <h1 id="login-title">{challenge ? t('login.otpTitle') : t('login.title')}</h1>
              <p>{challenge ? t('login.otpHint', { sentTo: challenge.sentTo }) : t('login.subtitle')}</p>
            </div>

            {error && <FormError>{error}</FormError>}

            {challenge ? (
              <form id="login-form" className="auth-form login-form" onSubmit={onVerify} noValidate>
                {challenge.devCode && (
                  <p className="banner ok" role="status">
                    {t('login.devCode', { code: challenge.devCode })}
                  </p>
                )}
                <Field label={t('login.otpCode')} htmlFor="login-otp">
                  <input
                    id="login-otp"
                    className="code-input"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="000000"
                    autoFocus
                  />
                </Field>
                <button className="btn login-submit block" disabled={loading}>
                  {loading ? (
                    t('login.verifying')
                  ) : (
                    <>
                      {t('login.verify')}
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
                <div className="login-form-row">
                  <button type="button" className="link-btn" onClick={resendCode} disabled={loading}>
                    {t('login.resend')}
                  </button>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setChallenge(null);
                      setCode('');
                      setError('');
                    }}
                  >
                    {t('login.useAnother')}
                  </button>
                </div>
              </form>
            ) : (
              <form id="login-form" className="auth-form login-form" onSubmit={onSubmit} noValidate>
                <Field label={t('login.email')} htmlFor="login-email" error={errors.email}>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    required
                  />
                </Field>
                <PasswordInput
                  id="login-password"
                  name="password"
                  label={t('login.password')}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  error={errors.password}
                />

                <div className="login-form-row">
                  <span>
                    <ShieldCheck size={14} aria-hidden="true" />
                    {t('login.private')}
                  </span>
                  <Link to="/forgot-password">{t('login.forgot')}</Link>
                </div>

                <button className="btn login-submit block" disabled={loading}>
                  {loading ? (
                    t('login.signing')
                  ) : (
                    <>
                      {t('login.submit')}
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>

                <p className="auth-note">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    TrustFind will never ask for your password by email, phone, or chat. Report
                    suspicious requests through <Link to="/help">{t('nav.help')}</Link>.
                  </span>
                </p>
              </form>
            )}

            <p className="login-switch">
              {t('login.new')} <Link to="/register">{t('login.create')}</Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

export function Register() {
  const { register } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
    locale: 'en'
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const hasMinLength = form.password.length >= 8;
  const hasLetterAndNumber = /[a-z]/i.test(form.password) && /\d/.test(form.password);
  const passwordsMatch = form.confirm.length > 0 && form.confirm === form.password;

  async function onSubmit(event) {
    event.preventDefault();
    const next = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your name (at least 2 characters).';
    if (!form.email.trim()) next.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.phone.trim()) {
      const digits = form.phone.replace(/\D/g, '');
      if (!/^[+()\d][\d\s()-]{6,19}$/.test(form.phone.trim()) || digits.length < 7 || digits.length > 15) {
        next.phone = 'Enter a valid phone number, or leave this blank.';
      }
    }
    if (!hasMinLength) next.password = 'Use at least 8 characters.';
    else if (!hasLetterAndNumber) next.password = 'Include at least one letter and one number.';
    if (!passwordsMatch) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setError('');
    setLoading(true);
    try {
      const data = await register({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || undefined,
        locale: form.locale
      });
      push(data.message || 'Account created.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      intro="Report items, receive match suggestions, and submit private claims."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {error && <FormError>{error}</FormError>}
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <Field label="Full name" htmlFor="register-name" error={errors.fullName}>
          <input
            id="register-name"
            name="fullName"
            autoComplete="name"
            value={form.fullName}
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'register-name-error' : undefined}
            required
          />
        </Field>
        <Field label="Email address" htmlFor="register-email" error={errors.email}>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            required
          />
        </Field>
        <Field
          label="Phone (optional)"
          htmlFor="register-phone"
          error={errors.phone}
          hint="Used only for account recovery. It is never shown on public item pages."
        >
          <input
            id="register-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'register-phone-error' : 'register-phone-hint'}
          />
        </Field>
        <PasswordInput
          id="register-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
          error={errors.password}
        />
        <ul className="password-hints" aria-live="polite">
          <li className={hasMinLength ? 'met' : ''}>
            {hasMinLength ? (
              <CheckCircle2 size={13} aria-hidden="true" />
            ) : (
              <Circle size={13} aria-hidden="true" />
            )}
            At least 8 characters
          </li>
          <li className={hasLetterAndNumber ? 'met' : ''}>
            {hasLetterAndNumber ? (
              <CheckCircle2 size={13} aria-hidden="true" />
            ) : (
              <Circle size={13} aria-hidden="true" />
            )}
            At least one letter and one number
          </li>
          <li className={passwordsMatch ? 'met' : ''}>
            {passwordsMatch ? (
              <CheckCircle2 size={13} aria-hidden="true" />
            ) : (
              <Circle size={13} aria-hidden="true" />
            )}
            Both password fields match
          </li>
        </ul>
        <PasswordInput
          id="register-confirm"
          name="confirm"
          label="Confirm password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(event) => setForm({ ...form, confirm: event.target.value })}
          error={errors.confirm}
        />
        <Field label="Preferred language" htmlFor="register-locale">
          <select
            id="register-locale"
            name="locale"
            value={form.locale}
            onChange={(event) => setForm({ ...form, locale: event.target.value })}
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>
        </Field>
        <button className="btn block" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-note">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>
            Review how reports, claims, and account data are handled in the{' '}
            <Link to="/privacy">privacy and security center</Link>.
          </span>
        </p>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  const [form, setForm] = useState({ email: '' });
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    if (!form.email.trim()) {
      setFieldError('Enter your email address.');
      return;
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      setFieldError('Enter a valid email address.');
      return;
    }
    setFieldError('');
    setError('');
    setLoading(true);
    try {
      const data = await api('/auth/forgot-password', {
        method: 'POST',
        body: { email: form.email.trim() }
      });
      setMsg(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      intro="Enter the email on your account. If it exists, we will send a time-limited reset link."
      footer={
        <>
          Remembered your password? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {error && <FormError>{error}</FormError>}
      {msg ? (
        <>
          <div className="auth-status ok" role="status">
            <MailCheck size={22} aria-hidden="true" />
            <div>
              <strong>Check your inbox</strong>
              <p>{msg}</p>
            </div>
          </div>
          <p className="auth-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              For privacy, TrustFind does not confirm whether an account exists. The link expires
              after a short time and can be used once.
            </span>
          </p>
          <Link className="btn block" to="/login">
            Back to sign in
          </Link>
        </>
      ) : (
        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <Field label="Email address" htmlFor="forgot-email" error={fieldError}>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              onChange={(event) => setForm({ email: event.target.value })}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? 'forgot-email-error' : undefined}
              required
            />
          </Field>
          <button className="btn block" disabled={loading}>
            {loading ? 'Sending reset link…' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function Reset() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const hasMinLength = form.password.length >= 8;
  const hasLetterAndNumber = /[a-z]/i.test(form.password) && /\d/.test(form.password);
  const passwordsMatch = form.confirm.length > 0 && form.confirm === form.password;

  async function onSubmit(event) {
    event.preventDefault();
    const next = {};
    if (!hasMinLength) next.password = 'Use at least 8 characters.';
    else if (!hasLetterAndNumber) next.password = 'Include at least one letter and one number.';
    if (!passwordsMatch) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setError('');
    setLoading(true);
    try {
      const data = await api('/auth/reset-password', {
        method: 'POST',
        body: { token, password: form.password }
      });
      setMsg(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Choose a new password">
        <div className="auth-status error" role="alert">
          <CircleAlert size={22} aria-hidden="true" />
          <div>
            <strong>This reset link is incomplete</strong>
            <p>Request a new link to continue. Reset links are single-use and expire.</p>
          </div>
        </div>
        <div className="info-actions">
          <Link className="btn" to="/forgot-password">
            Request a new link
          </Link>
          <Link className="btn ghost" to="/login">
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      intro="Use at least 8 characters. Signing in elsewhere will end this reset session."
      footer={
        <>
          Need a new link? <Link to="/forgot-password">Request another</Link>
        </>
      }
    >
      {error && <FormError>{error}</FormError>}
      {msg ? (
        <>
          <div className="auth-status ok" role="status">
            <CheckCircle2 size={22} aria-hidden="true" />
            <div>
              <strong>Password updated</strong>
              <p>{msg}</p>
            </div>
          </div>
          <Link className="btn block" to="/login">
            Sign in with your new password
          </Link>
        </>
      ) : (
        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <PasswordInput
            id="reset-password"
            name="password"
            label="New password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            error={errors.password}
          />
          <ul className="password-hints" aria-live="polite">
            <li className={hasMinLength ? 'met' : ''}>
              {hasMinLength ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : (
                <Circle size={13} aria-hidden="true" />
              )}
              At least 8 characters
            </li>
          </ul>
          <PasswordInput
            id="reset-confirm"
            name="confirm"
            label="Confirm new password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(event) => setForm({ ...form, confirm: event.target.value })}
            error={errors.confirm}
          />
          <button className="btn block" disabled={loading}>
            {loading ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState(token ? 'loading' : 'error');
  const [message, setMessage] = useState(
    token ? 'Verifying your email address…' : 'This verification link is missing its token.'
  );

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    api('/auth/verify-email', { method: 'POST', body: { token } })
      .then((data) => {
        if (!active) return;
        setMessage(data.message);
        setStatus('success');
      })
      .catch((err) => {
        if (!active) return;
        setMessage(err.message);
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthShell
      title="Email verification"
      intro="Verifying an email proves you can receive mail at that address. It is not proof of ownership for any item."
      footer={
        <>
          Need help? Visit <Link to="/help">Help &amp; contact</Link>
        </>
      }
    >
      {status === 'loading' && (
        <div className="auth-status" role="status">
          <MailCheck size={22} aria-hidden="true" />
          <div>
            <strong>Checking your link</strong>
            <p>{message}</p>
          </div>
        </div>
      )}
      {status === 'success' && (
        <>
          <div className="auth-status ok" role="status">
            <CheckCircle2 size={22} aria-hidden="true" />
            <div>
              <strong>Email verified</strong>
              <p>{message}</p>
            </div>
          </div>
          <p className="auth-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              Verified email only confirms control of the inbox. Item ownership still requires a
              claim reviewed by a moderator.
            </span>
          </p>
          <Link className="btn block" to="/login">
            Continue to sign in
          </Link>
        </>
      )}
      {status === 'error' && (
        <>
          <div className="auth-status error" role="alert">
            <CircleAlert size={22} aria-hidden="true" />
            <div>
              <strong>We could not verify this link</strong>
              <p>{message}</p>
            </div>
          </div>
          <div className="info-actions">
            <Link className="btn" to="/login">
              Sign in
            </Link>
            <Link className="btn ghost" to="/help">
              Get help
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
