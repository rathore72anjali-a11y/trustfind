import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  Activity,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Download,
  FileStack,
  Info,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Timer
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Breadcrumbs, PageHeader, Skeleton, StatusBadge } from '../components/ui';
const CHART_COLOR = '#149e9b';

const TOOLTIP_STYLE = {
  background: 'var(--card)',
  border: '1px solid var(--line)',
  borderRadius: 10,
  boxShadow: 'var(--shadow-sm)',
  color: 'var(--ink)',
  fontSize: '0.8rem',
  padding: '8px 10px'
};

function categoryLabel(value) {
  const label = String(value || 'uncategorised').replaceAll('-', ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function dayLabel(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatHours(value) {
  if (value === null || value === undefined) return 'n/a';
  const hours = Number(value);
  if (hours >= 0 && hours < 1) return '<1h';
  return `${Math.round(hours * 10) / 10}h`;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusLabel(value) {
  return categoryLabel(String(value || 'unknown').replaceAll('_', ' '));
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function AnalyticsSkeleton() {
  return (
    <>
      <div className="stats-grid analytics-kpis" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((key) => (
          <div className="stat-card" key={key}>
            <div className="stat-card-top">
              <Skeleton className="text" style={{ width: 90 }} />
              <Skeleton style={{ width: 40, height: 40, borderRadius: 10 }} />
            </div>
            <Skeleton style={{ width: 62, height: 30, borderRadius: 8 }} />
            <Skeleton className="text" style={{ width: '65%' }} />
          </div>
        ))}
      </div>
      <div className="analytics-charts" aria-hidden="true">
        {[0, 1].map((key) => (
          <div className="chart-card" key={key}>
            <Skeleton className="text title" style={{ width: '40%' }} />
            <Skeleton className="text" style={{ width: '65%' }} />
            <Skeleton style={{ width: '100%', height: 260, borderRadius: 12, marginTop: 18 }} />
          </div>
        ))}
      </div>
    </>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api('/analytics')
      .then((result) => {
        if (!active) return;
        setData(result);
        setUpdatedAt(new Date());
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

  const totals = data?.totals;
  const categories = data?.categories || [];
  const trends = data?.trends || [];
  const claimsByStatus = data?.claimsByStatus || [];
  const topLocations = data?.topLocations || [];
  const personal = data?.personal;
  const recoveryRate =
    totals && totals.recoveryRate !== undefined && totals.recoveryRate !== null
      ? totals.recoveryRate
      : totals && totals.lost > 0
        ? Math.round((totals.recovered / totals.lost) * 1000) / 10
        : null;
  const categoryHeight = Math.max(260, Math.min(420, categories.length * 36));
  const claimTotal = claimsByStatus.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const maxLocation = topLocations.reduce((max, row) => Math.max(max, Number(row.count) || 0), 0);

  function exportCsv() {
    if (!data) return;
    const lines = [];
    const add = (...cells) => lines.push(cells.map(csvCell).join(','));
    add('Section', 'Label', 'Value');
    add('Totals', 'Reports filed', totals.reports);
    add('Totals', 'Lost', totals.lost);
    add('Totals', 'Found', totals.found);
    add('Totals', 'Pending', totals.pending);
    add('Totals', 'Recovered', totals.recovered);
    add('Totals', 'Recovery rate (%)', recoveryRate ?? '');
    add('Totals', 'Claims filed', totals.claims);
    add('Totals', 'Avg recovery hours', totals.avgRecoveryHours ?? '');
    add('Totals', 'Avg claim decision hours', totals.avgClaimDecisionHours ?? '');
    lines.push('');
    add('Category', 'Reports');
    categories.forEach((row) => add(categoryLabel(row.category), row.count));
    lines.push('');
    add('Day', 'Reports');
    trends.forEach((row) => add(row.day, row.count));
    lines.push('');
    add('Claim status', 'Count');
    claimsByStatus.forEach((row) => add(statusLabel(row.status), row.count));
    lines.push('');
    add('Location', 'Reports');
    topLocations.forEach((row) => add(row.location_name, row.count));
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trustfind-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const cards = totals
    ? [
        {
          label: 'Reports filed',
          value: totals.reports,
          hint: `${totals.lost} lost · ${totals.found} found`,
          icon: FileStack,
          tone: 'navy'
        },
        {
          label: 'Pending reports',
          value: totals.pending,
          hint: 'Not yet recovered or closed.',
          icon: Clock3,
          tone: 'amber'
        },
        {
          label: 'Recovered',
          value: totals.recovered,
          hint:
            recoveryRate === null
              ? 'No lost reports filed yet.'
              : `${recoveryRate}% of lost reports recovered.`,
          icon: CheckCircle2,
          tone: 'green'
        },
        {
          label: 'Claims filed',
          value: totals.claims,
          hint: 'Private claims submitted by members.',
          icon: ClipboardCheck,
          tone: 'blue'
        },
        {
          label: 'Match suggestions',
          value: totals.matches,
          hint: 'Possible matches surfaced for review.',
          icon: Sparkles,
          tone: ''
        },
        {
          label: 'Avg. recovery time',
          value: formatHours(totals.avgRecoveryHours),
          hint: 'From filing to confirmed handover.',
          icon: Timer,
          tone: 'navy'
        }
      ]
    : [];

  return (
    <>
      <Breadcrumbs
        items={[{ label: 'Home', to: '/' }, { label: 'Dashboard', to: '/dashboard' }]}
        current="Analytics"
      />
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        description="Live figures from the TrustFind database, not sample placeholders. Use them to understand report volume, outcomes, and recovery time."
        actions={
          <>
            <button className="btn ghost" type="button" onClick={exportCsv} disabled={!data || loading}>
              <Download size={15} aria-hidden="true" />
              Export CSV
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {loading ? 'Refreshing…' : 'Refresh data'}
            </button>
          </>
        }
      />

      {error && (
        <div className="banner error" role="alert">
          <span>We could not load analytics. {error}</span>
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}

      {!data && loading && !error ? (
        <AnalyticsSkeleton />
      ) : data ? (
        <div className="analytics-layout">
          <div className="stats-grid analytics-kpis">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <div className="stat-card" key={card.label}>
                  <div className="stat-card-top">
                    <span className="stat-label">{card.label}</span>
                    <span className={`icon-tile ${card.tone}`.trim()} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                  </div>
                  <span className="stat-value">{card.value}</span>
                  <span className="stat-hint">{card.hint}</span>
                </div>
              );
            })}
          </div>

          {updatedAt && (
            <p className="analytics-updated">
              Last refreshed at {updatedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}.
            </p>
          )}

          <div className="analytics-charts">
            <section className="chart-card" aria-labelledby="category-chart-heading">
              <h2 id="category-chart-heading">Reports by category</h2>
              <p className="help">Every lost and found report currently stored, grouped by category.</p>
              {categories.length === 0 ? (
                <div className="chart-empty">No reports yet, so there is nothing to chart.</div>
              ) : (
                <>
                  <div className="chart-box" style={{ height: categoryHeight }} aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categories}
                        layout="vertical"
                        margin={{ top: 4, right: 18, bottom: 4, left: 4 }}
                        accessibilityLayer
                      >
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fill: 'var(--muted)', fontSize: 12 }}
                          tickLine={false}
                          axisLine={{ stroke: 'var(--line)' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={118}
                          tickFormatter={categoryLabel}
                          tick={{ fill: 'var(--muted)', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          itemStyle={{ color: 'var(--ink-2)' }}
                          labelStyle={{ color: 'var(--ink)', fontWeight: 600 }}
                          formatter={(value) => [value, 'Reports']}
                          labelFormatter={categoryLabel}
                          cursor={{ fill: 'var(--paper-2)' }}
                        />
                        <Bar dataKey="count" fill={CHART_COLOR} radius={[0, 6, 6, 0]} maxBarSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="sr-only">
                    <caption>Reports by category</caption>
                    <thead>
                      <tr>
                        <th scope="col">Category</th>
                        <th scope="col">Reports</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((row) => (
                        <tr key={row.category}>
                          <th scope="row">{categoryLabel(row.category)}</th>
                          <td>{row.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>

            <section className="chart-card" aria-labelledby="trend-chart-heading">
              <h2 id="trend-chart-heading">30-day report trend</h2>
              <p className="help">Reports filed per day over the last 30 days. Days with no reports are omitted.</p>
              {trends.length === 0 ? (
                <div className="chart-empty">No reports were filed in the last 30 days.</div>
              ) : (
                <>
                  <div className="chart-box" style={{ height: 300 }} aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={trends}
                        margin={{ top: 8, right: 14, bottom: 0, left: 0 }}
                        accessibilityLayer
                      >
                        <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tickFormatter={dayLabel}
                          minTickGap={28}
                          tick={{ fill: 'var(--muted)', fontSize: 12 }}
                          tickLine={false}
                          axisLine={{ stroke: 'var(--line)' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          width={30}
                          tick={{ fill: 'var(--muted)', fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          itemStyle={{ color: 'var(--ink-2)' }}
                          labelStyle={{ color: 'var(--ink)', fontWeight: 600 }}
                          formatter={(value) => [value, 'Reports']}
                          labelFormatter={dayLabel}
                          cursor={{ stroke: 'var(--line-strong)' }}
                        />
                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke={CHART_COLOR}
                          strokeWidth={2.4}
                          dot={trends.length < 12 ? { r: 3, fill: CHART_COLOR, strokeWidth: 0 } : false}
                          activeDot={{ r: 4, strokeWidth: 0 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="sr-only">
                    <caption>Reports filed per day over the last 30 days</caption>
                    <thead>
                      <tr>
                        <th scope="col">Day</th>
                        <th scope="col">Reports</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trends.map((row) => (
                        <tr key={row.day}>
                          <th scope="row">{dayLabel(row.day)}</th>
                          <td>{row.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>
          </div>

          <section className="chart-card recovery-insights" aria-labelledby="recovery-insights-heading">
            <h2 id="recovery-insights-heading">Recovery insights</h2>
            <p className="help">
              How often lost reports come home, how quickly claims get a decision, and the places
              where reports cluster.
            </p>
            <div className="insights-grid">
              <div className="insight-block">
                <div className="insight-stats">
                  <div className="insight-stat">
                    <span className="stat-label">Recovery rate</span>
                    <span className="insight-value">{recoveryRate === null ? '–' : `${recoveryRate}%`}</span>
                    <span className="stat-hint">Share of lost reports marked recovered.</span>
                  </div>
                  <div className="insight-stat">
                    <span className="stat-label">Avg. claim decision</span>
                    <span className="insight-value">{formatHours(totals?.avgClaimDecisionHours)}</span>
                    <span className="stat-hint">From claim filed to a recorded decision.</span>
                  </div>
                </div>

                <h3 className="insight-subhead">Claims by status</h3>
                {claimsByStatus.length === 0 ? (
                  <div className="chart-empty">No claims have been filed yet.</div>
                ) : (
                  <div className="insight-list">
                    {claimsByStatus.map((row) => {
                      const count = Number(row.count) || 0;
                      const share = claimTotal > 0 ? Math.round((count / claimTotal) * 100) : 0;
                      return (
                        <div className="insight-row" key={row.status}>
                          <div className="insight-row-head">
                            <span>{statusLabel(row.status)}</span>
                            <span className="insight-row-value">
                              {count} · {share}%
                            </span>
                          </div>
                          <div className="insight-meter" aria-hidden="true">
                            <span style={{ width: `${share}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="insight-block">
                <h3 className="insight-subhead">
                  <MapPin size={15} aria-hidden="true" />
                  Top locations
                </h3>
                {topLocations.length === 0 ? (
                  <div className="chart-empty">No location data has been recorded yet.</div>
                ) : (
                  <ol className="location-list">
                    {topLocations.map((row) => {
                      const count = Number(row.count) || 0;
                      const share = maxLocation > 0 ? Math.round((count / maxLocation) * 100) : 0;
                      return (
                        <li className="location-row" key={row.location_name}>
                          <span className="location-name">{row.location_name}</span>
                          <span className="location-meter" aria-hidden="true">
                            <span style={{ width: `${share}%` }} />
                          </span>
                          <span className="location-count">{count}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          </section>

          {personal && (
            <section className="chart-card personal-impact" aria-labelledby="personal-impact-heading">
              <h2 id="personal-impact-heading">Your impact</h2>
              <p className="help">Your own reports, claims and saved items — separate from community totals.</p>
              <div className="impact-stats">
                {[
                  { label: 'Your reports', value: personal.reports, icon: FileStack },
                  { label: 'Recovered', value: personal.recovered, icon: CheckCircle2 },
                  { label: 'Still open', value: personal.open, icon: Clock3 },
                  { label: 'Claims filed', value: personal.claims, icon: ClipboardList },
                  { label: 'Watching', value: personal.watchlist, icon: Bookmark },
                  { label: 'Saved searches', value: personal.savedSearches, icon: Search }
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div className="impact-stat" key={stat.label}>
                      <span className="icon-tile small" aria-hidden="true">
                        <Icon size={15} />
                      </span>
                      <span className="impact-value">{stat.value}</span>
                      <span className="stat-label">{stat.label}</span>
                    </div>
                  );
                })}
              </div>

              <h3 className="insight-subhead">Your latest reports</h3>
              {personal.recent?.length ? (
                <div className="personal-recent">
                  {personal.recent.map((row) => (
                    <Link className="list-row" key={row.public_id} to={`/items/${row.public_id}`}>
                      <span className="list-thumb" aria-hidden="true">
                        <Activity size={17} />
                      </span>
                      <span className="list-copy">
                        <strong>{row.title}</strong>
                        <span>
                          {categoryLabel(row.report_type)} · Filed {formatDate(row.created_at) || 'recently'}
                        </span>
                      </span>
                      <StatusBadge status={row.status} />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="chart-empty">
                  You have not filed a report yet.{' '}
                  <Link className="link-btn" to="/report/lost">
                    Report a lost item
                  </Link>
                </div>
              )}
            </section>
          )}

          <p className="form-note">
            <Info size={15} aria-hidden="true" />
            <span>
              Counts include reports from every member and workspace. A match suggestion is a signal
              for human review, not proof of ownership, and recovery time only counts handovers with a
              recorded confirmation.
            </span>
          </p>
        </div>
      ) : null}
    </>
  );
}
