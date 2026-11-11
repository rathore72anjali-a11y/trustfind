import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Copy,
  LayoutDashboard,
  Mail,
  MailCheck,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Avatar,
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  Skeleton,
  StatusBadge
} from '../components/ui';

const REPORT_STATUSES = [
  'reported',
  'potential_match',
  'claim_submitted',
  'under_review',
  'return_arranged',
  'recovered',
  'closed'
];

const FRAUD_STATUSES = ['open', 'reviewed', 'cleared'];
const DUPLICATE_STATUSES = ['open', 'dismissed', 'confirmed'];
const OPEN_CLAIM_STATUSES = ['submitted', 'needs_info', 'disputed'];
const CLOSED_CLAIM_STATUSES = ['approved', 'rejected', 'withdrawn'];
const EMPTY_STATUS_FORM = { reportId: '', status: '', note: '' };

const DUPLICATE_ACTIONS = {
  open: 'Reopen',
  dismissed: 'Dismiss',
  confirmed: 'Confirm as duplicate'
};

const FRAUD_ACTIONS = {
  open: 'Reopen',
  reviewed: 'Mark reviewed',
  cleared: 'Clear signal'
};

const ROLE_LABELS = {
  user: 'Member',
  moderator: 'Moderator',
  admin: 'Administrator'
};

const AUDIT_LABELS = {
  'admin.user_update': 'Member access updated',
  'admin.flag_review': 'Safety flag reviewed',
  'admin.report_status': 'Report status overridden',
  'user.register': 'Account created',
  'user.login': 'Signed in',
  'user.logout': 'Signed out',
  'user.otp_request': 'Email control code requested',
  'user.otp_verify': 'Email control code verified',
  'user.update_profile': 'Profile updated',
  'user.delete_account': 'Account deleted',
  'match.decision': 'Match suggestion reviewed',
  'claim.submit': 'Claim submitted',
  'claim.review': 'Claim reviewed',
  'org.create': 'Workspace created',
  'org.join': 'Workspace joined',
  'org.member_role': 'Workspace member role changed',
  'qr.create': 'QR tag created',
  'qr.disable': 'QR tag disabled',
  'recovery.confirm': 'Handover confirmed',
  'recovery.dispute': 'Handover disputed',
  'report.create': 'Report filed',
  'report.update': 'Report updated',
  'report.close': 'Report closed'
};

function humanize(value) {
  const text = String(value || '').replaceAll('_', ' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

function actionLabel(action) {
  if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
  return humanize(String(action || '').replaceAll('.', ' '));
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatScore(value) {
  const score = Number(value);
  if (!Number.isFinite(score)) return 'Score unavailable';
  return `${Math.round(score * 100)}% similarity`;
}

function flagSuccessMessage(kind, id, status) {
  const subject = kind === 'fraud' ? 'Safety signal' : 'Duplicate flag';
  const verbs = {
    open: 'reopened',
    reviewed: 'marked reviewed',
    cleared: 'cleared',
    dismissed: 'dismissed',
    confirmed: 'confirmed'
  };
  return `${subject} #${id} ${verbs[status] || `set to ${status}`}.`;
}

function SectionHead({ id, title, description, aside }) {
  return (
    <div className="panel-head">
      <div>
        <h2 id={id} tabIndex={-1}>
          {title}
        </h2>
        <p className="help">{description}</p>
      </div>
      {aside}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, hint }) {
  return (
    <article className="admin-kpi">
      <span className="admin-kpi-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="admin-kpi-copy">
        <span>{label}</span>
        <strong>{Number(value || 0).toLocaleString()}</strong>
        <small>{hint}</small>
      </div>
    </article>
  );
}

function ShowMore({ total, limit, setLimit, step }) {
  if (total <= step) return null;
  const expanded = limit >= total;
  return (
    <div className="admin-more">
      <button
        type="button"
        className="btn ghost sm"
        onClick={() => setLimit(expanded ? step : total)}
      >
        {expanded ? 'Show fewer' : `Show all ${total}`}
      </button>
    </div>
  );
}

function AdminSkeleton() {
  return (
    <div className="admin-layout" aria-busy="true">
      <div className="admin-sidebar" aria-hidden="true">
        <Skeleton className="text" style={{ width: '55%', margin: '8px 10px 18px' }} />
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton
            key={index}
            className="text"
            style={{ width: `${64 + (index % 3) * 10}%`, margin: '8px 10px' }}
          />
        ))}
      </div>
      <div className="admin-content" role="status" aria-label="Loading admin dashboard">
        <div className="admin-section">
          <Skeleton className="title" />
          <div className="admin-kpis">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} style={{ height: 92 }} />
            ))}
          </div>
        </div>
        <div className="admin-section">
          <Skeleton className="title" />
          <Skeleton style={{ height: 220 }} />
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const { push } = useToast();
  const isAdmin = user?.role === 'admin';

  const [users, setUsers] = useState([]);
  const [claims, setClaims] = useState([]);
  const [flags, setFlags] = useState({ duplicates: [], fraud: [] });
  const [logs, setLogs] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [statusForm, setStatusForm] = useState(EMPTY_STATUS_FORM);
  const [statusErrors, setStatusErrors] = useState({});
  const [claimFilter, setClaimFilter] = useState('all');
  const [claimsLimit, setClaimsLimit] = useState(8);
  const [duplicatesLimit, setDuplicatesLimit] = useState(5);
  const [fraudLimit, setFraudLimit] = useState(5);
  const [userQuery, setUserQuery] = useState('');
  const [usersLimit, setUsersLimit] = useState(10);
  const [logsLimit, setLogsLimit] = useState(10);
  const [activeSection, setActiveSection] = useState('admin-overview');

  const sections = useMemo(() => {
    const base = [
      { id: 'admin-overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'admin-claims', label: 'Claims', icon: ClipboardCheck },
      { id: 'admin-duplicates', label: 'Duplicate flags', icon: Copy },
      { id: 'admin-fraud', label: 'Fraud signals', icon: ShieldAlert },
      { id: 'admin-status', label: 'Status override', icon: SlidersHorizontal }
    ];
    if (isAdmin) {
      base.push(
        { id: 'admin-users', label: 'Users', icon: Users },
        { id: 'admin-organizations', label: 'Organizations', icon: Building2 },
        { id: 'admin-audit', label: 'Audit log', icon: ScrollText }
      );
    }
    return base;
  }, [isAdmin]);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const requests = [api('/admin/claims'), api('/admin/flags')];
        if (isAdmin) {
          requests.push(
            api('/admin/users'),
            api('/admin/audit'),
            api('/admin/organizations')
          );
        }
        const [claimsRes, flagsRes, usersRes, logsRes, orgsRes] = await Promise.all(requests);
        setClaims(claimsRes.claims || []);
        setFlags({
          duplicates: flagsRes.duplicates || [],
          fraud: flagsRes.fraud || []
        });
        if (isAdmin) {
          setUsers(usersRes.users || []);
          setLogs(logsRes.logs || []);
          setOrgs(orgsRes.organizations || []);
        }
        setUpdatedAt(new Date());
      } catch (err) {
        setLoadError(err.message || 'Admin data could not be loaded.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (loading) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = sections
      .map((section) => document.getElementById(section.id))
      .filter(Boolean);
    if (!nodes.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: '-18% 0px -70% 0px' }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [loading, sections]);

  const openClaims = useMemo(
    () => claims.filter((claim) => OPEN_CLAIM_STATUSES.includes(claim.status)),
    [claims]
  );
  const closedClaims = useMemo(
    () => claims.filter((claim) => CLOSED_CLAIM_STATUSES.includes(claim.status)),
    [claims]
  );
  const openDuplicates = flags.duplicates.filter((flag) => flag.status === 'open').length;
  const openFraud = flags.fraud.filter((flag) => flag.status === 'open').length;
  const activeUsers = users.filter((row) => Boolean(row.is_active)).length;
  const filteredUsers = useMemo(() => {
    const query = userQuery.trim().toLowerCase();
    if (!query) return users;
    return users.filter((row) =>
      `${row.full_name || ''} ${row.email || ''}`.toLowerCase().includes(query)
    );
  }, [users, userQuery]);

  const claimLists = { all: claims, open: openClaims, closed: closedClaims };
  const filteredClaims = claimLists[claimFilter] || claims;
  const visibleClaims = filteredClaims.slice(0, claimsLimit);
  const visibleUsers = filteredUsers.slice(0, usersLimit);
  const visibleDuplicates = flags.duplicates.slice(0, duplicatesLimit);
  const visibleFraud = flags.fraud.slice(0, fraudLimit);
  const visibleLogs = logs.slice(0, logsLimit);

  const hasData =
    claims.length > 0 ||
    flags.duplicates.length > 0 ||
    flags.fraud.length > 0 ||
    users.length > 0 ||
    logs.length > 0 ||
    orgs.length > 0;
  const initialError = !loading && Boolean(loadError) && !hasData;

  function goToSection(id) {
    const node = document.getElementById(id);
    if (!node) return;
    setActiveSection(id);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    const heading = node.querySelector('h2');
    heading?.focus({ preventScroll: true });
  }

  function sectionNav() {
    return (
      <nav className="admin-nav" aria-label="Admin sections">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.id}
              type="button"
              className={activeSection === section.id ? 'active' : ''}
              aria-current={activeSection === section.id ? 'true' : undefined}
              onClick={() => goToSection(section.id)}
            >
              <Icon size={15} aria-hidden="true" />
              {section.label}
            </button>
          );
        })}
      </nav>
    );
  }

  async function runAction(action, successMessage, options = {}) {
    setBusy(true);
    try {
      await action();
      push(successMessage);
      options.after?.();
      setConfirmAction(null);
      await load({ silent: true });
    } catch (err) {
      push(err.message || 'The action could not be completed.', 'error');
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  }

  function askFlagChange(kind, flag, status) {
    if (kind === 'duplicate' && status === 'confirmed') {
      setConfirmAction({
        title: 'Confirm this duplicate pair?',
        description: `Reports ${flag.report_a} and ${flag.report_b} will be marked as a confirmed duplicate. This records the review outcome and your account as reviewer; it does not penalise either member automatically.`,
        confirmLabel: 'Confirm duplicate',
        tone: 'default',
        action: () =>
          api(`/admin/flags/duplicate/${flag.id}`, { method: 'POST', body: { status } }),
        success: flagSuccessMessage(kind, flag.id, status)
      });
      return;
    }
    runAction(
      () => api(`/admin/flags/${kind}/${flag.id}`, { method: 'POST', body: { status } }),
      flagSuccessMessage(kind, flag.id, status)
    );
  }

  function askRoleChange(row, role) {
    if (!role || role === row.role) return;
    const from = (ROLE_LABELS[row.role] || row.role).toLowerCase();
    const to = (ROLE_LABELS[role] || role).toLowerCase();
    setConfirmAction({
      title: `Change role for ${row.full_name}?`,
      description: `This member will move from ${from} to ${to}.${
        role === 'admin'
          ? ' Administrators can manage member access, review safety flags, and read the audit log.'
          : ''
      }`,
      confirmLabel: 'Change role',
      tone: 'default',
      action: () => api(`/admin/users/${row.public_id}`, { method: 'PATCH', body: { role } }),
      success: `${row.full_name} is now ${to}.`
    });
  }

  function askActiveChange(row) {
    const isActive = Boolean(row.is_active);
    setConfirmAction({
      title: isActive ? `Disable ${row.full_name}'s account?` : `Enable ${row.full_name}'s account?`,
      description: isActive
        ? 'They will be unable to sign in, and their current session will be rejected on the next request. Their reports, claims, and messages are kept.'
        : 'They will be able to sign in again with their existing credentials.',
      confirmLabel: isActive ? 'Disable account' : 'Enable account',
      tone: isActive ? 'danger' : 'default',
      action: () =>
        api(`/admin/users/${row.public_id}`, {
          method: 'PATCH',
          body: { isActive: !isActive }
        }),
      success: `${row.full_name} is now ${isActive ? 'disabled' : 'active'}.`
    });
  }

  function askVerified(row) {
    setConfirmAction({
      title: 'Mark this email as verified?',
      description: `This records ${row.email} as verified without the member completing the email verification link. Only do this when the address has been confirmed through another trusted channel.`,
      confirmLabel: 'Mark verified',
      tone: 'default',
      action: () =>
        api(`/admin/users/${row.public_id}`, {
          method: 'PATCH',
          body: { emailVerified: true }
        }),
      success: `${row.full_name}'s email was marked as verified.`
    });
  }

  function updateStatusField(field, value) {
    setStatusForm((current) => ({ ...current, [field]: value }));
    if (statusErrors[field]) {
      setStatusErrors((current) => ({ ...current, [field]: '' }));
    }
  }

  function resetStatusForm() {
    setStatusForm(EMPTY_STATUS_FORM);
    setStatusErrors({});
  }

  function submitStatus(event) {
    event.preventDefault();
    const reportId = statusForm.reportId.trim();
    const note = statusForm.note.trim();
    const nextErrors = {};
    if (!reportId) {
      nextErrors.reportId = 'Enter the report ID.';
    } else if (!/^TF[LF]-\d{8}-[0-9A-F]{6}$/i.test(reportId)) {
      nextErrors.reportId = 'Report IDs look like TFL-20261023-A1B2C3.';
    }
    if (!statusForm.status) nextErrors.status = 'Choose the new status.';
    setStatusErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      document
        .getElementById(nextErrors.reportId ? 'admin-status-report' : 'admin-status-value')
        ?.focus();
      return;
    }
    const status = statusForm.status;
    setConfirmAction({
      title: 'Override this report status?',
      description: `Report ${reportId} will be forced to "${humanize(status)}". This bypasses the normal recovery workflow guard and is recorded in the audit log.${
        note ? ` Note: ${note}` : ''
      }`,
      confirmLabel: 'Apply status change',
      action: () =>
        api(`/admin/reports/${encodeURIComponent(reportId)}/status`, {
          method: 'POST',
          body: { status, note: note || 'Admin status change' }
        }),
      success: `Report ${reportId} moved to ${humanize(status).toLowerCase()}.`,
      after: resetStatusForm
    });
  }

  const roleOptions = ['user', 'moderator', 'admin'];

  return (
    <>
      <Breadcrumbs items={[{ to: '/dashboard', label: 'Dashboard' }]} current="Admin" />
      <PageHeader
        eyebrow="Trust & safety"
        title="Admin dashboard"
        description="Review claims, duplicate and fraud signals, member access, and workspace records. Automated signals support human judgement; they are never treated as accusations."
        actions={
          <>
            <button
              type="button"
              className="btn ghost"
              onClick={() => load({ silent: true })}
              disabled={loading || refreshing}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <Link className="btn" to="/analytics">
              <BarChart3 size={15} aria-hidden="true" />
              Open analytics
            </Link>
          </>
        }
      />

      <div className="notice-stack">
        <div className="banner" role="note">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Human review required.</strong> Duplicate and fraud signals help a person
            decide what to check next; they never accuse a member automatically, and a flag alone
            never changes anyone&apos;s access.
          </div>
        </div>
        {loadError && !initialError && (
          <div className="banner error" role="alert">
            <AlertTriangle size={17} aria-hidden="true" />
            <div>
              <strong>Refresh failed.</strong> {loadError}
            </div>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => load({ silent: true })}
              disabled={refreshing}
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <AdminSkeleton />
      ) : initialError ? (
        <div className="admin-section">
          <EmptyState
            icon={ShieldAlert}
            title="Admin data could not be loaded"
            description={loadError}
            action={
              <button type="button" className="btn" onClick={() => load()}>
                Try again
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="admin-mobile-nav">{sectionNav()}</div>
          <div className="admin-layout">
            <aside className="admin-sidebar">
              <h2>Dashboard</h2>
              {sectionNav()}
            </aside>

            <div className="admin-content">
              <section
                className="admin-section"
                id="admin-overview"
                aria-labelledby="admin-overview-title"
              >
                <SectionHead
                  id="admin-overview-title"
                  title="Review overview"
                  description="Live totals from the current review queue."
                  aside={
                    updatedAt && (
                      <span className="admin-refreshed">
                        Last refreshed {formatDateTime(updatedAt)}
                      </span>
                    )
                  }
                />
                <div className="admin-kpis">
                  <Kpi
                    icon={ClipboardCheck}
                    label="Open claims"
                    value={openClaims.length}
                    hint="Submitted, needs-info, or disputed."
                  />
                  <Kpi
                    icon={Copy}
                    label="Open duplicate flags"
                    value={openDuplicates}
                    hint="Report pairs awaiting a decision."
                  />
                  <Kpi
                    icon={ShieldAlert}
                    label="Open fraud signals"
                    value={openFraud}
                    hint="Signals awaiting human review."
                  />
                  {isAdmin ? (
                    <Kpi
                      icon={Users}
                      label="Active members"
                      value={activeUsers}
                      hint={`${users.length} member accounts in total.`}
                    />
                  ) : (
                    <Kpi
                      icon={ClipboardList}
                      label="Claims in view"
                      value={claims.length}
                      hint="The latest 200 claims across all workspaces."
                    />
                  )}
                </div>
              </section>

              <section
                className="admin-section"
                id="admin-claims"
                aria-labelledby="admin-claims-title"
              >
                <SectionHead
                  id="admin-claims-title"
                  title="Claims"
                  description="Open a claim to review its answers, evidence, and decision history. Email control verification confirms access to an address, not ownership."
                  aside={<Badge tone="neutral">{claims.length} total</Badge>}
                />
                <div className="segmented" role="group" aria-label="Filter claims">
                  {[
                    ['all', 'All'],
                    ['open', 'Open'],
                    ['closed', 'Closed']
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={claimFilter === value ? 'active' : ''}
                      aria-pressed={claimFilter === value}
                      onClick={() => {
                        setClaimFilter(value);
                        setClaimsLimit(8);
                      }}
                    >
                      {label} ({claimLists[value].length})
                    </button>
                  ))}
                </div>
                {filteredClaims.length ? (
                  <>
                    <div className="table-wrap">
                      <table className="admin-table">
                        <caption className="sr-only">
                          Claims submitted for human review
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Claim</th>
                            <th scope="col">Claimant</th>
                            <th scope="col">Email control</th>
                            <th scope="col">Status</th>
                            <th scope="col">Opened</th>
                            <th scope="col">
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleClaims.map((claim) => (
                            <tr key={claim.public_id}>
                              <td data-label="Claim">
                                <Link
                                  className="admin-claim-title"
                                  to={`/claims/${claim.public_id}`}
                                >
                                  {claim.title}
                                </Link>
                                <div className="admin-claim-meta">
                                  <Link
                                    className="id-text"
                                    to={`/items/${claim.report_id}`}
                                  >
                                    {claim.report_id}
                                  </Link>
                                  <span className="id-text">
                                    #{claim.public_id.slice(0, 8)}
                                  </span>
                                </div>
                              </td>
                              <td data-label="Claimant">{claim.claimant}</td>
                              <td data-label="Email control">
                                {claim.otp_email_verified ? (
                                  <Badge tone="green" icon={MailCheck}>
                                    Verified
                                  </Badge>
                                ) : (
                                  <Badge tone="neutral" icon={Mail}>
                                    Not verified
                                  </Badge>
                                )}
                              </td>
                              <td data-label="Status">
                                <StatusBadge status={claim.status} />
                              </td>
                              <td data-label="Opened">
                                <time dateTime={claim.created_at}>
                                  {formatDateTime(claim.created_at)}
                                </time>
                              </td>
                              <td data-label="Review">
                                <div className="table-actions">
                                  <Link
                                    className="btn ghost sm"
                                    to={`/claims/${claim.public_id}`}
                                  >
                                    Review claim
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ShowMore
                      total={filteredClaims.length}
                      limit={claimsLimit}
                      setLimit={setClaimsLimit}
                      step={8}
                    />
                  </>
                ) : (
                  <EmptyState
                    icon={ClipboardCheck}
                    title={
                      claimFilter === 'all'
                        ? 'No claims have been submitted'
                        : `No ${claimFilter} claims`
                    }
                    description={
                      claimFilter === 'all'
                        ? 'New claims will appear here for review.'
                        : 'Try another filter to see the rest of the review queue.'
                    }
                    action={
                      claimFilter !== 'all' ? (
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => setClaimFilter('all')}
                        >
                          Show all claims
                        </button>
                      ) : null
                    }
                  />
                )}
              </section>

              <section
                className="admin-section"
                id="admin-duplicates"
                aria-labelledby="admin-duplicates-title"
              >
                <SectionHead
                  id="admin-duplicates-title"
                  title="Duplicate flags"
                  description="Similarity checks can surface the same item twice. A person must confirm whether a pair is genuinely duplicated."
                  aside={
                    <Badge tone={openDuplicates ? 'amber' : 'neutral'}>
                      {openDuplicates} open
                    </Badge>
                  }
                />
                {flags.duplicates.length ? (
                  <>
                    {visibleDuplicates.map((flag) => (
                      <article className="flag-card" key={flag.id}>
                        <div className="flag-top">
                          <div className="flag-title">
                            <Copy size={15} aria-hidden="true" />
                            <strong>Duplicate report pair #{flag.id}</strong>
                          </div>
                          <StatusBadge status={flag.status} />
                        </div>
                        <div className="flag-meta">
                          <span>{formatScore(flag.score)}</span>
                          <span>
                            Report A:{' '}
                            <Link to={`/items/${flag.report_a}`}>{flag.report_a}</Link>
                          </span>
                          <span>
                            Report B:{' '}
                            <Link to={`/items/${flag.report_b}`}>{flag.report_b}</Link>
                          </span>
                          <span>Flagged {formatDateTime(flag.created_at)}</span>
                        </div>
                        <p>{flag.reason || 'No reason was recorded for this flag.'}</p>
                        <div className="btn-row">
                          {DUPLICATE_STATUSES.map((status) => (
                            <button
                              key={status}
                              type="button"
                              className="btn ghost sm"
                              disabled={busy || flag.status === status}
                              aria-pressed={flag.status === status}
                              aria-label={
                                status === 'confirmed'
                                  ? `Confirm duplicate pair ${flag.id}`
                                  : `${DUPLICATE_ACTIONS[status]} duplicate flag ${flag.id}`
                              }
                              onClick={() => askFlagChange('duplicate', flag, status)}
                            >
                              {DUPLICATE_ACTIONS[status]}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                    <ShowMore
                      total={flags.duplicates.length}
                      limit={duplicatesLimit}
                      setLimit={setDuplicatesLimit}
                      step={5}
                    />
                  </>
                ) : (
                  <EmptyState
                    icon={Copy}
                    title="No duplicate flags"
                    description="Duplicate detection has not flagged any report pairs."
                  />
                )}
              </section>

              <section
                className="admin-section"
                id="admin-fraud"
                aria-labelledby="admin-fraud-title"
              >
                <SectionHead
                  id="admin-fraud-title"
                  title="Fraud signals"
                  description="Signals are indicators for human review, never an automatic penalty. Review the evidence before clearing or escalating anything."
                  aside={
                    <Badge tone={openFraud ? 'amber' : 'neutral'}>{openFraud} open</Badge>
                  }
                />
                {flags.fraud.length ? (
                  <>
                    {visibleFraud.map((flag) => (
                      <article className="flag-card" key={flag.id}>
                        <div className="flag-top">
                          <div className="flag-title">
                            <ShieldAlert size={15} aria-hidden="true" />
                            <strong>{humanize(flag.flag_type) || 'Safety signal'}</strong>
                          </div>
                          <StatusBadge status={flag.status} />
                        </div>
                        <div className="flag-meta">
                          <Badge
                            tone={
                              flag.severity === 'high'
                                ? 'red'
                                : flag.severity === 'medium'
                                  ? 'amber'
                                  : 'neutral'
                            }
                          >
                            {humanize(flag.severity)} severity
                          </Badge>
                          <span>{flag.email || 'No linked account'}</span>
                          <span>Signal #{flag.id}</span>
                          <span>Raised {formatDateTime(flag.created_at)}</span>
                        </div>
                        <p>{flag.details || 'No details were recorded for this signal.'}</p>
                        <div className="btn-row">
                          {FRAUD_STATUSES.map((status) => (
                            <button
                              key={status}
                              type="button"
                              className="btn ghost sm"
                              disabled={busy || flag.status === status}
                              aria-pressed={flag.status === status}
                              aria-label={`${FRAUD_ACTIONS[status]} fraud signal ${flag.id}`}
                              onClick={() => askFlagChange('fraud', flag, status)}
                            >
                              {FRAUD_ACTIONS[status]}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                    <ShowMore
                      total={flags.fraud.length}
                      limit={fraudLimit}
                      setLimit={setFraudLimit}
                      step={5}
                    />
                  </>
                ) : (
                  <EmptyState
                    icon={ShieldCheck}
                    title="No fraud signals"
                    description="Automated checks have not raised any signals for human review."
                  />
                )}
              </section>

              <section
                className="admin-section"
                id="admin-status"
                aria-labelledby="admin-status-title"
              >
                <SectionHead
                  id="admin-status-title"
                  title="Report status override"
                  description="Use this only to correct a stuck or incorrect recovery workflow. The change bypasses the normal transition guard and is recorded in the audit log."
                />
                <form className="form-grid" onSubmit={submitStatus} noValidate>
                  <Field
                    label="Report ID"
                    htmlFor="admin-status-report"
                    hint="Copy the full ID, for example TFL-20261023-A1B2C3."
                    error={statusErrors.reportId}
                  >
                    <input
                      id="admin-status-report"
                      value={statusForm.reportId}
                      onChange={(event) => updateStatusField('reportId', event.target.value)}
                      placeholder="TFL-20261023-A1B2C3"
                      autoComplete="off"
                      spellCheck="false"
                      aria-invalid={Boolean(statusErrors.reportId)}
                      aria-describedby={
                        statusErrors.reportId
                          ? 'admin-status-report-error'
                          : 'admin-status-report-hint'
                      }
                    />
                  </Field>
                  <Field
                    label="New status"
                    htmlFor="admin-status-value"
                    error={statusErrors.status}
                  >
                    <select
                      id="admin-status-value"
                      value={statusForm.status}
                      onChange={(event) => updateStatusField('status', event.target.value)}
                      aria-invalid={Boolean(statusErrors.status)}
                      aria-describedby={
                        statusErrors.status ? 'admin-status-value-error' : undefined
                      }
                    >
                      <option value="">Choose a status…</option>
                      {REPORT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {humanize(status)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Note (optional)"
                    htmlFor="admin-status-note"
                    hint="Recorded with the status change for future reviewers."
                    className="span-2"
                  >
                    <input
                      id="admin-status-note"
                      value={statusForm.note}
                      onChange={(event) => updateStatusField('note', event.target.value)}
                      placeholder="Reason for the correction"
                      maxLength={300}
                    />
                  </Field>
                  <div className="span-2 form-actions">
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={resetStatusForm}
                      disabled={busy}
                    >
                      Clear form
                    </button>
                    <button className="btn" type="submit" disabled={busy}>
                      Review change
                    </button>
                  </div>
                </form>
              </section>

              {isAdmin && (
                <>
                  <section
                    className="admin-section"
                    id="admin-users"
                    aria-labelledby="admin-users-title"
                  >
                    <SectionHead
                      id="admin-users-title"
                      title="Users"
                      description="Change roles and sign-in access with care. Your own role and account status are locked here to prevent an accidental lockout."
                      aside={<Badge tone="neutral">{users.length} accounts</Badge>}
                    />
                    <div className="toolbar">
                      <div className="toolbar-group">
                        <div className="search-field">
                          <Search size={15} aria-hidden="true" />
                          <label className="sr-only" htmlFor="admin-user-search">
                            Search members by name or email
                          </label>
                          <input
                            id="admin-user-search"
                            type="search"
                            value={userQuery}
                            onChange={(event) => setUserQuery(event.target.value)}
                            placeholder="Search name or email"
                          />
                        </div>
                      </div>
                      <span className="help" role="status">
                        {filteredUsers.length} of {users.length} members
                      </span>
                    </div>
                    {filteredUsers.length ? (
                      <>
                        <div className="table-wrap">
                          <table className="admin-table">
                            <caption className="sr-only">
                              Member accounts and access controls
                            </caption>
                            <thead>
                              <tr>
                                <th scope="col">Member</th>
                                <th scope="col">Role</th>
                                <th scope="col">Status</th>
                                <th scope="col">Email</th>
                                <th scope="col">Joined</th>
                                <th scope="col">
                                  <span className="sr-only">Actions</span>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleUsers.map((row) => {
                                const isSelf = row.public_id === user?.id;
                                return (
                                  <tr key={row.public_id}>
                                    <td data-label="Member">
                                      <div className="user-cell">
                                        <Avatar name={row.full_name} size="sm" />
                                        <div className="user-cell-copy">
                                          <span className="user-name-line">
                                            <strong>{row.full_name}</strong>
                                            {isSelf && <Badge tone="teal">You</Badge>}
                                          </span>
                                          <span className="user-email">{row.email}</span>
                                        </div>
                                      </div>
                                    </td>
                                    <td data-label="Role">
                                      <select
                                        aria-label={`Role for ${row.full_name}`}
                                        value={row.role}
                                        disabled={busy || isSelf}
                                        onChange={(event) =>
                                          askRoleChange(row, event.target.value)
                                        }
                                      >
                                        {roleOptions.map((role) => (
                                          <option key={role} value={role}>
                                            {ROLE_LABELS[role]}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td data-label="Status">
                                      <Badge tone={row.is_active ? 'green' : 'neutral'}>
                                        {row.is_active ? 'Active' : 'Disabled'}
                                      </Badge>
                                    </td>
                                    <td data-label="Email">
                                      {row.email_verified ? (
                                        <Badge tone="green" icon={MailCheck}>
                                          Verified
                                        </Badge>
                                      ) : (
                                        <Badge tone="neutral" icon={Mail}>
                                          Unverified
                                        </Badge>
                                      )}
                                    </td>
                                    <td data-label="Joined">
                                      <time dateTime={row.created_at}>
                                        {formatDate(row.created_at)}
                                      </time>
                                    </td>
                                    <td data-label="Actions">
                                      <div className="table-actions">
                                        <button
                                          type="button"
                                          className="btn ghost sm"
                                          disabled={busy || isSelf}
                                          onClick={() => askActiveChange(row)}
                                        >
                                          {row.is_active ? 'Disable' : 'Enable'}
                                        </button>
                                        {!row.email_verified && (
                                          <button
                                            type="button"
                                            className="btn ghost sm"
                                            disabled={busy || isSelf}
                                            onClick={() => askVerified(row)}
                                          >
                                            Mark verified
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        <ShowMore
                          total={filteredUsers.length}
                          limit={usersLimit}
                          setLimit={setUsersLimit}
                          step={10}
                        />
                      </>
                    ) : (
                      <EmptyState
                        icon={Search}
                        title="No members match that search"
                        description={`Nothing matched “${userQuery.trim()}”. Try a name or email address.`}
                        action={
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setUserQuery('')}
                          >
                            Clear search
                          </button>
                        }
                      />
                    )}
                  </section>

                  <section
                    className="admin-section"
                    id="admin-organizations"
                    aria-labelledby="admin-organizations-title"
                  >
                    <SectionHead
                      id="admin-organizations-title"
                      title="Organizations"
                      description="All workspace records, including inactive ones. Member lists and roles are managed from the organizations page."
                      aside={
                        <Link className="btn ghost sm" to="/organizations">
                          Open organizations
                          <Building2 size={14} aria-hidden="true" />
                        </Link>
                      }
                    />
                    {orgs.length ? (
                      <div className="admin-org-grid">
                        {orgs.map((org) => (
                          <article className="flag-card" key={org.id}>
                            <div className="flag-top">
                              <div className="flag-title">
                                <Building2 size={15} aria-hidden="true" />
                                <strong>{org.name}</strong>
                              </div>
                              <Badge tone={org.is_active ? 'green' : 'neutral'}>
                                {org.is_active ? 'Active' : 'Inactive'}
                              </Badge>
                            </div>
                            <div className="flag-meta">
                              <span>{humanize(org.org_type || org.type || 'organization')}</span>
                              <span>{org.city || 'No city'}</span>
                              {org.created_at && (
                                <span>Created {formatDate(org.created_at)}</span>
                              )}
                            </div>
                            <p className="id-text">/{org.slug}</p>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={Building2}
                        title="No organizations yet"
                        description="Workspaces created by members will appear here."
                      />
                    )}
                  </section>

                  <section
                    className="admin-section"
                    id="admin-audit"
                    aria-labelledby="admin-audit-title"
                  >
                    <SectionHead
                      id="admin-audit-title"
                      title="Audit log"
                      description="Every administrative action is recorded here with its actor and target. Entries are read-only in this interface."
                      aside={<Badge tone="neutral">{logs.length} entries</Badge>}
                    />
                    {logs.length ? (
                      <>
                        <div className="table-wrap">
                          <table className="admin-table">
                            <caption className="sr-only">
                              Recent administrative audit entries
                            </caption>
                            <thead>
                              <tr>
                                <th scope="col">When</th>
                                <th scope="col">Actor</th>
                                <th scope="col">Action</th>
                                <th scope="col">Entity</th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleLogs.map((entry) => (
                                <tr key={entry.id}>
                                  <td data-label="When">
                                    <time dateTime={entry.created_at}>
                                      {formatDateTime(entry.created_at)}
                                    </time>
                                  </td>
                                  <td data-label="Actor">{entry.email || 'System'}</td>
                                  <td data-label="Action">
                                    <span className="audit-label">
                                      {actionLabel(entry.action)}
                                    </span>
                                    <code className="audit-action">{entry.action}</code>
                                  </td>
                                  <td data-label="Entity">
                                    <span className="id-text">
                                      {entry.entity_type} · {entry.entity_id}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <ShowMore
                          total={logs.length}
                          limit={logsLimit}
                          setLimit={setLogsLimit}
                          step={10}
                        />
                      </>
                    ) : (
                      <EmptyState
                        icon={ScrollText}
                        title="No audit entries yet"
                        description="Administrative actions will be listed here as they happen."
                      />
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        tone={confirmAction?.tone || 'danger'}
        busy={busy}
        onConfirm={() =>
          runAction(confirmAction.action, confirmAction.success, {
            after: confirmAction.after
          })
        }
        onCancel={() => {
          if (!busy) setConfirmAction(null);
        }}
      />
    </>
  );
}
