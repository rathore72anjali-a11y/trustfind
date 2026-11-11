import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  CircleHelp,
  Handshake,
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
import { useToast } from './Toast';
import Logo from './Logo';
import { Avatar } from './ui';

const PUBLIC_LINKS = [
  { to: '/browse', label: 'Browse', icon: Search },
  { to: '/lost', label: 'Lost', icon: PackageSearch },
  { to: '/found', label: 'Found', icon: Handshake },
  { to: '/map', label: 'Map', icon: MapPin }
];

const MEMBER_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/browse', label: 'Browse', icon: Search },
  { to: '/lost', label: 'Lost', icon: PackageSearch },
  { to: '/found', label: 'Found', icon: Handshake },
  { to: '/matches', label: 'Matches', icon: Sparkles },
  { to: '/messages', label: 'Messages', icon: MessageSquare }
];

const PROFILE_LINKS = [
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/qr', label: 'QR registry', icon: QrCode },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Account settings', icon: SettingsIcon },
  { to: '/help', label: 'Help & contact', icon: CircleHelp }
];

function navClass(isActive) {
  return `nav-link${isActive ? ' active' : ''}`;
}

export default function Layout() {
  const { user, logout } = useAuth();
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
      push('You have been signed out.', 'info');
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
              {label}
            </NavLink>
          ))}
          <Link to="/#how-it-works" className={navClass(onHowItWorks)}>
            How it works
          </Link>
          <NavLink to="/help" className={({ isActive }) => navClass(isActive)}>
            Help
          </NavLink>
        </>
      );
    }
    return (
      <>
        {MEMBER_LINKS.map(({ to, label }) => (
          <NavLink key={to} to={to} className={({ isActive }) => navClass(isActive)}>
            {label}
          </NavLink>
        ))}
        {isPrivileged && (
          <NavLink to="/admin" className={({ isActive }) => navClass(isActive)}>
            Admin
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
              {label}
            </NavLink>
          ))}
          <Link to="/#how-it-works" className={navClass(onHowItWorks)} onClick={() => setMobileOpen(false)}>
            <CircleHelp size={17} aria-hidden="true" />
            How it works
          </Link>
          <NavLink
            to="/help"
            className={({ isActive }) => navClass(isActive)}
            onClick={() => setMobileOpen(false)}
          >
            <CircleHelp size={17} aria-hidden="true" />
            Help & contact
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
              {label}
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
              {label}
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
              Admin dashboard
            </NavLink>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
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
              className="icon-btn theme-btn"
              onClick={() => setTheme(nextTheme)}
              aria-label={`Switch to ${nextTheme} mode`}
              title={`Switch to ${nextTheme} mode`}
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
                      Dashboard
                    </Link>
                    <Link className="menu-item" role="menuitem" to="/notifications">
                      <Bell size={16} aria-hidden="true" />
                      Notifications
                      {unread > 0 && <span className="menu-badge">{unread}</span>}
                    </Link>
                    <Link className="menu-item" role="menuitem" to="/settings">
                      <SettingsIcon size={16} aria-hidden="true" />
                      Account settings
                    </Link>
                    <div className="menu-divider" role="separator" />
                    {PROFILE_LINKS.slice(1, 4).map(({ to, label, icon: Icon }) => (
                      <Link className="menu-item" role="menuitem" to={to} key={to}>
                        <Icon size={16} aria-hidden="true" />
                        {label}
                      </Link>
                    ))}
                    {isPrivileged && (
                      <Link className="menu-item" role="menuitem" to="/admin">
                        <ShieldCheck size={16} aria-hidden="true" />
                        Admin dashboard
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
                      {loggingOut ? 'Signing out…' : 'Log out'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="header-cta">
                <Link className="btn ghost sm" to="/login">
                  Sign in
                </Link>
                <Link className="btn sm" to="/register">
                  Create account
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
                {loggingOut ? 'Signing out…' : 'Log out'}
              </button>
            ) : (
              <>
                <Link className="btn secondary block" to="/login" onClick={() => setMobileOpen(false)}>
                  Sign in
                </Link>
                <Link className="btn block" to="/register" onClick={() => setMobileOpen(false)}>
                  Create account
                </Link>
              </>
            )}
            <button
              type="button"
              className="btn ghost block"
              onClick={() => setTheme(nextTheme)}
              aria-label={`Switch to ${nextTheme} mode`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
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
              <p>
                A privacy-first lost and found platform. Report an item, review AI similarity
                signals, verify a claim, and record the handover safely.
              </p>
              <span className="footer-badge">
                <ShieldCheck size={13} aria-hidden="true" />
                Private by default
              </span>
            </div>
            <div className="footer-col">
              <h2>Explore</h2>
              <Link to="/browse">Browse items</Link>
              <Link to="/lost">Lost items</Link>
              <Link to="/found">Found items</Link>
              <Link to="/map">Lost &amp; found map</Link>
              <Link to="/#how-it-works">How it works</Link>
              <Link to="/help">Help centre</Link>
            </div>
            <div className="footer-col">
              <h2>Trust &amp; safety</h2>
              <Link to="/#how-matching-works">How matching works</Link>
              <Link to="/privacy">Privacy policy</Link>
              <Link to="/privacy#terms">Terms of use</Link>
              <Link to="/help#contact">Contact &amp; support</Link>
            </div>
            <div className="footer-col">
              <h2>Account</h2>
              {user ? (
                <>
                  <Link to="/dashboard">Dashboard</Link>
                  <Link to="/report/lost">Report lost item</Link>
                  <Link to="/report/found">Report found item</Link>
                  <Link to="/settings">Privacy &amp; settings</Link>
                </>
              ) : (
                <>
                  <Link to="/login">Sign in</Link>
                  <Link to="/register">Create account</Link>
                  <Link to="/report/lost">Report lost item</Link>
                  <Link to="/report/found">Report found item</Link>
                </>
              )}
            </div>
          </div>
          <div className="footer-bottom">
            <div>
              <p>
                © {new Date().getFullYear()} TrustFind. Approximate locations only. AI similarity is
                not proof of ownership and every claim is reviewed by a person.
              </p>
              <span className="footer-note">
                <CircleHelp size={13} aria-hidden="true" />
                Project information and limitations are documented in the help centre.
              </span>
            </div>
            <div className="footer-bottom-links">
              <Link to="/help#about">About</Link>
              <Link to="/help#contact">Contact</Link>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/privacy#terms">Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
