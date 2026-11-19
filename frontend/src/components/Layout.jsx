import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  CircleHelp,
  Handshake,
  Languages,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  PackageSearch,
  QrCode,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  X
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useI18n } from '../i18n';
import { useToast } from './Toast';
import Logo from './Logo';
import { Avatar } from './ui';

const PUBLIC_LINKS = [
  { to: '/browse', label: 'nav.browse', icon: Search },
  { to: '/lost', label: 'nav.lost', icon: PackageSearch },
  { to: '/found', label: 'nav.found', icon: Handshake },
  { to: '/map', label: 'nav.map', icon: MapPin }
];

const MEMBER_LINKS = [
  { to: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/browse', label: 'nav.browse', icon: Search },
  { to: '/lost', label: 'nav.lost', icon: PackageSearch },
  { to: '/found', label: 'nav.found', icon: Handshake },
  { to: '/matches', label: 'nav.matches', icon: Sparkles },
  { to: '/messages', label: 'nav.messages', icon: MessageSquare }
];

const PROFILE_LINKS = [
  { to: '/notifications', label: 'nav.notifications', icon: Bell },
  { to: '/qr', label: 'nav.qr', icon: QrCode },
  { to: '/organizations', label: 'nav.organizations', icon: Building2 },
  { to: '/analytics', label: 'nav.analytics', icon: BarChart3 },
  { to: '/settings', label: 'nav.settings', icon: SettingsIcon },
  { to: '/help', label: 'nav.help', icon: CircleHelp }
];

function navClass(isActive) {
  return `nav-link${isActive ? ' active' : ''}`;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { t, lang, changeLanguage } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('tf_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const profileRef = useRef(null);
  const profileBtnRef = useRef(null);
  const mobileToggleRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('tf_theme', theme);
  }, [theme]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const id = decodeURIComponent(location.hash.slice(1));
    const timer = setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    document.body.classList.toggle('nav-open', mobileOpen);
    return () => document.body.classList.remove('nav-open');
  }, [mobileOpen]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      const active = document.activeElement;
      if (profileOpen && profileRef.current?.contains(active)) profileBtnRef.current?.focus();
      if (mobileOpen && document.getElementById('mobile-nav')?.contains(active)) {
        mobileToggleRef.current?.focus();
      }
      setProfileOpen(false);
      setMobileOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [profileOpen, mobileOpen]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    function onPointerDown(event) {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [profileOpen]);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return undefined;
    }
    let active = true;
    function loadUnread() {
      api('/notifications')
        .then((data) => {
          if (active) setUnread(data.notifications.filter((n) => !n.isRead).length);
        })
        .catch(() => {});
    }
    loadUnread();
    const timer = setInterval(loadUnread, 45000);
    window.addEventListener('tf:notifications-changed', loadUnread);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('tf:notifications-changed', loadUnread);
    };
  }, [user, location.pathname]);

  const isPrivileged = user && (user.role === 'admin' || user.role === 'moderator');
  const onHowItWorks = location.pathname === '/' && location.hash === '#how-it-works';
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      push(t('nav.signedOut'), 'info');
      navigate('/');
    } finally {
      setLoggingOut(false);
      setMobileOpen(false);
      setProfileOpen(false);
    }
  }

  function renderDesktopLinks() {
    if (!user) {
      return (
        <>
          {PUBLIC_LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => navClass(isActive)}>
              {t(label)}
            </NavLink>
          ))}
          <Link to="/#how-it-works" className={navClass(onHowItWorks)}>
            {t('nav.howItWorks')}
          </Link>
          <NavLink to="/help" className={({ isActive }) => navClass(isActive)}>
            {t('nav.help')}
          </NavLink>
        </>
      );
    }
    return (
      <>
        {MEMBER_LINKS.map(({ to, label }) => (
          <NavLink key={to} to={to} className={({ isActive }) => navClass(isActive)}>
            {t(label)}
          </NavLink>
        ))}
        {isPrivileged && (
          <NavLink to="/admin" className={({ isActive }) => navClass(isActive)}>
            {t('nav.admin')}
          </NavLink>
        )}
      </>
    );
  }

  function renderMobileLinks() {
    if (!user) {
      return (
        <div className="mobile-nav-group">
          {PUBLIC_LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => navClass(isActive)}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={17} aria-hidden="true" />
              {t(label)}
            </NavLink>
          ))}
          <Link to="/#how-it-works" className={navClass(onHowItWorks)} onClick={() => setMobileOpen(false)}>
            <CircleHelp size={17} aria-hidden="true" />
            {t('nav.howItWorks')}
          </Link>
          <NavLink
            to="/help"
            className={({ isActive }) => navClass(isActive)}
            onClick={() => setMobileOpen(false)}
          >
            <CircleHelp size={17} aria-hidden="true" />
            {t('nav.help')}
          </NavLink>
        </div>
      );
    }
    return (
      <>
        <div className="mobile-nav-group">
          {MEMBER_LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => navClass(isActive)}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={17} aria-hidden="true" />
              {t(label)}
            </NavLink>
          ))}
        </div>
        <div className="mobile-nav-group">
          {PROFILE_LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => navClass(isActive)}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={17} aria-hidden="true" />
              {t(label)}
              {to === '/notifications' && unread > 0 && (
                <span className="menu-badge">{unread > 9 ? '9+' : unread}</span>
              )}
            </NavLink>
          ))}
          {isPrivileged && (
            <NavLink
              to="/admin"
              className={({ isActive }) => navClass(isActive)}
              onClick={() => setMobileOpen(false)}
            >
              <ShieldCheck size={17} aria-hidden="true" />
              {t('nav.adminDashboard')}
            </NavLink>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Logo />
          <nav className="nav-desktop" aria-label="Primary">
            {renderDesktopLinks()}
          </nav>
          <div className="nav-actions">
            <button
              type="button"
              className="icon-btn lang-btn"
              onClick={() => changeLanguage(lang === 'en' ? 'hi' : 'en')}
              aria-label={t('nav.language')}
              title={t('nav.language')}
            >
              <Languages size={16} />
              <span className="lang-code">{lang === 'en' ? 'हिं' : 'EN'}</span>
            </button>
            <button
              type="button"
              className="icon-btn theme-btn"
              onClick={() => setTheme(nextTheme)}
              aria-label={t('nav.switchTheme', { mode: nextTheme })}
              title={t('nav.switchTheme', { mode: nextTheme })}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {user && (
              <Link
                to="/notifications"
                className="icon-btn"
                aria-label={
                  unread > 0 ? `Notifications, ${unread} unread` : 'Notifications, none unread'
                }
                title="Notifications"
              >
                <Bell size={18} />
                {unread > 0 && (
                  <span className="badge-dot" aria-hidden="true">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <div className="profile-wrap" ref={profileRef}>
                <button
                  type="button"
                  className="profile-btn"
                  ref={profileBtnRef}
                  onClick={() => setProfileOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                >
                  <Avatar name={user.fullName} />
                  <span className="profile-name">{user.fullName?.split(' ')[0] || 'Account'}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {profileOpen && (
                  <div className="profile-menu" role="menu" aria-label="Account menu">
                    <div className="menu-header">
                      <strong>{user.fullName}</strong>
                      <span>{user.email}</span>
                    </div>
                    <Link className="menu-item" role="menuitem" to="/dashboard">
                      <LayoutDashboard size={16} aria-hidden="true" />
                      {t('nav.dashboard')}
                    </Link>
                    <Link className="menu-item" role="menuitem" to="/notifications">
                      <Bell size={16} aria-hidden="true" />
                      {t('nav.notifications')}
                      {unread > 0 && <span className="menu-badge">{unread}</span>}
                    </Link>
                    <Link className="menu-item" role="menuitem" to="/settings">
                      <SettingsIcon size={16} aria-hidden="true" />
                      {t('nav.settings')}
                    </Link>
                    <div className="menu-divider" role="separator" />
                    {PROFILE_LINKS.slice(1, 4).map(({ to, label, icon: Icon }) => (
                      <Link className="menu-item" role="menuitem" to={to} key={to}>
                        <Icon size={16} aria-hidden="true" />
                        {t(label)}
                      </Link>
                    ))}
                    {isPrivileged && (
                      <Link className="menu-item" role="menuitem" to="/admin">
                        <ShieldCheck size={16} aria-hidden="true" />
                        {t('nav.adminDashboard')}
                      </Link>
                    )}
                    <div className="menu-divider" role="separator" />
                    <button
                      type="button"
                      className="menu-item danger"
                      role="menuitem"
                      onClick={handleLogout}
                      disabled={loggingOut}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      {loggingOut ? t('nav.signingOut') : t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="header-cta">
                <Link className="btn ghost sm" to="/login">
                  {t('nav.signIn')}
                </Link>
                <Link className="btn sm" to="/register">
                  {t('nav.createAccount')}
                </Link>
              </div>
            )}
            <button
              type="button"
              className="icon-btn mobile-toggle"
              ref={mobileToggleRef}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              title={mobileOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile primary">
          {user && (
            <div className="mobile-user">
              <Avatar name={user.fullName} />
              <div>
                <strong>{user.fullName}</strong>
                <span>{user.email}</span>
              </div>
            </div>
          )}
          {renderMobileLinks()}
          <div className="mobile-actions">
            {user ? (
              <button
                type="button"
                className="btn ghost block"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                <LogOut size={16} aria-hidden="true" />
                {loggingOut ? t('nav.signingOut') : t('nav.logout')}
              </button>
            ) : (
              <>
                <Link className="btn secondary block" to="/login" onClick={() => setMobileOpen(false)}>
                  {t('nav.signIn')}
                </Link>
                <Link className="btn block" to="/register" onClick={() => setMobileOpen(false)}>
                  {t('nav.createAccount')}
                </Link>
              </>
            )}
            <button
              type="button"
              className="btn ghost block"
              onClick={() => changeLanguage(lang === 'en' ? 'hi' : 'en')}
              aria-label={t('nav.language')}
            >
              <Languages size={16} aria-hidden="true" />
              {lang === 'en' ? 'हिंदी' : 'English'}
            </button>
            <button
              type="button"
              className="btn ghost block"
              onClick={() => setTheme(nextTheme)}
              aria-label={t('nav.switchTheme', { mode: nextTheme })}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
            </button>
          </div>
        </nav>
      )}

      <main id="main" className="page" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-grid">
            <div className="footer-brand">
              <Logo light />
              <p>{t('foot.tagline')}</p>
              <span className="footer-badge">
                <ShieldCheck size={13} aria-hidden="true" />
                {t('foot.private')}
              </span>
            </div>
            <div className="footer-col">
              <h2>{t('foot.explore')}</h2>
              <Link to="/browse">{t('foot.browse')}</Link>
              <Link to="/lost">{t('foot.lost')}</Link>
              <Link to="/found">{t('foot.found')}</Link>
              <Link to="/map">{t('foot.map')}</Link>
              <Link to="/#how-it-works">{t('foot.how')}</Link>
              <Link to="/help">{t('foot.help')}</Link>
            </div>
            <div className="footer-col">
              <h2>{t('foot.trust')}</h2>
              <Link to="/#how-matching-works">{t('foot.matching')}</Link>
              <Link to="/privacy">{t('foot.privacy')}</Link>
              <Link to="/privacy#terms">{t('foot.terms')}</Link>
              <Link to="/help#contact">{t('foot.contact')}</Link>
            </div>
            <div className="footer-col">
              <h2>{t('foot.account')}</h2>
              {user ? (
                <>
                  <Link to="/dashboard">{t('foot.dashboard')}</Link>
                  <Link to="/report/lost">{t('foot.reportLost')}</Link>
                  <Link to="/report/found">{t('foot.reportFound')}</Link>
                  <Link to="/settings">{t('foot.settings')}</Link>
                </>
              ) : (
                <>
                  <Link to="/login">{t('foot.signIn')}</Link>
                  <Link to="/register">{t('foot.register')}</Link>
                  <Link to="/report/lost">{t('foot.reportLost')}</Link>
                  <Link to="/report/found">{t('foot.reportFound')}</Link>
                </>
              )}
            </div>
          </div>
          <div className="footer-bottom">
            <div>
              <p>
                © {new Date().getFullYear()} TrustFind. {t('foot.rights')}
              </p>
              <span className="footer-note">
                <CircleHelp size={13} aria-hidden="true" />
                {t('foot.docs')}
              </span>
            </div>
            <div className="footer-bottom-links">
              <Link to="/help#about">{t('foot.account')}</Link>
              <Link to="/help#contact">{t('foot.contact')}</Link>
              <Link to="/privacy">{t('foot.privacy')}</Link>
              <Link to="/privacy#terms">{t('foot.terms')}</Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
