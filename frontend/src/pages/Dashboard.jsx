import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  Handshake,
  Languages,
  MailCheck,
  MessageSquare,
  PackageSearch,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/Toast';
import ItemCard from '../components/ItemCard';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  PageHeader,
  Skeleton,
  StatusBadge
} from '../components/ui';

const CLOSED_STATUSES = new Set(['recovered', 'closed']);
const FINISHED_CLAIM_STATUSES = new Set(['approved', 'rejected', 'withdrawn']);

const QUICK_LINKS = [
  { to: '/matches', label: 'Review matches', icon: Sparkles },
  { to: '/messages', label: 'Private messages', icon: MessageSquare },
  { to: '/qr', label: 'QR registry', icon: QrCode },
  { to: '/assistant', label: 'Bilingual assistant', icon: Languages },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Account settings', icon: Settings }
];

function formatDate(value) {
  return String(value || '').slice(0, 10);
}

function categoryLabel(category) {
  return String(category || '').replaceAll('-', ' ');
}

function ListSkeleton() {
  return (
    <div style={{ display: 'grid', gap: 14 }} aria-hidden="true">
      {[0, 1, 2].map((key) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Skeleton style={{ width: 52, height: 52, borderRadius: 10, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <Skeleton className="text title" />
            <Skeleton className="text" style={{ width: '55%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { user, otpVerifiedRecently } = useAuth();
  const { push } = useToast();
  const [items, setItems] = useState([]);
  const [claims, setClaims] = useState([]);
  const [community, setCommunity] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      api('/reports?mine=1'),
      api('/claims/mine'),
      api('/reports?limit=4&sort=newest').catch(() => ({ items: [] })),
      api('/watchlist').catch(() => ({ items: [] })),
      api('/saved-searches').catch(() => ({ items: [] }))
    ])
      .then(([reportsData, claimsData, communityData, watchData, savedData]) => {
        if (!active) return;
        setItems(reportsData.items || []);
        setClaims(claimsData.claims || []);
        setCommunity(communityData.items || []);
        setWatchlist(watchData.items || []);
        setSavedSearches(savedData.items || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const openReports = items.filter((item) => !CLOSED_STATUSES.has(item.status)).length;
  const recoveredReports = items.filter((item) => item.status === 'recovered').length;
  const activeClaims = claims.filter((claim) => !FINISHED_CLAIM_STATUSES.has(claim.status)).length;
  const firstName = String(user.fullName || 'there').split(/\s+/)[0];

  const stats = [
    {
      label: 'Open reports',
      value: openReports,
      hint: 'Lost or found reports still in progress.',
      icon: PackageSearch,
      tone: ''
    },
    {
      label: 'Recovered items',
      value: recoveredReports,
      hint: 'Your reports marked as recovered.',
      icon: CheckCircle2,
      tone: ''
    },
    {
      label: 'Claims in progress',
      value: activeClaims,
      hint: 'Submitted, under review or waiting for information.',
      icon: Clock,
      tone: 'amber'
    },
    {
      label: 'Claims submitted',
      value: claims.length,
      hint: 'Every claim you have filed on TrustFind.',
      icon: ClipboardList,
      tone: 'navy'
    }
  ];

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }]} current="Dashboard" />
      <PageHeader
        eyebrow="Your workspace"
        title={`Hello, ${firstName}`}
        description="An overview of your reports and claims. Private verification notes and claim evidence stay visible only to you and moderators."
        actions={
          <>
            <Link className="btn" to="/report/lost">
              <FilePlus2 size={16} aria-hidden="true" />
              Report lost item
            </Link>
            <Link className="btn secondary" to="/report/found">
              <Handshake size={16} aria-hidden="true" />
              Report found item
            </Link>
          </>
        }
      />

      {error ? (
        <div className="banner error" role="alert">
          <span>We could not load your dashboard. {error}</span>
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div className="stat-card" key={stat.label}>
                  <div className="stat-card-top">
                    <span className="stat-label">{stat.label}</span>
                    <span className={`icon-tile ${stat.tone}`.trim()} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                  </div>
                  {loading ? (
                    <Skeleton style={{ width: 54, height: 30, borderRadius: 8 }} />
                  ) : (
                    <span className="stat-value">{stat.value}</span>
                  )}
                  <span className="stat-hint">{stat.hint}</span>
                </div>
              );
            })}
          </div>

          <div className="dash-grid">
            <div className="stack">
              <section className="section-panel" aria-labelledby="dash-reports-heading">
              <div className="panel-head">
                <h2 id="dash-reports-heading">Your reports</h2>
                {items.length > 0 && <Badge tone="neutral">{items.length} total</Badge>}
              </div>
              {loading ? (
                <ListSkeleton />
              ) : items.length === 0 ? (
                <EmptyState
                  icon={PackageSearch}
                  title="No reports yet"
                  description="Report a lost item so the community can help, or a found item to reunite it with its owner."
                  action={
                    <div className="btn-row">
                      <Link className="btn" to="/report/lost">
                        Report a lost item
                      </Link>
                      <Link className="btn secondary" to="/report/found">
                        Report a found item
                      </Link>
                    </div>
                  }
                />
              ) : (
                <div>
                  {items.map((item) => (
                    <Link key={item.id} to={`/items/${item.id}`} className="list-row">
                      <span className="list-thumb" aria-hidden="true">
                        {item.images?.[0] ? (
                          <img
                            src={item.images[0].url}
                            alt=""
                            onError={(event) => {
                              event.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <PackageSearch size={19} />
                        )}
                      </span>
                      <span className="list-copy">
                        <strong>{item.title}</strong>
                        <span>
                          {item.type === 'lost' ? 'Lost' : 'Found'} · {categoryLabel(item.category)} ·{' '}
                          {formatDate(item.incidentDate) || 'Date not set'}
                        </span>
                      </span>
                      <StatusBadge status={item.status} />
                    </Link>
                  ))}
                </div>
              )}
              </section>

              <section className="section-panel" aria-labelledby="dash-claims-heading">
                <div className="panel-head">
                  <h2 id="dash-claims-heading">Your claims</h2>
                  {claims.length > 0 && <Badge tone="neutral">{claims.length} total</Badge>}
                </div>
                {loading ? (
                  <ListSkeleton />
                ) : claims.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title="No claims submitted"
                    description="If you recognise a found item as yours, open its report and submit a claim with private details only the owner would know."
                    action={
                      <Link className="btn ghost" to="/browse?type=found">
                        Browse found items
                      </Link>
                    }
                  />
                ) : (
                  <div>
                    {claims.map((claim) => (
                      <Link key={claim.id} className="list-row" to={`/claims/${claim.id}`}>
                        <span className="list-thumb" aria-hidden="true">
                          <ClipboardList size={19} />
                        </span>
                        <span className="list-copy">
                          <strong>{claim.title}</strong>
                          <span>
                            Report {claim.reportId} · Submitted {formatDate(claim.createdAt)}
                            {claim.reviewerNotes ? ' · Reviewer notes available' : ''}
                          </span>
                        </span>
                        <StatusBadge status={claim.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="section-panel" aria-labelledby="dash-community-heading">
                <div className="panel-head">
                  <h2 id="dash-community-heading">Recently reported</h2>
                  <Link className="link-btn" to="/browse">
                    Browse all
                  </Link>
                </div>
                <p className="help mb-16">
                  The newest public reports across the community. Cards marked Demo are seeded
                  catalogue samples, not live user uploads.
                </p>
                {loading ? (
                  <ListSkeleton />
                ) : community.length === 0 ? (
                  <p className="help">No community reports to preview yet.</p>
                ) : (
                  <div className="browse-grid dashboard-community">
                    {community.map((item) => (
                      <ItemCard item={item} key={item.id} />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="stack">
              <section className="section-panel" aria-labelledby="dash-watch-heading">
                <div className="panel-head">
                  <h2 id="dash-watch-heading">Watchlist</h2>
                  {watchlist.length > 0 && <Badge tone="neutral">{watchlist.length} items</Badge>}
                </div>
                <p className="help mb-16">
                  You will be notified when someone files a new report in a category you watch.
                </p>
                {loading ? (
                  <ListSkeleton />
                ) : watchlist.length === 0 ? (
                  <EmptyState
                    icon={Bookmark}
                    title="Nothing watched yet"
                    description="Open any report and choose Watch to follow its category."
                    action={
                      <Link className="btn ghost" to="/browse">
                        Browse reports
                      </Link>
                    }
                  />
                ) : (
                  <div>
                    {watchlist.map((entry) => (
                      <Link key={entry.public_id} to={`/items/${entry.public_id}`} className="list-row">
                        <span className="list-thumb" aria-hidden="true">
                          <BookmarkCheck size={18} />
                        </span>
                        <span className="list-copy">
                          <strong>{entry.title}</strong>
                          <span>
                            {entry.report_type === 'lost' ? 'Lost' : 'Found'} ·{' '}
                            {categoryLabel(entry.category)}
                          </span>
                        </span>
                        <StatusBadge status={entry.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="section-panel" aria-labelledby="dash-saved-heading">
                <div className="panel-head">
                  <h2 id="dash-saved-heading">Saved searches</h2>
                  {savedSearches.length > 0 && <Badge tone="neutral">{savedSearches.length}</Badge>}
                </div>
                {loading ? (
                  <ListSkeleton />
                ) : savedSearches.length === 0 ? (
                  <p className="help">
                    Save a filter combination from Browse to reopen it in one click.
                  </p>
                ) : (
                  <div>
                    {savedSearches.map((entry) => (
                      <div key={entry.id} className="list-row">
                        <span className="list-thumb" aria-hidden="true">
                          <Search size={18} />
                        </span>
                        <Link className="list-copy" to={`/browse${entry.query_string}`}>
                          <strong>{entry.name}</strong>
                          <span>Open saved filter</span>
                        </Link>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Delete saved search ${entry.name}`}
                          onClick={async () => {
                            try {
                              await api(`/saved-searches/${entry.id}`, { method: 'DELETE' });
                              setSavedSearches((current) =>
                                current.filter((item) => item.id !== entry.id)
                              );
                              push('Saved search removed.', 'info');
                            } catch (err) {
                              push(err.message, 'error');
                            }
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="section-panel" aria-labelledby="dash-quick-heading">
                <div className="panel-head">
                  <h2 id="dash-quick-heading">Quick actions</h2>
                </div>
                <div className="quick-grid">
                  {QUICK_LINKS.map((link) => {
                    const Icon = link.icon;
                    return (
                      <Link className="quick-link" key={link.to} to={link.to}>
                        <Icon size={18} aria-hidden="true" />
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              </section>

              <section className="section-panel" aria-labelledby="dash-account-heading">
                <div className="panel-head">
                  <h2 id="dash-account-heading">Account and safety</h2>
                </div>
                <dl className="meta-list">
                  <div className="meta-row">
                    <dt>Role</dt>
                    <dd style={{ textTransform: 'capitalize' }}>{user.role}</dd>
                  </div>
                  <div className="meta-row">
                    <dt>Email</dt>
                    <dd>{user.email}</dd>
                  </div>
                  <div className="meta-row">
                    <dt>Email verified</dt>
                    <dd>
                      {user.emailVerified ? (
                        <Badge tone="green" icon={MailCheck}>
                          Verified
                        </Badge>
                      ) : (
                        <Badge tone="amber">Not verified</Badge>
                      )}
                    </dd>
                  </div>
                  <div className="meta-row">
                    <dt>One-time code</dt>
                    <dd>
                      {otpVerifiedRecently ? (
                        <Badge tone="green" icon={ShieldCheck}>
                          Verified recently
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Not verified recently</Badge>
                      )}
                    </dd>
                  </div>
                </dl>
                <p className="add-note" style={{ marginTop: 14 }}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    Email and one-time code checks confirm control of an inbox or device, not
                    ownership of an item. A moderator reviews private claim answers before any
                    handover.
                  </span>
                </p>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}
