import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Camera,
  ClipboardCheck,
  EyeOff,
  Handshake,
  Image as ImageIcon,
  Languages,
  LockKeyhole,
  MapPin,
  MapPinned,
  MessageSquareText,
  PackageSearch,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Tags,
  UsersRound
} from 'lucide-react';
import { api } from '../api';
import ItemCard from '../components/ItemCard';
import { SkeletonGrid } from '../components/ui';

const STEPS = [
  {
    title: 'Report what you lost or found',
    body:
      'Add a clear description, approximate public place, date, and optional photos. Private verification notes stay hidden from public view.'
  },
  {
    title: 'Review AI-assisted suggestions',
    body:
      'The matcher compares photos, category, wording, colour, place and date. It ranks possible pairs; it never decides ownership.'
  },
  {
    title: 'Verify, hand over, record',
    body:
      'Claims use private distinguishing questions and human review. Both sides confirm the handover so recovery is recorded clearly.'
  }
];

const FEATURES = [
  {
    icon: ImageIcon,
    title: 'Photo-aware matching',
    body: 'Local image similarity ranks candidate pairs without publishing or sharing the original storage links.'
  },
  {
    icon: LockKeyhole,
    title: 'Private claim questions',
    body: 'Distinguishing features are visible only to the claimant, the report owner, and reviewers.'
  },
  {
    icon: QrCode,
    title: 'QR ownership tags',
    body: 'Attach a code to a belonging. A scan opens a privacy-safe found-item page, never the owner’s contact details.'
  },
  {
    icon: Building2,
    title: 'Group workspaces',
    body: 'Campuses, offices, hostels, libraries and events can keep memberships and reports organised.'
  },
  {
    icon: MessageSquareText,
    title: 'Contact inside TrustFind',
    body: 'Message the other party in-platform. Email addresses and phone numbers are not shown in listings.'
  },
  {
    icon: ClipboardCheck,
    title: 'Recovery records',
    body: 'Status history and confirmation from both parties create a clear, auditable handover trail.'
  }
];

const SIGNALS = [
  { icon: Camera, label: 'Photo similarity', copy: 'Visual features from uploaded item photographs.' },
  { icon: Tags, label: 'Category & colour', copy: 'The kind of item and the colours described by each reporter.' },
  { icon: Languages, label: 'Description wording', copy: 'Shared or closely related terms across titles and descriptions.' },
  { icon: MapPin, label: 'Approximate place', copy: 'Distance between rounded public area coordinates — not a home address.' },
  { icon: CalendarClock, label: 'Date proximity', copy: 'How close the lost and found reports are in time.' }
];

const SAFETY = [
  {
    icon: EyeOff,
    title: 'Private by default',
    body: 'Contact details, private notes, claim answers and evidence never appear on public item pages.'
  },
  {
    icon: UsersRound,
    title: 'A person reviews claims',
    body: 'Similarity scores and automated flags are signals for human review, not accusations or automated bans.'
  },
  {
    icon: MapPinned,
    title: 'Approximate locations',
    body: 'Public coordinates are rounded to roughly a neighbourhood. TrustFind does not collect live location.'
  },
  {
    icon: Handshake,
    title: 'Clear handover',
    body: 'Recovery is confirmed by both parties, with notes and history retained for accountability.'
  }
];

export default function Home() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [featured, setFeatured] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState('');

  useEffect(() => {
    let active = true;
    api('/reports?limit=8&sort=newest')
      .then((data) => {
        if (active) setFeatured(data.items || []);
      })
      .catch((err) => {
        if (active) setFeaturedError(err.message);
      })
      .finally(() => {
        if (active) setFeaturedLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function onSearch(event) {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/browse?q=${encodeURIComponent(query)}` : '/browse');
  }

  return (
    <>
      <section className="hero" aria-labelledby="home-hero-title">
        <div className="hero-copy">
          <span className="hero-kicker">
            <Sparkles size={13} aria-hidden="true" />
            Smart lost &amp; found
          </span>
          <h1 id="home-hero-title">
            Find it faster. <span>Return it fairly.</span>
          </h1>
          <p className="lede">
            Report a lost or found item, review AI-assisted matches, and verify ownership with
            private questions and human review — without publishing home addresses or invading
            anyone’s privacy.
          </p>

          <form className="hero-search" onSubmit={onSearch} role="search">
            <div className="search-inner">
              <Search size={18} aria-hidden="true" />
              <label className="sr-only" htmlFor="home-search">
                Search lost and found items
              </label>
              <input
                id="home-search"
                type="search"
                placeholder="Search an item, place, or report ID"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <button className="btn" type="submit">
              Search
            </button>
          </form>

          <div className="hero-actions">
            <Link className="btn secondary lg" to="/report/lost">
              <PackageSearch size={18} aria-hidden="true" />
              Report lost item
            </Link>
            <Link className="btn on-dark lg" to="/report/found">
              <Handshake size={18} aria-hidden="true" />
              Report found item
            </Link>
          </div>

          <div className="hero-points">
            <span>
              <ShieldCheck size={15} aria-hidden="true" />
              Private by default
            </span>
            <span>
              <Sparkles size={15} aria-hidden="true" />
              AI-assisted, human-reviewed
            </span>
            <span>
              <MapPin size={15} aria-hidden="true" />
              Approximate locations only
            </span>
          </div>
        </div>

        <div className="hero-media">
          <div className="hero-media-frame">
            <img
              src="/images/hero-lost-found.webp"
              alt="Illustration of two people passing a wallet across a lost-and-found desk with a backpack, keys, phone and other everyday items."
              width="1280"
              height="853"
            />
            <div className="hero-float">
              <LockKeyhole size={15} aria-hidden="true" />
              Contact details stay private
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="recent-items" aria-labelledby="recent-items-title">
        <div className="section-head">
          <div className="eyebrow">Recently reported</div>
          <h2 id="recent-items-title">Fresh from the community</h2>
          <p>
            The newest lost and found reports. Open any card for the full description, approximate
            place and safe next steps.
          </p>
        </div>
        {featuredLoading ? (
          <SkeletonGrid count={4} />
        ) : featuredError ? (
          <div className="banner error" role="alert">
            <span>Recent reports could not be loaded right now.</span>
            <Link className="link-btn" to="/browse">
              Continue to browse
            </Link>
          </div>
        ) : featured.length ? (
          <div className="browse-grid">
            {featured.map((item) => (
              <ItemCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <p className="help">
            No public reports yet. <Link to="/report/lost">Report a lost item</Link> to start.
          </p>
        )}
        <div className="btn-row mt-16">
          <Link className="btn ghost" to="/browse">
            View all reports
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link className="btn ghost" to="/lost">
            Lost items
          </Link>
          <Link className="btn ghost" to="/found">
            Found items
          </Link>
        </div>
        <p className="help mt-16">
          Cards marked <strong>Demo</strong> are seeded sample records used to show how a full
          catalogue looks. Real reports and uploads are never replaced by demo data.
        </p>
      </section>

      <section className="section" id="how-it-works" aria-labelledby="how-it-works-title">
        <div className="section-head">
          <div className="eyebrow">How it works</div>
          <h2 id="how-it-works-title">From report to handover, without guesswork</h2>
          <p>
            A simple workflow with privacy checks built in. Every step is designed to help the
            right person recover an item while keeping personal information out of public view.
          </p>
        </div>
        <div className="step-grid">
          {STEPS.map((step, index) => (
            <article className="step-card" key={step.title}>
              <span className="step-number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" id="features" aria-labelledby="features-title">
        <div className="section-head">
          <div className="eyebrow">Built for real communities</div>
          <h2 id="features-title">Everything needed to run a trusted lost-and-found</h2>
          <p>
            TrustFind brings reporting, matching, verification and recovery into one place, with
            clear boundaries around who can see what.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <article className="feature-card" key={title}>
              <span className="icon-tile" aria-hidden="true">
                <Icon size={19} />
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="section explain-panel"
        id="how-matching-works"
        aria-labelledby="matching-title"
      >
        <div>
          <div className="eyebrow">AI matching explained</div>
          <h2 id="matching-title">Similarity narrows the list. People make the decision.</h2>
          <p className="lede">
            When a report is submitted, TrustFind compares it with reports of the opposite type.
            The combined score only sorts suggestions so a person can look at the strongest
            candidates first.
          </p>
          <div className="private-note mt-16">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>
              A high score is not proof of ownership. TrustFind never approves a claim, accuses a
              user, or bans an account based only on an AI prediction.
            </span>
          </div>
          <div className="btn-row">
            <Link className="btn" to="/browse">
              Browse current reports
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn ghost" to="/help#matching">
              Read the matching notes
            </Link>
          </div>
        </div>
        <div className="signal-list">
          {SIGNALS.map(({ icon: Icon, label, copy }) => (
            <div className="signal-item" key={label}>
              <span className="icon-tile" aria-hidden="true">
                <Icon size={17} />
              </span>
              <div>
                <strong>{label}</strong>
                <span>{copy}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section safety-panel" id="trust" aria-labelledby="trust-title">
        <div className="section-head">
          <div className="eyebrow" style={{ color: '#64e0d6' }}>
            Trust &amp; safety
          </div>
          <h2 id="trust-title">Safety is part of the workflow, not a footnote</h2>
          <p style={{ color: '#a9bfd2' }}>
            Every feature is designed so that a helpful community does not have to trade away
            privacy or fairness to recover an item.
          </p>
        </div>
        <div className="safety-grid">
          {SAFETY.map(({ icon: Icon, title, body }) => (
            <div className="safety-item" key={title}>
              <Icon size={18} aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                <p>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section cta-band" aria-labelledby="cta-title">
        <div>
          <h2 id="cta-title">Lost something? Found something?</h2>
          <p>Start with an approximate place and the details that matter. The community can do the rest.</p>
        </div>
        <div className="btn-row">
          <Link className="btn on-dark solid" to="/report/lost">
            Report a lost item
          </Link>
          <Link className="btn on-dark" to="/report/found">
            Report a found item
          </Link>
        </div>
      </section>
    </>
  );
}
