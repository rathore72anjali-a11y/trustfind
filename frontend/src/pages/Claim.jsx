import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  Lock,
  MailCheck,
  ShieldCheck,
  X
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  Skeleton,
  StatusBadge
} from '../components/ui';

const MAX_EVIDENCE = 5;
const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;
const ALLOWED_EVIDENCE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const TRACKER_STEPS = [
  ['Submitted', 'Submitted'],
  ['Review', 'Review'],
  ['Decision', 'Decision'],
  ['Handover', 'Handover']
];

const TRACKER_STATES = {
  submitted: ['done', 'active', '', ''],
  needs_info: ['done', 'active', '', ''],
  disputed: ['done', 'done', 'active', ''],
  approved: ['done', 'done', 'done', 'active'],
  rejected: ['done', 'done', 'done', ''],
  withdrawn: ['done', '', '', '']
};

const STATUS_COPY = {
  submitted: 'Waiting for a moderator to compare your private answers with the report.',
  needs_info: 'A moderator needs more information. Read the reviewer note and add evidence through support if needed.',
  approved: 'Approved. A return can be arranged; both sides still confirm the handover in person.',
  rejected: 'This claim was not approved. The reviewer note explains why. You can submit a new claim if you have better evidence.',
  disputed: 'This claim is disputed and needs another moderator decision.',
  withdrawn: 'This claim was withdrawn.'
};

const REVIEW_COPY = {
  approved: {
    title: 'Approve this claim?',
    description:
      'Approving marks the report for return and creates a private recovery record. It does not confirm the handover: both parties still do that separately.',
    confirm: 'Approve claim'
  },
  needs_info: {
    title: 'Request more information?',
    description:
      'The claimant will see your reviewer note and can respond through support. Add a clear note explaining what is missing.',
    confirm: 'Request information'
  },
  rejected: {
    title: 'Reject this claim?',
    description:
      'The claimant will see your reviewer note and the claim will be closed as rejected. Rejecting is not a ban and does not accuse anyone automatically.',
    confirm: 'Reject claim'
  },
  disputed: {
    title: 'Mark this claim as disputed?',
    description:
      'This flags the claim for another moderator decision. Add a note describing the conflict so the next reviewer has context.',
    confirm: 'Mark disputed'
  }
};

function formatDate(value) {
  return String(value || '').slice(0, 10);
}

function shortId(value) {
  return String(value || '').slice(0, 8).toUpperCase();
}

function ClaimTracker({ status }) {
  const states = TRACKER_STATES[status] || TRACKER_STATES.submitted;
  return (
    <ol className="claim-tracker" aria-label="Claim progress">
      {TRACKER_STEPS.map(([label], index) => {
        const state = states[index];
        return (
          <li
            key={label}
            className={`claim-step ${state}`.trim()}
            aria-current={state === 'active' ? 'step' : undefined}
          >
            <span className="claim-dot" aria-hidden="true">
              {state === 'done' ? <Check size={14} /> : index + 1}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function DetailSkeleton() {
  return (
    <div className="claim-layout" aria-hidden="true">
      <div className="stack">
        <Skeleton style={{ width: '100%', height: 170, borderRadius: 14 }} />
        <Skeleton style={{ width: '100%', height: 140, borderRadius: 14 }} />
      </div>
      <div className="stack">
        <Skeleton style={{ width: '100%', height: 220, borderRadius: 14 }} />
        <Skeleton style={{ width: '100%', height: 130, borderRadius: 14 }} />
      </div>
    </div>
  );
}

export default function Claim() {
  const { id, reportId } = useParams();
  const navigate = useNavigate();
  const { user, otpVerifiedRecently, refresh } = useAuth();
  const { push } = useToast();
  const [claim, setClaim] = useState(null);
  const [claimLoading, setClaimLoading] = useState(Boolean(id));
  const [questions, setQuestions] = useState([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [questionsError, setQuestionsError] = useState('');
  const [claims, setClaims] = useState([]);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reportIdValue, setReportIdValue] = useState(reportId || '');
  const [answers, setAnswers] = useState({});
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');
  const [answersError, setAnswersError] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [confirmReview, setConfirmReview] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const privileged = Boolean(user && (user.role === 'admin' || user.role === 'moderator'));
  const isMine = useMemo(() => claims.some((item) => item.id === id), [claims, id]);

  useEffect(() => {
    api('/claims/questions')
      .then((data) => {
        setQuestions(data.questions || []);
        setAnswers({});
        setQuestionsError('');
      })
      .catch((err) => setQuestionsError(err.message))
      .finally(() => setQuestionsLoading(false));
  }, []);

  useEffect(() => {
    api('/claims/mine')
      .then((data) => setClaims(data.claims || []))
      .catch(() => {})
      .finally(() => setClaimsLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    setClaimLoading(true);
    setError('');
    api(`/claims/${id}`)
      .then((data) => {
        if (active) setClaim(data.claim);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setClaimLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  function retryQuestions() {
    setQuestionsLoading(true);
    setQuestionsError('');
    api('/claims/questions')
      .then((data) => {
        setQuestions(data.questions || []);
        setAnswers({});
      })
      .catch((err) => setQuestionsError(err.message))
      .finally(() => setQuestionsLoading(false));
  }

  function addEvidence(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = '';
    if (!incoming.length) return;
    const remaining = MAX_EVIDENCE - evidence.length;
    if (remaining <= 0) {
      setEvidenceError(`You can attach up to ${MAX_EVIDENCE} images.`);
      return;
    }
    const messages = [];
    const accepted = [];
    for (const file of incoming.slice(0, remaining)) {
      if (!ALLOWED_EVIDENCE_TYPES.has(file.type)) {
        messages.push(`${file.name} is not a JPEG, PNG, WebP, or GIF image.`);
        continue;
      }
      if (file.size > MAX_EVIDENCE_BYTES) {
        messages.push(`${file.name} is larger than 8 MB.`);
        continue;
      }
      accepted.push(file);
    }
    if (incoming.length > remaining) {
      messages.push(`Only ${MAX_EVIDENCE} images can be attached; extra files were ignored.`);
    }
    setEvidence((current) => [...current, ...accepted]);
    setEvidenceError(messages.join(' '));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setAnswersError('');
    if (!reportIdValue.trim()) {
      setError('Enter the report ID you are claiming.');
      document.getElementById('claim-report')?.focus();
      return;
    }
    const filled = questions
      .map((question, index) => ({
        question,
        answer: String(answers[index] || '').trim()
      }))
      .filter((item) => item.answer);
    if (!filled.length) {
      setAnswersError('Answer at least one private question so a moderator can verify ownership.');
      document.getElementById('claim-q-0')?.focus();
      return;
    }
    setBusy(true);
    const body = new FormData();
    body.set('reportId', reportIdValue.trim());
    body.set('answers', JSON.stringify(filled));
    body.set('additionalDetails', additionalDetails);
    evidence.forEach((file) => body.append('evidence', file));
    try {
      const data = await api('/claims', { method: 'POST', form: body });
      push(`Claim ${data.id} submitted.`);
      navigate(`/claims/${data.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function applyReview() {
    const decision = confirmReview;
    if (!decision) return;
    setReviewing(true);
    setError('');
    try {
      await api(`/claims/${id}/review`, {
        method: 'POST',
        body: { status: decision, notes: reviewNotes.trim() }
      });
      const data = await api(`/claims/${id}`);
      setClaim(data.claim);
      setReviewNotes('');
      push(`Claim ${decision.replace('_', ' ')}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setReviewing(false);
      setConfirmReview('');
    }
  }

  function requestReview(status) {
    setError('');
    if (status !== 'approved' && !reviewNotes.trim()) {
      setError('Add a reviewer note explaining this decision before continuing.');
      document.getElementById('review-notes')?.focus();
      return;
    }
    setConfirmReview(status);
  }

  async function requestOtp() {
    setError('');
    setOtpNotice('');
    setOtpBusy(true);
    try {
      const data = await api('/auth/otp/request', { method: 'POST', body: { channel: 'email' } });
      setOtpNotice(`${data.message}${data.devCode ? ` Development code: ${data.devCode}` : ''}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  }

  async function verifyOtp(event) {
    event.preventDefault();
    setError('');
    setOtpBusy(true);
    try {
      const data = await api('/auth/otp/verify', { method: 'POST', body: { code: otpCode } });
      setOtpNotice(data.message);
      setOtpCode('');
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  }

  if (!id) {
    return (
      <>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Dashboard', to: '/dashboard' }
          ]}
          current="Submit a claim"
        />
        <PageHeader
          eyebrow="Claim verification"
          title="Submit a claim"
          description="If you recognise a found item as yours, answer private questions about details only its owner would know. A moderator compares your answers with the report before any handover."
          actions={
            <Link className="btn ghost" to="/browse?type=found">
              Browse found items
            </Link>
          }
        />

        {error && (
          <div className="banner error mb-16" role="alert">
            {error}
          </div>
        )}

        <div className="claim-layout">
          <form className="form-section" onSubmit={submit} noValidate>
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <ClipboardCheck size={18} />
              </span>
              <div>
                <h2>Report and private answers</h2>
                <p>Only you and moderators can read these answers and any evidence.</p>
              </div>
            </div>

            <Field
              label="Report ID"
              htmlFor="claim-report"
              hint={reportId ? 'Pre-filled from the report you opened.' : 'Found on the found-item report page.'}
            >
              <input
                id="claim-report"
                value={reportIdValue}
                onChange={(event) => setReportIdValue(event.target.value)}
                placeholder="e.g. TFF-20261023-ABC123"
                autoComplete="off"
                required
              />
            </Field>

            <div className="private-note">
              <Lock size={15} aria-hidden="true" />
              <span>
                These answers are private evidence. They are not published with the report and are
                never used as automatic proof of ownership.
              </span>
            </div>

            {questionsLoading ? (
              <div className="stack-sm" aria-label="Loading verification questions" role="status">
                {[0, 1, 2].map((key) => (
                  <Skeleton key={key} style={{ width: '100%', height: 92, borderRadius: 10 }} />
                ))}
              </div>
            ) : questionsError ? (
              <div className="banner error" role="alert">
                <span>Could not load the verification questions. {questionsError}</span>
                <button type="button" className="link-btn" onClick={retryQuestions}>
                  Try again
                </button>
              </div>
            ) : questions.length ? (
              <div className="stack-sm">
                {questions.map((question, index) => (
                  <div className="field" key={question}>
                    <label className="field-label claim-question-label" htmlFor={`claim-q-${index}`}>
                      <span className="claim-question-index" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span>{question}</span>
                    </label>
                    <textarea
                      id={`claim-q-${index}`}
                      value={answers[index] || ''}
                      maxLength={600}
                      rows={3}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [index]: event.target.value }))
                      }
                      aria-describedby="claim-answer-hint"
                    />
                  </div>
                ))}
                <p className="field-hint" id="claim-answer-hint">
                  Answer at least one question. More detail gives a moderator more to compare with
                  the owner’s private report notes.
                </p>
                {answersError && (
                  <p className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {answersError}
                  </p>
                )}
              </div>
            ) : (
              <div className="banner warn" role="alert">
                Verification questions are unavailable right now. Please try again later.
              </div>
            )}

            <Field
              label="Additional details"
              htmlFor="claim-additional"
              hint="Optional. Explain anything that does not fit the questions."
            >
              <textarea
                id="claim-additional"
                value={additionalDetails}
                maxLength={2000}
                rows={3}
                onChange={(event) => setAdditionalDetails(event.target.value)}
              />
            </Field>

            <Field
              label={`Supporting evidence (${evidence.length} of ${MAX_EVIDENCE})`}
              htmlFor="claim-evidence"
              hint="Optional. Up to 5 images, 8 MB each. JPEG, PNG, WebP, or GIF."
              error={evidenceError}
            >
              <input
                id="claim-evidence"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={evidence.length >= MAX_EVIDENCE}
                onChange={addEvidence}
              />
            </Field>
            {evidence.length > 0 && (
              <div className="chip-row">
                {evidence.map((file, index) => (
                  <span className="chip" key={`${file.name}-${index}`}>
                    <FileText size={13} aria-hidden="true" />
                    {file.name}
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() =>
                        setEvidence((current) => current.filter((_, itemIndex) => itemIndex !== index))
                      }
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="form-actions">
              <Link className="btn ghost" to="/dashboard">
                Cancel
              </Link>
              <button className="btn" type="submit" disabled={busy || questionsLoading}>
                {busy ? 'Submitting…' : 'Submit claim'}
              </button>
            </div>
          </form>

          <aside className="stack">
            <section className="section-panel" aria-labelledby="claim-guidance-heading">
              <div className="panel-head">
                <h2 id="claim-guidance-heading">Before you claim</h2>
              </div>
              <ul className="instruction-list">
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Claim only an item that is genuinely yours.</span>
                </li>
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Use details from the item itself, not public photos.</span>
                </li>
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Email verification proves inbox control, not ownership.</span>
                </li>
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>A moderator makes the final decision on every claim.</span>
                </li>
              </ul>
            </section>

            <section className="section-panel" aria-labelledby="claim-recent-heading">
              <div className="panel-head">
                <h2 id="claim-recent-heading">Your recent claims</h2>
                {claims.length > 0 && <Badge tone="neutral">{claims.length}</Badge>}
              </div>
              {claimsLoading ? (
                <Skeleton style={{ width: '100%', height: 88, borderRadius: 10 }} />
              ) : claims.length === 0 ? (
                <p className="help">You have not submitted any claims yet.</p>
              ) : (
                <div>
                  {claims.slice(0, 4).map((item) => (
                    <Link className="list-row" key={item.id} to={`/claims/${item.id}`}>
                      <span className="list-thumb" aria-hidden="true">
                        <ClipboardCheck size={18} />
                      </span>
                      <span className="list-copy">
                        <strong>{item.title}</strong>
                        <span>{formatDate(item.createdAt)}</span>
                      </span>
                      <StatusBadge status={item.status} />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </>
    );
  }

  if (claimLoading && !claim) {
    return (
      <>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Dashboard', to: '/dashboard' }
          ]}
          current="Claim detail"
        />
        <PageHeader eyebrow="Private claim" title="Claim detail" />
        <DetailSkeleton />
      </>
    );
  }

  if (!claim) {
    return (
      <>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Dashboard', to: '/dashboard' }
          ]}
          current="Claim detail"
        />
        <PageHeader eyebrow="Private claim" title="Claim detail" />
        <EmptyState
          icon={AlertCircle}
          title="Claim not available"
          description={error || 'This claim could not be loaded, or you do not have access to it.'}
          action={
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </button>
              <Link className="btn ghost" to="/dashboard">
                Back to dashboard
              </Link>
            </div>
          }
        />
      </>
    );
  }

  const review = REVIEW_COPY[confirmReview] || REVIEW_COPY.approved;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="Claim detail"
      />
      <PageHeader
        eyebrow={`Private claim · ${shortId(claim.id)}`}
        title={claim.title}
        description={STATUS_COPY[claim.status] || 'Claim status updated.'}
        actions={
          <Link className="btn ghost" to={`/items/${claim.reportId}`}>
            View report
          </Link>
        }
      />

      {error && (
        <div className="banner error mb-16" role="alert">
          {error}
        </div>
      )}

      <ClaimTracker status={claim.status} />

      <div className="claim-layout">
        <div className="stack">
          <section className="section-panel" aria-labelledby="claim-answers-heading">
            <div className="panel-head">
              <h2 id="claim-answers-heading">Private verification answers</h2>
              <Badge tone="amber" icon={Lock}>
                Private
              </Badge>
            </div>
            {claim.answersHidden ? (
              <p className="help">Private answers are hidden on this view.</p>
            ) : claim.answers.length ? (
              <dl className="claim-answers">
                {claim.answers.map((answer, index) => (
                  <div className="claim-answer" key={`${answer.question}-${index}`}>
                    <dt>{answer.question}</dt>
                    <dd>{answer.answer}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="help">No private answers were recorded with this claim.</p>
            )}
            {claim.additionalDetails && (
              <>
                <h3 className="mt-24">Additional details</h3>
                <p className="help" style={{ whiteSpace: 'pre-wrap' }}>
                  {claim.additionalDetails}
                </p>
              </>
            )}
          </section>

          <section className="section-panel" aria-labelledby="claim-evidence-heading">
            <div className="panel-head">
              <h2 id="claim-evidence-heading">Supporting evidence</h2>
              <Badge tone="neutral">{claim.evidence.length}</Badge>
            </div>
            {claim.evidence.length ? (
              <>
                <div className="evidence-grid">
                  {claim.evidence.map((item) => (
                    <a
                      className="evidence-card"
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {String(item.mimeType || '').startsWith('image/') ? (
                        <img src={item.url} alt={`Claim evidence: ${item.originalName}`} />
                      ) : (
                        <FileText size={28} aria-hidden="true" />
                      )}
                      <span>{item.originalName}</span>
                    </a>
                  ))}
                </div>
                <p className="form-note mt-16">
                  <Lock size={15} aria-hidden="true" />
                  <span>
                    Evidence is available only to the claimant, the report owner, and moderators
                    through short-lived private links.
                  </span>
                </p>
              </>
            ) : (
              <p className="help">No evidence images were attached to this claim.</p>
            )}
          </section>
        </div>

        <aside className="stack">
          <section className="section-panel" aria-labelledby="claim-summary-heading">
            <div className="panel-head">
              <h2 id="claim-summary-heading">Claim summary</h2>
              <StatusBadge status={claim.status} />
            </div>
            <dl className="meta-list">
              <div className="meta-row">
                <dt>Report</dt>
                <dd>
                  <Link to={`/items/${claim.reportId}`}>{claim.reportId}</Link>
                </dd>
              </div>
              <div className="meta-row">
                <dt>Submitted</dt>
                <dd>{formatDate(claim.createdAt) || 'Not recorded'}</dd>
              </div>
              <div className="meta-row">
                <dt>Email / OTP status</dt>
                <dd>
                  {claim.otpEmailVerified ? (
                    <Badge tone="green" icon={MailCheck}>
                      Verified when submitted
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Not verified</Badge>
                  )}
                </dd>
              </div>
              <div className="meta-row">
                <dt>Claim ID</dt>
                <dd className="id-text">{claim.id}</dd>
              </div>
            </dl>
            <p className="form-note mt-16">
              <Info size={15} aria-hidden="true" />
              <span>{claim.otpDisclaimer}</span>
            </p>
          </section>

          {claim.reviewerNotes && (
            <section className="section-panel" aria-labelledby="claim-reviewer-note-heading">
              <div className="panel-head">
                <h2 id="claim-reviewer-note-heading">Reviewer note</h2>
              </div>
              <p className="help" style={{ whiteSpace: 'pre-wrap' }}>
                {claim.reviewerNotes}
              </p>
            </section>
          )}

          {isMine && (
            <section className="section-panel" aria-labelledby="claim-otp-heading">
              <div className="panel-head">
                <h2 id="claim-otp-heading">Verify control of your email</h2>
              </div>
              <p className="help">
                {otpVerifiedRecently
                  ? 'You verified a one-time code recently. This confirms inbox control, not ownership of the item.'
                  : 'A one-time code confirms you control an address, not that you own the item.'}
              </p>
              {otpNotice && (
                <p className="banner ok mb-16" role="status">
                  {otpNotice}
                </p>
              )}
              <div className="otp-row">
                <button type="button" className="btn ghost" onClick={requestOtp} disabled={otpBusy}>
                  {otpBusy ? 'Working…' : 'Send code'}
                </button>
                <form className="otp-row" onSubmit={verifyOtp}>
                  <Field label="Code" htmlFor="claim-otp">
                    <input
                      id="claim-otp"
                      value={otpCode}
                      onChange={(event) => setOtpCode(event.target.value)}
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                    />
                  </Field>
                  <button className="btn" type="submit" disabled={!otpCode.trim() || otpBusy}>
                    Verify
                  </button>
                </form>
              </div>
            </section>
          )}

          {privileged && (
            <section className="section-panel" aria-labelledby="claim-review-heading">
              <div className="panel-head">
                <h2 id="claim-review-heading">Moderator review</h2>
                <Badge tone="amber">Staff only</Badge>
              </div>
              <p className="help mb-16">
                Compare the private answers with the report owner’s notes before deciding. You
                cannot automatically ban or accuse anyone from this panel.
              </p>
              <Field
                label="Reviewer notes"
                htmlFor="review-notes"
                hint="Required for requests, rejections, and disputes."
              >
                <textarea
                  id="review-notes"
                  value={reviewNotes}
                  maxLength={1000}
                  rows={4}
                  onChange={(event) => setReviewNotes(event.target.value)}
                  placeholder="Record why you are making this decision."
                />
              </Field>
              <div className="review-actions mt-16">
                <button type="button" className="btn" onClick={() => requestReview('approved')}>
                  <Check size={15} aria-hidden="true" />
                  Approve claim
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => requestReview('needs_info')}
                >
                  Request information
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => requestReview('rejected')}
                >
                  Reject claim
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => requestReview('disputed')}
                >
                  Mark disputed
                </button>
              </div>
            </section>
          )}

          <p className="add-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              Never share passwords, bank details, or one-time codes in a claim or message. TrustFind
              staff never ask for them.
            </span>
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(confirmReview)}
        title={review.title}
        description={review.description}
        confirmLabel={review.confirm}
        tone={confirmReview === 'rejected' || confirmReview === 'disputed' ? 'danger' : 'default'}
        busy={reviewing}
        onConfirm={applyReview}
        onCancel={() => setConfirmReview('')}
      />
    </>
  );
}
