import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  FileText,
  Handshake,
  LifeBuoy,
  LockKeyhole,
  MapPin,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { Breadcrumbs, PageHeader } from '../components/ui';

const NAV = [
  ['getting-started', 'Getting started'],
  ['matching', 'How matching works'],
  ['claims', 'Claims and ownership'],
  ['safety', 'Safe handovers'],
  ['faq', 'FAQ'],
  ['contact', 'Contact & support'],
  ['about', 'About this project']
];

const FAQS = [
  {
    q: 'How do I report an item?',
    a: (
      <>
        <p>
          Sign in, choose <strong>Report lost item</strong> or <strong>Report found item</strong>, add
          photos, and enter an approximate public place such as a library or transit stop. Reports
          without a coordinate still appear in Browse.
        </p>
        <p>
          You can edit your report from its item page. Private verification notes are visible only to
          you and reviewers.
        </p>
      </>
    )
  },
  {
    q: 'Why did I get a match that is not mine?',
    a: (
      <p>
        Matching ranks similarity across photos, category, description, colour, approximate location,
        and date. A high score means “worth reviewing”, not “same item”. Reject suggestions that are
        wrong. Ownership still requires a claim reviewed by a person.
      </p>
    )
  },
  {
    q: 'How do I contact a reporter?',
    a: (
      <p>
        Use <strong>Contact reporter</strong> on the item page. Messages stay inside TrustFind.
        Phone numbers and email addresses are not published on public pages. Never send one-time
        codes or payment to arrange a return.
      </p>
    )
  },
  {
    q: 'What does a claim need?',
    a: (
      <p>
        Answer the private verification questions — for example a hidden mark, serial fragment, or
        the place it was lost — and add evidence if you have it. Reviewers compare answers with the
        finder&apos;s report. Evidence is only visible to you and authorized reviewers.
      </p>
    )
  },
  {
    q: 'Does verifying my email or phone prove the item is mine?',
    a: (
      <p>
        No. A one-time code proves you control an inbox or phone number. It does not prove ownership
        of an item. Moderators decide claims using the private answers and supporting evidence.
      </p>
    )
  },
  {
    q: 'How precise is the map?',
    a: (
      <p>
        Map markers are approximate public areas, not live locations or home addresses. TrustFind
        never collects live location. If a report has no coordinate, use the textual Browse list
        instead.
      </p>
    )
  },
  {
    q: 'What happens when an account is flagged?',
    a: (
      <p>
        Duplicate or fraud signals are reviewed by a moderator. A flag never permanently bans an
        account automatically, and you can contact your organization moderator to add context.
      </p>
    )
  },
  {
    q: 'How do I delete my account?',
    a: (
      <p>
        Open <Link to="/settings">Account settings</Link> and use the account deletion section. Your
        contact details are stripped and the account is deactivated. Administrative actions remain
        in the audit log without your private contact details.
      </p>
    )
  }
];

export default function Help() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const id = pathname === '/contact' ? 'contact' : hash.slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  }, [pathname, hash]);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }]} current="Help & contact" />
      <PageHeader
        eyebrow="Help centre"
        title="Help, contact, and project information"
        description="Guidance for reporting items, understanding match suggestions, submitting a private claim, and arranging a safe handover."
        actions={
          <Link className="btn" to="/report/lost">
            <CircleAlert size={16} aria-hidden="true" />
            Report an item
          </Link>
        }
      />

      <div className="info-layout">
        <div className="info-body">
          <section className="section-panel" id="getting-started" aria-labelledby="getting-started-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <BookOpen size={19} />
              </span>
              <div>
                <h2 id="getting-started-title">Getting started</h2>
                <p>Three steps from a missing item to a confirmed return.</p>
              </div>
            </div>
            <ol className="info-steps mt-16">
              <li>
                <strong>Report it</strong>
                Describe the item, attach photos, and choose an approximate public place. Found
                reports should avoid revealing private hints.
              </li>
              <li>
                <strong>Review suggestions</strong>
                TrustFind ranks possible lost/found pairs. Accept or reject each suggestion — a score
                is never treated as proof.
              </li>
              <li>
                <strong>Claim and confirm</strong>
                Submit private answers, let a moderator review, then confirm the handover from both
                sides before the item is marked recovered.
              </li>
            </ol>
            <div className="info-actions">
              <Link className="btn" to="/register">
                Create an account
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="btn ghost" to="/browse">
                <Search size={15} aria-hidden="true" />
                Browse reports
              </Link>
            </div>
          </section>

          <section className="section-panel" id="matching" aria-labelledby="matching-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Sparkles size={19} />
              </span>
              <div>
                <h2 id="matching-title">How matching works</h2>
                <p>Similarity ranks candidates for review. People make the decision.</p>
              </div>
            </div>
            <p className="mt-16">
              When you post a report, TrustFind compares it with opposite-type reports using several
              signals. Each contribution is shown as a separate score so you can see why a pair was
              suggested.
            </p>
            <ul className="trust-list">
              <li>
                <strong>Photo similarity</strong> compares visible features. Blurry or missing photos
                reduce confidence.
              </li>
              <li>
                <strong>Category and colour</strong> check basic agreement. A black wallet and a brown
                wallet rarely match well.
              </li>
              <li>
                <strong>Text similarity</strong> looks at titles and descriptions in the language
                provided.
              </li>
              <li>
                <strong>Approximate location and date</strong> reward nearby, plausible timings while
                tolerating small gaps.
              </li>
            </ul>
            <div className="add-note mt-16">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>
                Scores measure similarity, not ownership. A wrong suggestion should be rejected, not
                treated as an accusation. AI predictions never ban an account automatically.
              </span>
            </div>
          </section>

          <section className="section-panel" id="claims" aria-labelledby="claims-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <LockKeyhole size={19} />
              </span>
              <div>
                <h2 id="claims-title">Claims and ownership</h2>
                <p>Private answers, human review, and a two-sided handover.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                <strong>Answer privately.</strong> Verification answers and evidence never appear on
                public item pages or in messages to other members.
              </li>
              <li>
                <strong>Reviewer decision.</strong> A moderator compares your answers with the
                report. Claim statuses include submitted, needs info, approved, rejected, disputed,
                and withdrawn.
              </li>
              <li>
                <strong>Verification is not ownership.</strong> A verified email or OTP confirms
                access to that inbox or number, nothing more.
              </li>
              <li>
                <strong>Confirm the handover.</strong> The lost party and finder confirm their own
                side. Recovery completes when both confirmations are recorded.
              </li>
            </ul>
            <div className="info-actions">
              <Link className="btn ghost" to="/assistant">
                <MessageSquareText size={15} aria-hidden="true" />
                Ask the bilingual assistant
              </Link>
              <Link className="btn ghost" to="/privacy">
                Read the privacy notice
              </Link>
            </div>
          </section>

          <section className="section-panel" id="safety" aria-labelledby="safety-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Handshake size={19} />
              </span>
              <div>
                <h2 id="safety-title">Safe handovers</h2>
                <p>Practical steps that protect both sides.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>Meet in a busy, public place during daylight where possible.</li>
              <li>Bring the item description, not a payment. TrustFind does not process rewards.</li>
              <li>Never share a one-time code, password, or bank details to prove identity.</li>
              <li>Keep coordination in TrustFind messages so there is a record.</li>
              <li>
                If something feels wrong, do not complete the handover. Open a dispute from the item
                page or contact a moderator.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="faq" aria-labelledby="faq-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <CircleHelp size={19} />
              </span>
              <div>
                <h2 id="faq-title">Frequently asked questions</h2>
                <p>Short answers to common questions.</p>
              </div>
            </div>
            <div className="faq-list mt-16">
              {FAQS.map((faq) => (
                <details className="faq-item" key={faq.q}>
                  <summary>{faq.q}</summary>
                  <div className="faq-answer">{faq.a}</div>
                </details>
              ))}
            </div>
          </section>

          <section className="section-panel" id="contact" aria-labelledby="contact-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <LifeBuoy size={19} />
              </span>
              <div>
                <h2 id="contact-title">Contact and support</h2>
                <p>Honest routes to a human — no invented hotline.</p>
              </div>
            </div>
            <p className="mt-16">
              TrustFind does not publish a generic support phone number or email on this page. Who
              you contact depends on how this deployment is run.
            </p>
            <ul className="trust-list">
              <li>
                <strong>Item questions:</strong> use <strong>Contact reporter</strong> on the item
                page. Messages stay private inside TrustFind.
              </li>
              <li>
                <strong>Campus or workplace deployments:</strong> contact your organization
                moderator. If you belong to an organization, its workspace page lists your role and
                the members authorized to see contact details.
              </li>
              <li>
                <strong>Operator and technical issues:</strong> use the support address configured by
                the person or team operating this deployment. It is not hardcoded here, so it cannot
                go stale or point to the wrong inbox.
              </li>
              <li>
                <strong>Account security:</strong> if you suspect unauthorized access, change your
                password in <Link to="/settings">Account settings</Link> and tell a moderator.
              </li>
            </ul>
            <div className="info-actions">
              <Link className="btn" to="/browse">
                Find an item page
              </Link>
              <Link className="btn ghost" to="/organizations">
                View organizations
              </Link>
            </div>
          </section>

          <section className="section-panel" id="about" aria-labelledby="about-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <FileText size={19} />
              </span>
              <div>
                <h2 id="about-title">About this project</h2>
                <p>What TrustFind is, and what it deliberately does not claim.</p>
              </div>
            </div>
            <p className="mt-16">
              TrustFind is a privacy-first lost and found application for campuses, offices, hostels,
              and events. It combines photographic reports, language-aware descriptions, ranked match
              suggestions, private claims, moderation, QR labels, and recovery confirmations.
            </p>
            <p>
              Optional integrations depend on the environment: AI matching, email delivery, IBM Cloud
              Object Storage, and cloud hosting are configured by the operator. When credentials are
              unavailable, local development uses documented local alternatives rather than pretending
              a cloud service is active.
            </p>
            <p>TrustFind does not guarantee that an item will be recovered, and it does not treat:</p>
            <ul>
              <li>AI similarity as proof of ownership,</li>
              <li>email or OTP verification as proof of ownership, or</li>
              <li>a fraud or duplicate flag as an automatic ban.</li>
            </ul>
            <div className="map-privacy">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>
                Read the <Link to="/privacy">privacy and security center</Link> for data handling,
                storage, retention, and account deletion details.
              </span>
            </div>
          </section>
        </div>

        <aside className="info-aside">
          <nav className="info-nav" aria-label="On this page">
            <h2>On this page</h2>
            {NAV.map(([id, label]) => (
              <a href={`#${id}`} key={id}>
                <span>{label}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            ))}
          </nav>
          <div className="info-card">
            <h2>Report an item</h2>
            <p>
              Lost or found, a clear description and an approximate public place make matches more
              useful.
            </p>
            <Link className="btn sm" to="/report/found">
              <CheckCircle2 size={15} aria-hidden="true" />
              Report found item
            </Link>
          </div>
          <div className="info-card">
            <h2>Your data</h2>
            <p>
              You can review security and privacy controls, notification preferences, and account
              deletion in one place.
            </p>
            <Link className="btn sm ghost" to="/privacy">
              <MapPin size={15} aria-hidden="true" />
              Privacy center
            </Link>
          </div>
          <div className="info-card">
            <h2>Moderator review</h2>
            <p>
              Claims are decided by authorized reviewers. AI flags are advisory and never trigger an
              automatic permanent ban.
            </p>
            <Link className="btn sm ghost" to="/privacy#flags">
              <UserCheck size={15} aria-hidden="true" />
              How flags are handled
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
