import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Handshake,
  Map,
  MapPin,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useI18n } from '../i18n';
import { useToast } from '../components/Toast';
import ItemCard from '../components/ItemCard';
import {
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  SkeletonGrid
} from '../components/ui';

const PAGE_SIZE = 12;

const SORTS = [
  ['newest', 'Newest reports'],
  ['oldest', 'Oldest reports'],
  ['date', 'Incident date'],
  ['status', 'Status']
];

const STATUSES = [
  ['reported', 'Reported'],
  ['potential_match', 'Potential match'],
  ['claim_submitted', 'Claim submitted'],
  ['under_review', 'Under review'],
  ['return_arranged', 'Return arranged'],
  ['recovered', 'Recovered'],
  ['closed', 'Closed']
];

function categoryLabel(category) {
  return String(category || '').replaceAll('-', ' ');
}

export default function Browse({ fixedType = '' }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [savingSearch, setSavingSearch] = useState(false);
  const paramsKey = params.toString();
  const q = params.get('q') || '';
  const type = fixedType || params.get('type') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const color = params.get('color') || '';
  const location = params.get('location') || '';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const sort = params.get('sort') || 'newest';

  const [draft, setDraft] = useState({
    q,
    category,
    status,
    color,
    location,
    from,
    to,
    sort
  });
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    api('/reports/categories')
      .then((data) => setCategories(data.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setDraft({ q, category, status, color, location, from, to, sort });
  }, [paramsKey, q, category, status, color, location, from, to, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setItems([]);
    setHasMore(false);
    const request = new URLSearchParams(params);
    if (fixedType) request.set('type', fixedType);
    request.set('limit', String(PAGE_SIZE));
    request.set('offset', '0');
    api(`/reports?${request.toString()}`)
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setHasMore(data.items.length === PAGE_SIZE);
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
  }, [paramsKey, reloadKey, fixedType]);

  async function saveSearch(event) {
    event.preventDefault();
    if (!user) {
      push(t('browse.loginToSave'), 'info');
      return;
    }
    const suggested =
      [type, category, q].filter(Boolean).join(' · ') || (fixedType ? `All ${fixedType}` : 'All reports');
    setSavingSearch(true);
    try {
      await api('/saved-searches', {
        method: 'POST',
        body: {
          name: saveName.trim() || suggested,
          queryString: `?${paramsKey}`
        }
      });
      push(t('browse.saved'), 'success');
      setSaveOpen(false);
      setSaveName('');
    } catch (err) {
      push(err.message || t('browse.saveFailed'), 'error');
    } finally {
      setSavingSearch(false);
    }
  }

  const activeFilters = useMemo(() => {
    const entries = [];
    if (q) entries.push({ key: 'q', label: `Search: “${q}”` });
    if (type && !fixedType) {
      entries.push({ key: 'type', label: `${type === 'lost' ? 'Lost' : 'Found'} reports` });
    }
    if (category) entries.push({ key: 'category', label: categoryLabel(category) });
    if (status) entries.push({ key: 'status', label: `Status: ${status.replaceAll('_', ' ')}` });
    if (color) entries.push({ key: 'color', label: `Colour: ${color}` });
    if (location) entries.push({ key: 'location', label: `Location: ${location}` });
    if (from) entries.push({ key: 'from', label: `From ${from}` });
    if (to) entries.push({ key: 'to', label: `To ${to}` });
    if (sort !== 'newest') entries.push({ key: 'sort', label: `Sorted by ${sort}` });
    return entries;
  }, [q, type, fixedType, category, status, color, location, from, to, sort]);

  function apply(next) {
    const updated = new URLSearchParams(params);
    Object.entries(next).forEach(([key, value]) => {
      if (value) updated.set(key, value);
      else updated.delete(key);
    });
    setParams(updated);
  }

  function applyFilters(event) {
    event.preventDefault();
    apply(draft);
  }

  function setType(nextType) {
    apply({ type: nextType });
  }

  function removeFilter(key) {
    apply({ [key]: '' });
  }

  function clearFilters() {
    setParams(new URLSearchParams());
  }

  async function loadMore() {
    setLoadingMore(true);
    setError('');
    const request = new URLSearchParams(params);
    if (fixedType) request.set('type', fixedType);
    request.set('limit', String(PAGE_SIZE));
    request.set('offset', String(items.length));
    try {
      const data = await api(`/reports?${request.toString()}`);
      setItems((current) => {
        const known = new Set(current.map((item) => item.id));
        return [...current, ...data.items.filter((item) => !known.has(item.id))];
      });
      setHasMore(data.items.length === PAGE_SIZE);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }]} current={fixedType ? (fixedType === 'lost' ? 'Lost items' : 'Found items') : 'Browse'} />
      <PageHeader
        eyebrow={fixedType ? 'Browse by report type' : 'Community reports'}
        title={
          fixedType === 'lost'
            ? t('browse.lostTitle')
            : fixedType === 'found'
              ? t('browse.foundTitle')
              : t('browse.title')
        }
        description={
          fixedType
            ? `Every public ${fixedType} report, newest first. Use the filters to narrow by category, colour, place or date. Private notes and claim evidence are never shown here.`
            : t('browse.subtitle')
        }
        actions={
          <>
            <button type="button" className="btn ghost" onClick={() => setSaveOpen((open) => !open)}>
              <Bookmark size={16} aria-hidden="true" />
              {t('browse.saveSearch')}
            </button>
            <Link className="btn ghost" to="/map">
              <Map size={16} aria-hidden="true" />
              {t('browse.mapView')}
            </Link>
            <Link className="btn secondary" to={fixedType === 'lost' ? '/report/lost' : '/report/found'}>
              <Handshake size={16} aria-hidden="true" />
              {fixedType === 'lost' ? t('browse.reportLost') : t('browse.reportFound')}
            </Link>
          </>
        }
      />

      {saveOpen && (
        <form className="save-search-bar" onSubmit={saveSearch}>
          <label htmlFor="save-search-name" className="sr-only">
            {t('browse.saveSearchName')}
          </label>
          <input
            id="save-search-name"
            value={saveName}
            onChange={(event) => setSaveName(event.target.value)}
            placeholder={t('browse.saveSearchName')}
            maxLength={120}
          />
          <button className="btn sm" type="submit" disabled={savingSearch}>
            {savingSearch ? 'Saving…' : t('common.save')}
          </button>
          <button type="button" className="btn ghost sm" onClick={() => setSaveOpen(false)}>
            {t('common.cancel')}
          </button>
        </form>
      )}

      {!fixedType && (
        <div className="btn-row mt-0 mb-16">
          <div className="segmented" role="group" aria-label="Filter by report type">
            {[
              ['', 'All reports'],
              ['lost', 'Lost'],
              ['found', 'Found']
            ].map(([value, label]) => (
              <button
                key={label}
                type="button"
                className={type === value ? 'active' : ''}
                aria-pressed={type === value}
                onClick={() => setType(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <form className="filter-bar browse-filters" onSubmit={applyFilters}>
        <Field label="Search" htmlFor="browse-q" className="filter-search">
          <div className="search-field">
            <Search size={16} aria-hidden="true" />
            <input
              id="browse-q"
              type="search"
              placeholder="Title, description, place, or report ID"
              value={draft.q}
              onChange={(event) => setDraft({ ...draft, q: event.target.value })}
            />
          </div>
        </Field>
        <Field label="Category" htmlFor="browse-category">
          <select
            id="browse-category"
            value={draft.category}
            onChange={(event) => setDraft({ ...draft, category: event.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((value) => (
              <option key={value} value={value}>
                {categoryLabel(value)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" htmlFor="browse-status">
          <select
            id="browse-status"
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value })}
          >
            <option value="">Any status</option>
            {STATUSES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Colour" htmlFor="browse-color">
          <input
            id="browse-color"
            type="search"
            placeholder="e.g. black, teal"
            value={draft.color}
            onChange={(event) => setDraft({ ...draft, color: event.target.value })}
          />
        </Field>
        <Field label="Sort by" htmlFor="browse-sort">
          <select
            id="browse-sort"
            value={draft.sort}
            onChange={(event) => setDraft({ ...draft, sort: event.target.value })}
          >
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Approximate location" htmlFor="browse-location">
          <div className="search-field">
            <MapPin size={16} aria-hidden="true" />
            <input
              id="browse-location"
              type="search"
              placeholder="e.g. Central Library"
              value={draft.location}
              onChange={(event) => setDraft({ ...draft, location: event.target.value })}
            />
          </div>
        </Field>
        <Field label="Incident date from" htmlFor="browse-from">
          <input
            id="browse-from"
            type="date"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          />
        </Field>
        <Field label="Incident date to" htmlFor="browse-to">
          <input
            id="browse-to"
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          />
        </Field>
        <div className="filter-actions">
          <button type="button" className="btn subtle" onClick={clearFilters}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset
          </button>
          <button type="submit" className="btn">
            <SlidersHorizontal size={15} aria-hidden="true" />
            Apply filters
          </button>
        </div>
      </form>

      {activeFilters.length > 0 && (
        <div className="chip-row" aria-label="Active filters">
          {activeFilters.map((filter) => (
            <span className="chip" key={filter.key}>
              {filter.label}
              <button
                type="button"
                aria-label={`Remove filter ${filter.label}`}
                onClick={() => removeFilter(filter.key)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}
          <button type="button" className="link-btn" onClick={clearFilters}>
            Clear all
          </button>
        </div>
      )}

      {error && (
        <div className="banner error mb-16" role="alert">
          <span>{error}</span>
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonGrid count={6} />
      ) : items.length === 0 && !error ? (
        <EmptyState
          icon={SearchX}
          title="No reports match these filters"
          description="Try a broader search, remove a filter, or be the first to report this item."
          action={
            <div className="btn-row">
              {activeFilters.length > 0 ? (
                <button type="button" className="btn ghost" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : null}
              <Link className="btn" to="/report/lost">
                Report a lost item
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <h2 className="sr-only">Search results</h2>
          <div className="result-summary">
            <span>
              Showing <strong>{items.length}</strong> {items.length === 1 ? 'report' : 'reports'}
              {hasMore ? ' with more available' : ''}
            </span>
            <Link to="/map" className="inline-actions">
              <MapPin size={14} aria-hidden="true" />
              See approximate locations on the map
            </Link>
          </div>
          <div className="browse-grid">
            {items.map((item) => (
              <ItemCard item={item} key={item.id} />
            ))}
          </div>
          {hasMore && (
            <div className="load-more">
              <button type="button" className="btn ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Loading more…
                  </>
                ) : (
                  <>
                    Load more reports
                    <ChevronRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          )}
          {!hasMore && items.length > PAGE_SIZE && (
            <p className="help text-center mt-24">
              <ChevronLeft size={13} aria-hidden="true" /> You have reached the end of this list.
            </p>
          )}
        </>
      )}
    </>
  );
}
