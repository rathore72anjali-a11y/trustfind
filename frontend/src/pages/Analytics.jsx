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
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileStack,
  Info,
  RefreshCw,
  Sparkles,
  Timer
} from 'lucide-react';
import { api } from '../api';
import { Breadcrumbs, PageHeader, Skeleton } from '../components/ui';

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
  const recoveryRate =
    totals && totals.reports > 0 ? Math.round((totals.recovered / totals.reports) * 100) : null;
  const categoryHeight = Math.max(260, Math.min(420, categories.length * 36));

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
              ? 'No reports filed yet.'
              : `${recoveryRate}% of all reports returned.`,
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
          <button
            className="btn secondary"
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {loading ? 'Refreshing…' : 'Refresh data'}
          </button>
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
