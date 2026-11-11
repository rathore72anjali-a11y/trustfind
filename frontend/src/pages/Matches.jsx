import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Info,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react';
import { api } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  SafeImage,
  Skeleton,
  StatusBadge
} from '../components/ui';
import { useToast } from '../components/Toast';

const SCORE_LABELS = [
  ['image', 'Photo'],
  ['category', 'Category'],
  ['text', 'Text'],
  ['color', 'Color'],
  ['location', 'Location'],
  ['date', 'Date']
];

const FILTERS = [
  ['all', 'All matches'],
  ['suggested', 'Pending'],
  ['accepted', 'Accepted'],
  ['rejected', 'Rejected']
];

function percent(value) {
  return Math.round(Number(value || 0) * 100);
}

function isDemoReport(id) {
  return String(id || '').includes('-DEMO-');
}

function MatchSkeleton() {
  return (
    <div className="match-card" aria-hidden="true">
      <div className="match-top">
        <div style={{ display: 'grid', gap: 10, flex: 1 }}>
          <Skeleton style={{ width: '65%', height: 22 }} />
          <Skeleton style={{ width: '45%', height: 22 }} />
        </div>
        <Skeleton style={{ width: 76, height: 76, borderRadius: '50%' }} />
      </div>
      <Skeleton style={{ width: '100%', height: 54, marginTop: 16, borderRadius: 10 }} />
      <div className="signal-grid">
        {SCORE_LABELS.map(([key]) => (
          <Skeleton key={key} style={{ width: '100%', height: 24 }} />
        ))}
      </div>
    </div>
  );
}

export default function Matches() {
  const [params] = useSearchParams();
  const { push } = useToast();
  const reportFilter = params.get('report') || '';
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshId, setRefreshId] = useState(reportFilter);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [confirm, setConfirm] = useState(null);
  const [deciding, setDeciding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api('/matches');
      setMatches(data.matches || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function refresh(event) {
    event.preventDefault();
    if (!refreshId) return;
    setError('');
    setNotice('');
    setRefreshing(true);
    try {
      const data = await api(`/matches/refresh/${refreshId}`, { method: 'POST', body: {} });
      setNotice(
        `Evaluated ${data.evaluated} candidates: ${data.newMatches} new, ${data.updatedMatches} updated.`
      );
      await load();
      push('Matching refreshed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  async function applyDecision() {
    if (!confirm) return;
    setDeciding(true);
    setError('');
    try {
      await api(`/matches/${confirm.match.id}/decision`, {
        method: 'POST',
        body: { status: confirm.status }
      });
      push(confirm.status === 'accepted' ? 'Match accepted.' : 'Match rejected.');
      setConfirm(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeciding(false);
      setConfirm(null);
    }
  }

  const visible = (reportFilter
    ? matches.filter((m) => m.lostReportId === reportFilter || m.foundReportId === reportFilter)
    : matches
  ).filter((m) => filter === 'all' || m.status === filter);

  const counts = matches.reduce(
    (acc, match) => {
      acc.all += 1;
      if (acc[match.status] !== undefined) acc[match.status] += 1;
      return acc;
    },
    { all: 0, suggested: 0, accepted: 0, rejected: 0 }
  );

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="Matches"
      />
      <PageHeader
        eyebrow="AI-assisted matching"
        title="Possible matches"
        description="Scores measure similarity of photos, category, text, colour, approximate location, and date. Similarity is not proof of ownership: every claim is still reviewed by a moderator."
        actions={
          <Link className="btn ghost" to="/browse">
            Browse all reports
          </Link>
        }
      />

      {error && (
        <div className="banner error mb-16" role="alert">
          <span>{error}</span>
          <button type="button" className="link-btn" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {notice && (
        <p className="banner ok mb-16" role="status">
          {notice}
        </p>
      )}

      <section className="section-panel mb-24" aria-labelledby="refresh-heading">
        <div className="panel-head">
          <h2 id="refresh-heading">Re-run matching</h2>
          <span className="inline-actions">
            <RefreshCw size={14} aria-hidden="true" />
            One report at a time
          </span>
        </div>
        <p className="help mb-16">
          Enter one of your report IDs to compare it against every opposite-type report. Only new
          pairs raise notifications.
        </p>
        <form className="match-refresh-form" onSubmit={refresh}>
          <Field label="Report ID" htmlFor="match-report">
            <input
              id="match-report"
              value={refreshId}
              onChange={(event) => setRefreshId(event.target.value)}
              placeholder="e.g. TFL-20261023-ABC123"
              autoComplete="off"
            />
          </Field>
          <button className="btn secondary" type="submit" disabled={!refreshId || refreshing}>
            <RefreshCw size={15} aria-hidden="true" />
            {refreshing ? 'Checking…' : 'Refresh matches'}
          </button>
        </form>
      </section>

      {reportFilter && (
        <div className="chip-row">
          <span className="chip">
            Filtered to report {reportFilter}
            <Link to="/matches" aria-label="Clear report filter">
              <X size={13} aria-hidden="true" />
            </Link>
          </span>
        </div>
      )}

      {!loading && matches.length > 0 && (
        <div className="result-summary">
          <div className="segmented" role="group" aria-label="Filter matches by status">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? 'active' : ''}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label} ({counts[value]})
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="match-list" aria-label="Loading matches" role="status">
          <MatchSkeleton />
          <MatchSkeleton />
        </div>
      ) : visible.length === 0 && !error ? (
        <EmptyState
          icon={Sparkles}
          title={matches.length ? 'No matches in this filter' : 'No match suggestions yet'}
          description={
            matches.length
              ? 'Try another status, or clear the filter to see every suggestion.'
              : 'Matching compares lost and found reports automatically. Filing a report with a photo, place, and date gives it the best chance.'
          }
          action={
            <div className="btn-row">
              {matches.length ? (
                <button type="button" className="btn ghost" onClick={() => setFilter('all')}>
                  Show all matches
                </button>
              ) : (
                <>
                  <Link className="btn" to="/report/lost">
                    Report a lost item
                  </Link>
                  <Link className="btn secondary" to="/report/found">
                    Report a found item
                  </Link>
                </>
              )}
            </div>
          }
        />
      ) : (
        <>
          {matches.length > 0 && (
            <div className="result-summary">
              <span>
                Showing <strong>{visible.length}</strong> of {matches.length}{' '}
                {matches.length === 1 ? 'suggestion' : 'suggestions'}
              </span>
              <span className="inline-actions result-summary-note">
                <Info size={14} aria-hidden="true" />
                <span>Images and scores are visible only to the two report owners and moderators.</span>
              </span>
            </div>
          )}
          <div className="match-list">
            {visible.map((match) => {
              const combined = percent(match.scores.combined);
              return (
                <article className="match-card" key={match.id}>
                  <div className="match-top">
                    <div className="match-pair">
                      <div className="match-side">
                        <span className="list-thumb">
                          <SafeImage
                            src={match.lostImageUrl}
                            alt={
                              match.lostImageUrl
                                ? `Photo from lost report: ${match.lostTitle}`
                                : `No photo for lost report: ${match.lostTitle}`
                            }
                          />
                        </span>
                        <div>
                          <span className="eyebrow">Lost report</span>
                          <Link to={`/items/${match.lostReportId}`}>{match.lostTitle}</Link>
                          {isDemoReport(match.lostReportId) && <Badge tone="demo">Demo</Badge>}
                        </div>
                      </div>
                      <ArrowLeftRight size={18} className="match-arrow" aria-hidden="true" />
                      <div className="match-side">
                        <span className="list-thumb">
                          <SafeImage
                            src={match.foundImageUrl}
                            alt={
                              match.foundImageUrl
                                ? `Photo from found report: ${match.foundTitle}`
                                : `No photo for found report: ${match.foundTitle}`
                            }
                          />
                        </span>
                        <div>
                          <span className="eyebrow">Found report</span>
                          <Link to={`/items/${match.foundReportId}`}>{match.foundTitle}</Link>
                          {isDemoReport(match.foundReportId) && <Badge tone="demo">Demo</Badge>}
                        </div>
                      </div>
                    </div>
                    <div
                      className="score-ring"
                      style={{ '--score': combined }}
                      aria-label={`Combined similarity ${combined} percent`}
                    >
                      <strong>{combined}%</strong>
                      <span>similar</span>
                    </div>
                  </div>

                  <div className="item-meta mt-16">
                    <StatusBadge status={match.status} />
                    <span aria-hidden="true">·</span>
                    <span>
                      {match.status === 'suggested'
                        ? 'A moderator and both owners can review this pair.'
                        : 'A decision has been recorded for this pair.'}
                    </span>
                  </div>

                  {match.explanation && <p className="match-explanation">{match.explanation}</p>}

                  <div className="signal-grid">
                    {SCORE_LABELS.map(([key, label]) => {
                      const value = percent(match.scores[key]);
                      return (
                        <div className="signal-score" key={key}>
                          <div className="signal-score-row">
                            <span>{label}</span>
                            <strong>{value}%</strong>
                          </div>
                          <div className="progress" aria-hidden="true">
                            <span style={{ width: `${value}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="sr-only">
                    {SCORE_LABELS.map(
                      ([key, label]) =>
                        `${label} ${Number(match.scores[key] || 0).toFixed(2)}`
                    ).join(' · ')}
                  </p>

                  <div className="match-actions">
                    {match.status === 'suggested' ? (
                      <>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setConfirm({ match, status: 'accepted' })}
                        >
                          <Check size={15} aria-hidden="true" />
                          Accept suggestion
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => setConfirm({ match, status: 'rejected' })}
                        >
                          <X size={15} aria-hidden="true" />
                          Reject
                        </button>
                      </>
                    ) : (
                      <span className="inline-actions">
                        <Info size={14} aria-hidden="true" />
                        Decision recorded as {match.status}.
                      </span>
                    )}
                    <Link className="link-btn" to={`/items/${match.foundReportId}`}>
                      Open found report
                      <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="add-note">
            <Info size={15} aria-hidden="true" />
            <span>
              A high score only means two reports look alike. Never arrange a handover from this
              page; submit or review a claim with private distinguishing details instead.
            </span>
          </p>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.status === 'accepted' ? 'Accept this suggestion?' : 'Reject this suggestion?'}
        description={
          confirm?.status === 'accepted'
            ? 'This records that the pair looks plausible. It does not confirm ownership, resolve the report, or start a handover. The claim process still applies.'
            : 'The pair is marked as rejected. Nothing is deleted, and either owner can still file or review a claim separately.'
        }
        confirmLabel={confirm?.status === 'accepted' ? 'Accept match' : 'Reject match'}
        tone={confirm?.status === 'rejected' ? 'danger' : 'default'}
        busy={deciding}
        onConfirm={applyDecision}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
