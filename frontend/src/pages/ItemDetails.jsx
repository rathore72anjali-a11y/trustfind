import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  EyeOff,
  FileQuestion,
  Handshake,
  LockKeyhole,
  MapPin,
  MessageSquareText,
  Pencil,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  SafeImage,
  Spinner,
  StatusBadge
} from '../components/ui';

function formatDate(value) {
  return String(value || '').slice(0, 10);
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function pretty(value) {
  return String(value || '').replaceAll('_', ' ');
}

export default function ItemDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [recovery, setRecovery] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [handoverNotes, setHandoverNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const detail = await api(`/reports/${id}`);
      setData(detail);
      if (detail.item?.hasRecovery) {
        try {
          const record = await api(`/recovery/${id}`);
          setRecovery(record.recovery);
        } catch {
          setRecovery(null);
        }
      } else {
        setRecovery(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setData(null);
    setRecovery(null);
    setSelectedImage(0);
    setEditing(false);
    setContactOpen(false);
  }, [id]);

  useEffect(() => {
    api('/reports/categories')
      .then((d) => setCategories(d.categories))
      .catch(() => {});
  }, []);

  async function run(action, message) {
    setError('');
    setBusy(true);
    try {
      await action();
      push(message, 'success');
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      push(err.message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function confirmAction() {
    if (!confirm) return;
    const done = await run(confirm.action, confirm.success);
    if (done) setConfirm(null);
  }

  if (error && !data) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="This report is not available"
        description={error}
        action={
          <Link className="btn" to="/browse">
            Back to browse
          </Link>
        }
      />
    );
  }

  if (!data) return <Spinner label="Loading report" large />;

  const item = data.item;
  const images = item.images || [];
  const canManage = Boolean(
    user && (item.reporterId !== undefined || user.role === 'admin' || user.role === 'moderator')
  );
  const isParty = Boolean(user && item.reporterId === user.numericId);
  const resolved = item.status === 'recovered' || item.status === 'closed';
  const visibleImage = images[selectedImage] || images[0];
  const reporter = item.reporterNameFull || item.reporterName || 'Community member';
  const canClaim = user && !isParty && !resolved;

  async function toggleWatch() {
    const next = !item.isWatched;
    await run(
      () =>
        api(`/watchlist/${item.id}`, {
          method: next ? 'POST' : 'DELETE',
          body: next ? {} : undefined
        }),
      next
        ? 'Added to your watchlist. New same-category reports will notify you.'
        : 'Removed from your watchlist.'
    );
  }

  async function submitContact(event) {
    event.preventDefault();
    const body = new FormData(event.target).get('body');
    await run(
      () => api('/messages/threads', { method: 'POST', body: { reportId: item.id, body } }),
      'Message sent privately. Contact details stay hidden.'
    );
    setContactOpen(false);
  }

  async function submitEdit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    await run(
      () =>
        api(`/reports/${item.id}`, {
          method: 'PATCH',
          body: {
            title: form.get('title'),
            category: form.get('category'),
            description: form.get('description'),
            color: form.get('color'),
            distinguishingFeatures: form.get('distinguishingFeatures'),
            privateVerificationNotes: form.get('privateVerificationNotes'),
            incidentDate: form.get('incidentDate'),
            locationName: form.get('locationName'),
            latitude: form.get('latitude'),
            longitude: form.get('longitude')
          }
        }),
      'Report updated. Match suggestions will refresh in the background.'
    );
    setEditing(false);
  }

  async function confirmHandover(event) {
    event.preventDefault();
    await run(
      () =>
        api(`/recovery/${item.id}/confirm`, {
          method: 'POST',
          body: { notes: handoverNotes }
        }),
      'Handover confirmation recorded.'
    );
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Browse', to: '/browse' }
        ]}
        current={item.title}
      />

      <header className="item-header">
        <div>
          <div className="status-line">
            <Badge tone={item.type}>{item.type}</Badge>
            <StatusBadge status={item.status} />
            {item.isDemo && <Badge tone="demo">Demo catalogue</Badge>}
            {isParty && <Badge tone="teal">Your report</Badge>}
          </div>
          <h1>{item.title}</h1>
          <div className="item-meta">
            <span className="inline-actions">
              <MapPin size={14} aria-hidden="true" />
              {item.locationName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-actions">
              <CalendarDays size={14} aria-hidden="true" />
              {formatDate(item.incidentDate) || 'Date not set'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="id-text">{item.id}</span>
          </div>
        </div>
        <div className="page-header-actions">
          {user && !isParty && (
            <button
              type="button"
              className={item.isWatched ? 'btn' : 'btn ghost'}
              onClick={toggleWatch}
              disabled={busy}
              aria-pressed={Boolean(item.isWatched)}
            >
              {item.isWatched ? (
                <BookmarkCheck size={16} aria-hidden="true" />
              ) : (
                <Bookmark size={16} aria-hidden="true" />
              )}
              {item.isWatched ? 'Watching' : 'Watch'}
            </button>
          )}
          {canClaim && (
            <>
              <Link className="btn" to={`/claim/${item.id}`}>
                <LockKeyhole size={16} aria-hidden="true" />
                Submit a claim
              </Link>
              <button
                type="button"
                className="btn ghost"
                onClick={() => setContactOpen((open) => !open)}
                aria-expanded={contactOpen}
              >
                <MessageSquareText size={16} aria-hidden="true" />
                Contact reporter
              </button>
            </>
          )}
          {!user && !resolved && (
            <Link className="btn" to="/login" state={{ from: location.pathname }}>
              Sign in to claim
            </Link>
          )}
          {resolved && <Badge tone="green">This item is resolved</Badge>}
        </div>
      </header>

      {error && (
        <div className="banner error mb-16" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          {error}
        </div>
      )}

      <div className="item-layout">
        <div className="stack">
          <div className="gallery">
            <div className="main-photo">
              {visibleImage ? (
                <SafeImage
                  src={visibleImage.url}
                  alt={`Reported photo ${selectedImage + 1} of ${images.length} for ${item.title}`}
                />
              ) : (
                <div className="image-placeholder" role="img" aria-label="No photos were attached to this report">
                  <EyeOff size={26} aria-hidden="true" />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="gallery-thumbs" aria-label="Report photos">
                {images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    className={selectedImage === index ? 'active' : ''}
                    onClick={() => setSelectedImage(index)}
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={selectedImage === index}
                  >
                    <SafeImage src={image.url} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="help">
            Only photographs attached to this report are shown. Private claim evidence and
            verification answers never appear on this page.
          </p>
        </div>

        <div className="detail-panel">
          {item.isDemo && (
            <p className="banner ok mb-16" role="note">
              Demo catalogue item: this report and its locally stored photo are seeded sample data,
              not a live user submission.
            </p>
          )}
          <section className="section-panel" aria-labelledby="item-about">
            <h2 id="item-about">About this item</h2>
            <p style={{ color: 'var(--ink-2)', whiteSpace: 'pre-wrap' }}>{item.description}</p>
            <dl className="meta-list">
              <div className="meta-row">
                <dt>Category</dt>
                <dd style={{ textTransform: 'capitalize' }}>{String(item.category).replaceAll('-', ' ')}</dd>
              </div>
              {item.color && (
                <div className="meta-row">
                  <dt>Colour</dt>
                  <dd>{item.color}</dd>
                </div>
              )}
              {item.distinguishingFeatures && (
                <div className="meta-row">
                  <dt>Visible features</dt>
                  <dd>{item.distinguishingFeatures}</dd>
                </div>
              )}
              <div className="meta-row">
                <dt>Incident date</dt>
                <dd>{formatDate(item.incidentDate) || 'Not provided'}</dd>
              </div>
              <div className="meta-row">
                <dt>Approximate place</dt>
                <dd>
                  {item.locationName}
                  {item.locationIsApproximate && (
                    <span className="help" style={{ display: 'block' }}>
                      Public map coordinates are rounded to protect privacy.
                    </span>
                  )}
                </dd>
              </div>
              <div className="meta-row">
                <dt>Reported by</dt>
                <dd>{reporter}</dd>
              </div>
              <div className="meta-row">
                <dt>Current status</dt>
                <dd style={{ textTransform: 'capitalize' }}>{pretty(item.status)}</dd>
              </div>
            </dl>
          </section>

          {item.privateVerificationNotes && (
            <section className="section-panel" aria-labelledby="private-notes">
              <h2 id="private-notes">Private verification notes</h2>
              <div className="private-note">
                <EyeOff size={17} aria-hidden="true" />
                <span>
                  Only you and reviewers can see this. It is never included in public listings,
                  matches sent to other members, or claim pages shown to other users.
                </span>
              </div>
              <p className="mt-16" style={{ whiteSpace: 'pre-wrap' }}>{item.privateVerificationNotes}</p>
            </section>
          )}

          <div className="add-note">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>
              AI similarity and one-time-code verification are not proof of ownership. A moderator
              compares private claim answers before a handover is arranged.
            </span>
          </div>

          {contactOpen && canClaim && (
            <section className="section-panel" aria-labelledby="contact-title">
              <h2 id="contact-title">Message the reporter privately</h2>
              <p className="help">
                Keep the conversation inside TrustFind. Do not ask for home addresses, payment, or
                one-time codes. Contact details are not shared automatically.
              </p>
              <form onSubmit={submitContact}>
                <label>
                  Message
                  <textarea name="body" required maxLength={1000} placeholder="Ask a question about the item or arrange a safe handover." />
                </label>
                <div className="form-actions">
                  <button type="button" className="btn ghost" onClick={() => setContactOpen(false)}>
                    Cancel
                  </button>
                  <button className="btn" disabled={busy}>
                    <MessageSquareText size={15} aria-hidden="true" />
                    {busy ? 'Sending…' : 'Send message'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>

      {canManage && (
        <section className="section-panel section-tight" aria-labelledby="manage-title">
          <h2 id="manage-title">Manage this report</h2>
          <p className="help">
            These controls are limited to the reporter and reviewers. Actions are recorded in the
            status history and audit log.
          </p>
          <div className="btn-row mt-0">
            <button type="button" className="btn ghost" onClick={() => setEditing((value) => !value)}>
              <Pencil size={15} aria-hidden="true" />
              {editing ? 'Stop editing' : 'Edit report'}
            </button>
            <button
              type="button"
              className="btn ghost"
              disabled={busy}
              onClick={() =>
                run(
                  () => api(`/matches/refresh/${item.id}`, { method: 'POST', body: {} }),
                  'Match suggestions refreshed.'
                )
              }
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh AI matches
            </button>
            {!resolved && (
              <>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() =>
                    setConfirm({
                      title: 'Mark this item as recovered?',
                      description:
                        'Use this after the item has been returned. The report will be recorded as recovered and normally stops accepting new claims.',
                      confirmLabel: 'Mark recovered',
                      action: () =>
                        api(`/reports/${item.id}/close`, { method: 'POST', body: { recovered: true } }),
                      success: 'Report marked as recovered.'
                    })
                  }
                >
                  <CheckCircle2 size={15} aria-hidden="true" />
                  Mark recovered
                </button>
                <button
                  type="button"
                  className="btn ghost danger"
                  disabled={busy}
                  onClick={() =>
                    setConfirm({
                      title: 'Close this report?',
                      description:
                        'Closing is for reports that will not lead to a recovery. The item will no longer accept new claims.',
                      confirmLabel: 'Close report',
                      action: () =>
                        api(`/reports/${item.id}/close`, { method: 'POST', body: { recovered: false } }),
                      success: 'Report closed.'
                    })
                  }
                >
                  <XCircle size={15} aria-hidden="true" />
                  Close report
                </button>
              </>
            )}
          </div>

          {editing && (
            <form className="form-section mt-16" onSubmit={submitEdit}>
              <div className="form-section-head">
                <span className="icon-tile" aria-hidden="true">
                  <Pencil size={18} />
                </span>
                <div>
                  <h3>Edit report details</h3>
                  <p>Changes to matching fields trigger a background match refresh.</p>
                </div>
              </div>
              <div className="form-grid">
                <label className="span-2">
                  Title
                  <input name="title" required maxLength={160} defaultValue={item.title} />
                </label>
                <label>
                  Category
                  <select name="category" defaultValue={item.category}>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category.replaceAll('-', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Incident date
                  <input
                    name="incidentDate"
                    type="date"
                    required
                    max={new Date().toISOString().slice(0, 10)}
                    defaultValue={formatDate(item.incidentDate)}
                  />
                </label>
                <label className="span-2">
                  Description
                  <textarea name="description" required defaultValue={item.description} />
                </label>
                <label>
                  Colour
                  <input name="color" defaultValue={item.color || ''} />
                </label>
                <label>
                  Approximate location name
                  <input name="locationName" required defaultValue={item.locationName} />
                </label>
                <label className="span-2">
                  Distinguishing features (visible)
                  <textarea name="distinguishingFeatures" defaultValue={item.distinguishingFeatures || ''} />
                </label>
                <label className="span-2">
                  Private verification notes
                  <textarea
                    name="privateVerificationNotes"
                    defaultValue={item.privateVerificationNotes || ''}
                    placeholder="Hidden from public listings and other members."
                  />
                </label>
                <label>
                  Latitude (optional)
                  <input name="latitude" type="number" step="0.0001" min="-90" max="90" defaultValue={item.latitude ?? ''} />
                </label>
                <label>
                  Longitude (optional)
                  <input name="longitude" type="number" step="0.0001" min="-180" max="180" defaultValue={item.longitude ?? ''} />
                </label>
              </div>
              <div className="form-actions">
                <button type="button" className="btn ghost" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button className="btn" disabled={busy}>
                  {busy ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {recovery && (
        <section className="section-panel section-tight" aria-labelledby="recovery-title">
          <h2 id="recovery-title">Recovery record</h2>
          <p className="help">
            The lost party and the finder confirm the handover independently. Recovery is complete
            only after both confirmations are recorded by the backend.
          </p>
          <div className="recovery-status">
            <div className={`recovery-check ${recovery.lostConfirmed ? 'done' : ''}`.trim()}>
              <CheckCircle2 size={18} aria-hidden="true" />
              <div>
                <strong>Lost party</strong>
                <span>{recovery.lostConfirmed ? 'Handover confirmed' : 'Waiting for confirmation'}</span>
              </div>
            </div>
            <div className={`recovery-check ${recovery.foundConfirmed ? 'done' : ''}`.trim()}>
              <CheckCircle2 size={18} aria-hidden="true" />
              <div>
                <strong>Finder</strong>
                <span>{recovery.foundConfirmed ? 'Handover confirmed' : 'Waiting for confirmation'}</span>
              </div>
            </div>
          </div>

          {recovery.confirmedAt ? (
            <div className="banner ok mt-16" role="status">
              <ShieldCheck size={16} aria-hidden="true" />
              Recovery completed {formatDateTime(recovery.confirmedAt)}.
            </div>
          ) : (
            <form className="mt-16" onSubmit={confirmHandover}>
              <label>
                Handover notes (optional)
                <textarea
                  maxLength={1000}
                  value={handoverNotes}
                  onChange={(event) => setHandoverNotes(event.target.value)}
                  placeholder="Where and how the item was returned. Do not include private addresses."
                />
              </label>
              <div className="btn-row mt-0">
                <button className="btn" disabled={busy}>
                  <Handshake size={16} aria-hidden="true" />
                  {busy ? 'Recording…' : 'Confirm my side'}
                </button>
                <button
                  type="button"
                  className="btn ghost danger"
                  disabled={busy}
                  onClick={() =>
                    setConfirm({
                      title: 'Open a handover dispute?',
                      description:
                        'A moderator will review the handover. Use the notes field to explain what went wrong. This does not permanently accuse anyone.',
                      confirmLabel: 'Open dispute',
                      action: () =>
                        api(`/recovery/${item.id}/dispute`, {
                          method: 'POST',
                          body: { reason: handoverNotes || 'Dispute opened from the item page' }
                        }),
                      success: 'Dispute opened for moderator review.'
                    })
                  }
                >
                  <XCircle size={15} aria-hidden="true" />
                  Open dispute
                </button>
              </div>
            </form>
          )}

          {recovery.notes && (
            <p className="help mt-16">
              <strong>Recorded notes:</strong> {recovery.notes}
            </p>
          )}
        </section>
      )}

      <section className="section-panel section-tight" aria-labelledby="history-title">
        <h2 id="history-title">Status history</h2>
        {data.history?.length ? (
          <ol className="timeline">
            {data.history.map((entry, index) => (
              <li key={`${entry.to_status}-${index}`}>
                <span className="timeline-label">
                  {entry.from_status ? `${pretty(entry.from_status)} → ` : 'New → '}
                  {pretty(entry.to_status)}
                </span>
                <span>{entry.note || 'No note recorded'}</span>
                <span className="timeline-time">{formatDateTime(entry.created_at)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="help">No status changes have been recorded yet.</p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title || ''}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel}
        busy={busy}
        onConfirm={confirmAction}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
