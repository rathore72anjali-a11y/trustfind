import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CircleAlert,
  Copy,
  Download,
  EyeOff,
  Lock,
  Printer,
  QrCode,
  Search,
  ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/Toast';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  Skeleton
} from '../components/ui';
import ConfirmDialog from '../components/ConfirmDialog';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function slug(value) {
  return String(value || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'item';
}

export function QrRegistry() {
  const { push } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [created, setCreated] = useState(null);
  const [createdName, setCreatedName] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemNotes, setItemNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [acting, setActing] = useState(false);
  const previewRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api('/qr')
      .then((data) => {
        if (active) setItems(data.items || []);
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

  function refresh() {
    setReloadKey((key) => key + 1);
  }

  function revealPreview() {
    setTimeout(() => {
      const node = previewRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 80);
  }

  async function create(event) {
    event.preventDefault();
    setFormError('');
    if (itemName.trim().length < 2) {
      setFormError('Give the item a name of at least 2 characters.');
      document.getElementById('qr-item-name')?.focus();
      return;
    }
    setCreating(true);
    try {
      const data = await api('/qr', {
        method: 'POST',
        body: { itemName: itemName.trim(), itemNotes: itemNotes.trim() }
      });
      setCreated(data);
      setCreatedName(itemName.trim());
      setItemName('');
      setItemNotes('');
      push('QR label created. Save or print it now.');
      refresh();
      revealPreview();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function applyAction() {
    if (!confirm) return;
    setActing(true);
    setError('');
    try {
      if (confirm.type === 'disable') {
        await api(`/qr/${confirm.item.public_id}/disable`, { method: 'POST', body: {} });
        if (created?.id === confirm.item.public_id) {
          setCreated(null);
          setCreatedName('');
        }
        push('QR label disabled. Scans will no longer reveal the item.');
        refresh();
      } else {
        const data = await api(`/qr/${confirm.item.public_id}/replace`, {
          method: 'POST',
          body: {}
        });
        setCreated(data);
        setCreatedName(confirm.item.item_name);
        push('Replacement QR label created. The old label no longer works.');
        refresh();
        revealPreview();
      }
      setConfirm(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  }

  async function copyLink() {
    if (!created?.scanUrl) return;
    try {
      await navigator.clipboard.writeText(created.scanUrl);
      push('Scan link copied.');
    } catch {
      push('Could not copy automatically. Select the link and copy it manually.', 'error');
    }
  }

  const activeCount = items.filter((item) => item.is_active).length;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="QR registry"
      />
      <PageHeader
        eyebrow="Ownership labels"
        title="QR item registry"
        description="Create a printable label for a belonging. Scanning it opens a privacy-safe page that hides your identity, contact details, and private notes."
        actions={
          <Link className="btn ghost" to="/help#qr">
            How labels work
          </Link>
        }
      />

      {error && (
        <div className="banner error mb-16" role="alert">
          {error}
          <button
            type="button"
            className="link-btn"
            onClick={refresh}
            style={{ marginLeft: 10 }}
          >
            Try again
          </button>
        </div>
      )}

      <div className="qr-layout">
        <div className="stack">
          <section className="section-panel" aria-labelledby="qr-create-heading">
            <div className="panel-head">
              <h2 id="qr-create-heading">Create a label</h2>
              <Badge tone="teal" icon={QrCode}>
                One-time code
              </Badge>
            </div>
            <form onSubmit={create}>
              {formError && (
                <p className="banner error mb-16" role="alert">
                  {formError}
                </p>
              )}
              <Field
                label="Item name"
                htmlFor="qr-item-name"
                hint="Only this name is shown to someone who scans the label."
              >
                <input
                  id="qr-item-name"
                  value={itemName}
                  onChange={(event) => setItemName(event.target.value)}
                  maxLength={160}
                  placeholder="e.g. Navy backpack with laptop sleeve"
                  required
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Private hint (optional)"
                htmlFor="qr-item-notes"
                hint="For your records only. It is never shown on the scan page or in public reports."
              >
                <input
                  id="qr-item-notes"
                  value={itemNotes}
                  onChange={(event) => setItemNotes(event.target.value)}
                  maxLength={255}
                  placeholder="e.g. Serial number and repair mark"
                  autoComplete="off"
                />
              </Field>
              <button className="btn" disabled={creating}>
                <QrCode size={15} aria-hidden="true" />
                {creating ? 'Generating…' : 'Generate QR'}
              </button>
            </form>
          </section>

          <section className="section-panel" aria-labelledby="qr-list-heading">
            <div className="panel-head">
              <h2 id="qr-list-heading">Your labels</h2>
              <Badge tone={activeCount ? 'green' : 'neutral'}>
                {activeCount} active
              </Badge>
            </div>
            {loading ? (
              <div className="qr-list" aria-hidden="true">
                {[0, 1].map((key) => (
                  <div className="qr-item" key={key}>
                    <Skeleton style={{ width: 38, height: 38, borderRadius: 10 }} />
                    <Skeleton className="text" style={{ width: '55%' }} />
                  </div>
                ))}
              </div>
            ) : !items.length ? (
              error ? null : (
                <EmptyState
                  icon={QrCode}
                  title="No labels yet"
                  description="Generate a label above, then print it and attach it to your belonging."
                />
              )
            ) : (
              <div className="qr-list">
                {items.map((item) => (
                  <article className="qr-item" key={item.public_id}>
                    <div className="qr-item-main">
                      <span className="icon-tile small" aria-hidden="true">
                        <QrCode size={18} />
                      </span>
                      <div>
                        <strong>{item.item_name}</strong>
                        <span>
                          Hint {item.token_hint}… · added {formatDate(item.created_at)}
                        </span>
                        <span>
                          {Number(item.scan_count || 0) === 0
                            ? 'Not scanned yet'
                            : `Scanned ${item.scan_count} time${Number(item.scan_count) === 1 ? '' : 's'}`}
                          {item.last_scanned_at ? ` · last ${formatDate(item.last_scanned_at)}` : ''}
                        </span>
                        {item.item_notes && <span>Private hint saved</span>}
                      </div>
                    </div>
                    <div className="qr-item-side">
                      <Badge tone={item.is_active ? 'green' : 'neutral'} icon={item.is_active ? Check : EyeOff}>
                        {item.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                      {Boolean(item.is_active) && (
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setConfirm({ type: 'replace', item })}
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setConfirm({ type: 'disable', item })}
                          >
                            Disable
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="stack">
          {created ? (
            <div className="qr-preview" ref={previewRef}>
              <span className="qr-preview-label">
                <QrCode size={14} aria-hidden="true" />
                New label
              </span>
              <h2>{createdName || 'Registered item'}</h2>
              <div className="qr-code">
                <img src={created.qrDataUrl} alt={`QR label for ${createdName || 'registered item'}`} />
              </div>
              <p className="banner ok">
                Save or print this code now. The full token is shown only once.
              </p>
              <code className="qr-url">{created.scanUrl}</code>
              <div className="btn-row">
                <a
                  className="btn"
                  href={created.qrDataUrl}
                  download={`trustfind-${slug(createdName)}.png`}
                >
                  <Download size={15} aria-hidden="true" />
                  Download PNG
                </a>
                <button type="button" className="btn ghost" onClick={() => window.print()}>
                  <Printer size={15} aria-hidden="true" />
                  Print
                </button>
                <button type="button" className="btn ghost" onClick={copyLink}>
                  <Copy size={15} aria-hidden="true" />
                  Copy link
                </button>
              </div>
              <p className="help">
                The label does not prove ownership. Anyone who finds the item can file a found
                report, and claims are still reviewed.
              </p>
            </div>
          ) : (
            <div className="qr-preview">
              <span className="qr-preview-label">
                <Lock size={14} aria-hidden="true" />
                Private by default
              </span>
              <span className="qr-placeholder" aria-hidden="true">
                <QrCode size={34} />
              </span>
              <h2>Your label preview</h2>
              <p className="help">
                Generate a label to see the QR code, download it as a PNG, or print it for your
                belongings.
              </p>
            </div>
          )}
          <div className="form-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              Scanning shows the item name only. Your private hint, identity, and contact details
              stay hidden. Disabling a label stops it working immediately.
            </span>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.type === 'replace' ? 'Replace this QR label?' : 'Disable this QR label?'}
        description={
          confirm?.type === 'replace'
            ? 'A new code will be generated and shown once. The current label stops working immediately. Print and attach the replacement.'
            : 'The current label stops working immediately. Anyone scanning it will see an unavailable message. This cannot be undone.'
        }
        confirmLabel={confirm?.type === 'replace' ? 'Replace label' : 'Disable label'}
        tone={confirm?.type === 'disable' ? 'danger' : 'default'}
        busy={acting}
        onConfirm={applyAction}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

export function QrScan() {
  const { token } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);

  useEffect(() => {
    api(`/qr/scan/${token}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [token]);

  const itemName = data?.itemName || 'Registered belonging';
  const reportHref = `/report/found?title=${encodeURIComponent(itemName)}&qr=1`;
  const steps = [
    { title: 'Confirm the item', copy: 'Check the label matches what you found.' },
    { title: 'File a found report', copy: 'Describe where and when you found it.' },
    { title: 'Owner is notified', copy: 'The owner claims it and confirms the handover.' }
  ];

  return (
    <div className="scan-shell">
      {error ? (
        <div className="scan-card" role="alert">
          <span className="scan-icon" aria-hidden="true">
            <CircleAlert size={26} />
          </span>
          <h1>This QR label is not available</h1>
          <p>{error}</p>
          <div className="scan-actions">
            <Link className="btn" to="/browse">
              <Search size={15} aria-hidden="true" />
              Browse reports
            </Link>
            <Link className="btn ghost" to="/help">
              Get help
            </Link>
          </div>
          <p className="scan-note">
            The label may be disabled, replaced, or mistyped. Disabled labels never reveal the
            owner&apos;s identity or private notes.
          </p>
        </div>
      ) : !data ? (
        <div className="scan-card" aria-busy="true" aria-label="Loading scanned label">
          <Skeleton style={{ width: 62, height: 62, margin: '0 auto', borderRadius: 18 }} />
          <Skeleton style={{ width: '70%', height: 24, margin: '0 auto' }} />
          <Skeleton style={{ width: '100%', height: 72, borderRadius: 10 }} />
          <Skeleton style={{ width: '55%', height: 18, margin: '0 auto' }} />
        </div>
      ) : (
        <div className="scan-card">
          <ol className="scan-steps" aria-label="Return flow progress">
            {steps.map((entry, index) => {
              const number = index + 1;
              const state = number < step ? 'done' : number === step ? 'active' : '';
              return (
                <li key={entry.title} className={state || undefined} aria-current={number === step ? 'step' : undefined}>
                  <span className="scan-step-num" aria-hidden="true">
                    {number < step ? <Check size={13} /> : number}
                  </span>
                  <span className="scan-step-copy">
                    <strong>{entry.title}</strong>
                    <span>{entry.copy}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          {step === 1 ? (
            <>
              <span className="scan-icon" aria-hidden="true">
                <QrCode size={27} />
              </span>
              <h1>Found this item?</h1>
              <p>
                This QR label belongs to a TrustFind-registered belonging. The owner&apos;s identity
                and private notes are deliberately hidden from this page.
              </p>
              <div className="scan-item">
                <span>Registered item</span>
                <strong>{itemName}</strong>
              </div>
              {data.message && <p>{data.message}</p>}
              {data.foundReportHint?.title && (
                <p className="scan-note">
                  A found report may already be listed as “{data.foundReportHint.title}”.{' '}
                  <Link to={`/browse?q=${encodeURIComponent(data.foundReportHint.title)}`}>
                    Search for it in Browse
                  </Link>
                  .
                </p>
              )}
              <div className="scan-actions">
                <button className="btn" type="button" onClick={() => setStep(2)}>
                  <Check size={15} aria-hidden="true" />
                  Yes, I found this item
                </button>
                <Link className="btn ghost" to="/browse?type=found">
                  <Search size={15} aria-hidden="true" />
                  Check existing found reports
                </Link>
              </div>
            </>
          ) : (
            <>
              <span className="scan-icon" aria-hidden="true">
                <ArrowRight size={27} />
              </span>
              <h1>File a found report</h1>
              <p>
                You will describe the item, the place, and the date. The title is prefilled from
                the label — add enough detail for the owner to confirm it is theirs.
              </p>
              <ul className="scan-checklist">
                <li>
                  <Check size={15} aria-hidden="true" />
                  Keep the item safe and do not share private details publicly.
                </li>
                <li>
                  <Check size={15} aria-hidden="true" />
                  Photos help, but avoid showing serial numbers or documents.
                </li>
                <li>
                  <Check size={15} aria-hidden="true" />
                  The owner submits a claim, and a moderator reviews the handover.
                </li>
              </ul>
              <div className="scan-actions">
                <Link className="btn" to={reportHref}>
                  <ArrowRight size={15} aria-hidden="true" />
                  Continue to found report
                </Link>
                <button className="btn ghost" type="button" onClick={() => setStep(1)}>
                  Back
                </button>
              </div>
              {!user && (
                <p className="scan-note">
                  Filing a report needs a free account.{' '}
                  <Link to="/login" state={{ from: reportHref }}>
                    Sign in first
                  </Link>
                  , then scan the label again if needed.
                </p>
              )}
            </>
          )}

          <p className="scan-note">
            <EyeOff size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 5 }} />
            Never remove or resell a registered item. Thank you for helping it get home safely.
          </p>
          <p className="scan-note">
            <ShieldCheck size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 5 }} />
            A scan does not prove ownership. Claims are reviewed by a moderator.
          </p>
        </div>
      )}
    </div>
  );
}
