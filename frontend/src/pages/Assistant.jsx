import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Languages,
  CircleAlert,
  Lock,
  PenLine,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader
} from '../components/ui';

const CATEGORY_LABELS = {
  electronics: 'Electronics',
  wallet: 'Wallet or purse',
  'id-card': 'ID card or licence',
  keys: 'Keys',
  bag: 'Bag or backpack',
  clothing: 'Clothing',
  jewelry: 'Jewellery or watch',
  documents: 'Documents or books',
  pet: 'Pet',
  other: 'Other'
};

const EXAMPLES = [
  {
    label: 'Hindi example',
    text: 'मैंने कल लाइब्रेरी के पास काला बटुआ खो दिया। उसमें पहचान पत्र है।'
  },
  {
    label: 'English example',
    text: 'I found a blue backpack near the campus cafeteria yesterday. It has a silver water bottle inside.'
  }
];

function languageLabel(value) {
  if (value === 'hi') return 'Hindi (हिन्दी)';
  if (value === 'en') return 'English';
  return value || 'Not detected';
}

function sourceMeta(source) {
  if (source === 'ai-service') {
    return {
      label: 'AI service',
      tone: 'teal',
      description:
        'Suggested by the configured AI service. AI output can be incomplete or wrong, so review every field.'
    };
  }
  return {
    label: 'Local rules',
    tone: 'amber',
    description:
      'The AI service was not used for this request. These fields come from local keyword rules on the TrustFind server and need your review.'
  };
}

export default function Assistant() {
  const navigate = useNavigate();
  const { push } = useToast();
  const inputRef = useRef(null);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function parse(event) {
    event.preventDefault();
    setError('');
    if (text.trim().length < 10) {
      setError('Describe the item in at least 10 characters so the assistant has something to work with.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setDraft(null);
    try {
      const data = await api('/assistant/parse', { method: 'POST', body: { text: text.trim() } });
      setDraft(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function continueToForm() {
    sessionStorage.setItem('tf_draft', JSON.stringify(draft));
    push('Draft loaded. Review every field before submitting.', 'info');
    navigate(draft.reportType === 'found' ? '/report/found' : '/report/lost');
  }

  function startOver() {
    setDraft(null);
    setText('');
    setError('');
    inputRef.current?.focus();
  }

  const source = draft ? sourceMeta(draft.source) : null;
  const empty = (value) => (value && String(value).trim() ? String(value) : 'Not detected');

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="Reporting assistant"
      />
      <PageHeader
        eyebrow="Hindi–English assistant"
        title="Describe it in your own words"
        description="Write in Hindi, English, or a mix of both. The assistant suggests report fields, but you always review and submit the report yourself."
      />

      <div className="assistant-layout">
        <section className="section-panel" aria-labelledby="assistant-input-heading">
          <div className="panel-head">
            <h2 id="assistant-input-heading">Your description</h2>
            <Badge tone="teal" icon={Languages}>
              Hindi / English
            </Badge>
          </div>
          <form onSubmit={parse}>
            {error && (
              <p className="banner error mb-16" role="alert">
                {error}
              </p>
            )}
            <Field
              label="What happened?"
              htmlFor="assistant-text"
              hint="Include the item, colour, rough place, and date if you know them. Up to 4,000 characters."
            >
              <textarea
                id="assistant-text"
                ref={inputRef}
                className="assistant-input"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={4000}
                placeholder="मैंने काला बटुआ खो दिया लाइब्रेरी के पास / I lost a black wallet near the library."
                required
              />
            </Field>
            <div className="chip-row mb-16">
              {EXAMPLES.map((example) => (
                <button
                  key={example.label}
                  type="button"
                  className="chip"
                  onClick={() => {
                    setText(example.text);
                    setDraft(null);
                    inputRef.current?.focus();
                  }}
                >
                  {example.label}
                </button>
              ))}
            </div>
            <button className="btn" disabled={busy}>
              <Sparkles size={15} aria-hidden="true" />
              {busy ? 'Reading your description…' : 'Suggest fields'}
            </button>
          </form>
        </section>

        <aside className="stack">
          {draft ? (
            <section className="draft-card" aria-live="polite" aria-labelledby="draft-heading">
              <div className="panel-head">
                <h2 id="draft-heading">Suggested report</h2>
                <Badge tone={source.tone}>{source.label}</Badge>
              </div>
              <p className="form-note">
                <CircleAlert size={15} aria-hidden="true" />
                <span>{source.description}</span>
              </p>
              {draft.needsReview && (
                <p className="banner warn" role="status">
                  Review these fields carefully. The assistant does not submit anything and cannot
                  prove ownership.
                </p>
              )}
              <dl className="draft-list">
                <div className="draft-row">
                  <span>Report type</span>
                  <strong>{draft.reportType === 'found' ? 'Found item' : 'Lost item'}</strong>
                </div>
                <div className="draft-row">
                  <span>Title</span>
                  <strong>{empty(draft.title)}</strong>
                </div>
                <div className="draft-row">
                  <span>Category</span>
                  <strong>{CATEGORY_LABELS[draft.category] || empty(draft.category)}</strong>
                </div>
                <div className="draft-row">
                  <span>Description</span>
                  <strong>{empty(draft.description)}</strong>
                </div>
                <div className="draft-row">
                  <span>Colour</span>
                  <strong>{empty(draft.color)}</strong>
                </div>
                <div className="draft-row">
                  <span>Date</span>
                  <strong>{empty(draft.incidentDate)}</strong>
                </div>
                <div className="draft-row">
                  <span>Approximate place</span>
                  <strong>{empty(draft.locationName)}</strong>
                </div>
                <div className="draft-row">
                  <span>Distinguishing features</span>
                  <strong>{empty(draft.distinguishingFeatures)}</strong>
                </div>
                <div className="draft-row">
                  <span>Detected language</span>
                  <strong>{languageLabel(draft.language)}</strong>
                </div>
              </dl>
              <div className="btn-row">
                <button type="button" className="btn" onClick={continueToForm}>
                  <ArrowRight size={15} aria-hidden="true" />
                  Use these fields
                </button>
                <button type="button" className="btn ghost" onClick={startOver}>
                  Start over
                </button>
              </div>
            </section>
          ) : (
            <EmptyState
              icon={PenLine}
              title="Your structured draft appears here"
              description="Describe the item and choose “Suggest fields”. You will review every field before a report is created."
            />
          )}

          <div className="form-note">
            <Lock size={15} aria-hidden="true" />
            <span>
              Your description is used to prepare a draft only. Private verification notes belong on
              the report form and are never shown publicly.
            </span>
          </div>
          <div className="form-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              If the configured AI service is unavailable, a documented local keyword parser runs
              instead. The source badge always tells you which one was used.
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}
