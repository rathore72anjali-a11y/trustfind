import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Database,
  EyeOff,
  FileImage,
  FileText,
  Fingerprint,
  Flag,
  KeyRound,
  LifeBuoy,
  LockKeyhole,
  MapPin,
  MessageSquareText,
  Scale,
  ServerCog,
  ShieldCheck,
  Trash2,
  UserCheck
} from 'lucide-react';
import { Breadcrumbs, PageHeader } from '../components/ui';

const NAV = [
  ['overview', 'Overview'],
  ['account', 'Account data'],
  ['reports', 'Reports and photos'],
  ['storage', 'Storage and access'],
  ['claims', 'Claims and evidence'],
  ['messages', 'Private messages'],
  ['map', 'Map and location'],
  ['otp', 'Email and OTP'],
  ['flags', 'Flags and moderation'],
  ['security', 'Security controls'],
  ['deletion', 'Account deletion'],
  ['terms', 'Terms of use'],
  ['contact', 'Privacy questions']
];

export default function Privacy() {
  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }]} current="Privacy and security" />
      <PageHeader
        eyebrow="Trust center"
        title="Privacy and security center"
        description="How TrustFind collects, uses, protects, and limits access to account data, report photos, private claim evidence, and approximate locations."
        actions={
          <Link className="btn secondary" to="/settings">
            <UserCheck size={16} aria-hidden="true" />
            Manage your account
          </Link>
        }
      />

      <div className="info-layout">
        <div className="info-body">
          <section className="section-panel" id="overview" aria-labelledby="overview-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <ShieldCheck size={19} />
              </span>
              <div>
                <h2 id="overview-title">Privacy by default</h2>
                <p>A practical summary of what this deployment collects and why.</p>
              </div>
            </div>
            <p className="mt-16">
              TrustFind exists to return lost items — not to publish personal information. The
              service is designed around a few limits:
            </p>
            <ul className="trust-list">
              <li>
                <strong>Public reports are minimal.</strong> Public pages show item details and
                approximate places, not phone numbers or email addresses.
              </li>
              <li>
                <strong>Claim answers stay private.</strong> Verification questions and evidence are
                visible only to the claimant and authorized reviewers.
              </li>
              <li>
                <strong>Locations are approximate.</strong> Map coordinates are rounded and live
                location is never collected.
              </li>
              <li>
                <strong>AI is advisory.</strong> Similarity scores and fraud signals support human
                review; they do not decide ownership or automatically ban accounts.
              </li>
              <li>
                <strong>No advertising trackers.</strong> TrustFind does not embed third-party
                advertising or analytics scripts in these pages.
              </li>
            </ul>
            <div className="add-note mt-16">
              <LockKeyhole size={17} aria-hidden="true" />
              <span>
                This page describes the reference TrustFind application. The organization operating a
                deployment may add its own policy, retention schedule, and contact route. Those
                operator-specific details are not invented here.
              </span>
            </div>
          </section>

          <section className="section-panel" id="account" aria-labelledby="account-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Fingerprint size={19} />
              </span>
              <div>
                <h2 id="account-title">Account data</h2>
                <p>What is stored when you register.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                <strong>Identity and contact:</strong> full name, email address, optional phone
                number, and preferred language.
              </li>
              <li>
                <strong>Credentials:</strong> your password is hashed with bcrypt. TrustFind never
                stores the plain password and never displays it back to you.
              </li>
              <li>
                <strong>Preferences:</strong> notification choices, privacy toggles for hiding email
                or phone from authorized organization views, and theme choice stored in this browser.
              </li>
              <li>
                <strong>Session:</strong> a signed authentication token is kept in your browser&apos;s
                local storage and sent with API requests. Signing out removes it from this browser.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="reports" aria-labelledby="reports-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <FileImage size={19} />
              </span>
              <div>
                <h2 id="reports-title">Reports, photos, and private notes</h2>
                <p>What other people can see — and what they cannot.</p>
              </div>
            </div>
            <p className="mt-16">
              A published report includes the item title, category, description, incident date,
              approximate location, status, and report ID. Photos attached to a report may be shown
              on public item pages and in match suggestions.
            </p>
            <ul className="trust-list">
              <li>
                <strong>Private verification notes</strong> are returned only to the reporter and
                authorized reviewers. They are not included in public listings or match cards shown
                to other members.
              </li>
              <li>
                <strong>Reporter identity</strong> is masked in public responses. Full name and
                contact details are only exposed to authorized roles.
              </li>
              <li>
                <strong>Coordinates</strong> are rounded before being returned to clients. Textual
                location names should describe a public area, not a home address.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="storage" aria-labelledby="storage-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <ServerCog size={19} />
              </span>
              <div>
                <h2 id="storage-title">Storage and access</h2>
                <p>Private buckets, short-lived URLs, and validation.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                <strong>Private by default:</strong> uploads are not served from a public bucket. The
                API issues signed, time-limited links; the default lifetime is five minutes and can
                be shortened by the operator.
              </li>
              <li>
                <strong>IBM Cloud Object Storage:</strong> when configured, files are stored in a
                private bucket and accessed through IBM signed URLs.
              </li>
              <li>
                <strong>Local development:</strong> when cloud credentials are unavailable, the
                documented local storage driver keeps files on the API host and still requires a
                valid signed token to download them.
              </li>
              <li>
                <strong>Upload checking:</strong> file type is verified from the file content, not
                just the browser-supplied name, and size is limited before storage.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="claims" aria-labelledby="claims-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <LockKeyhole size={19} />
              </span>
              <div>
                <h2 id="claims-title">Claims and evidence</h2>
                <p>Private answers, reviewer access, and honest limits.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                Claim answers and evidence are not shown on public item pages, in match suggestions,
                or to other claimants.
              </li>
              <li>
                Authorized moderators and administrators can review a claim to compare it with the
                report. Review actions and notes are recorded.
              </li>
              <li>
                A verified email or one-time code proves control of an inbox or number — it is never
                treated as proof of item ownership.
              </li>
              <li>
                Claims can be marked needs info, approved, rejected, disputed, or withdrawn. A
                rejection does not automatically accuse you of fraud.
              </li>
            </ul>
            <div className="info-actions">
              <Link className="btn ghost" to="/help#claims">
                How claim review works
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="section-panel" id="messages" aria-labelledby="messages-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <MessageSquareText size={19} />
              </span>
              <div>
                <h2 id="messages-title">Private messages</h2>
                <p>Contact stays inside TrustFind.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                Contact threads are visible to the two participants. Email addresses and phone
                numbers are not automatically shared.
              </li>
              <li>
                Moderators and administrators with review permissions can access a thread for safety
                and abuse investigations. They cannot post as a participant.
              </li>
              <li>
                Messages are stored so both sides can continue the conversation and so misuse can be
                reviewed. Do not send passwords, one-time codes, payment details, or private
                addresses.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="map" aria-labelledby="map-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <MapPin size={19} />
              </span>
              <div>
                <h2 id="map-title">Map and location</h2>
                <p>Approximate discovery, never live tracking.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                Map pins use rounded public coordinates supplied with a report. They are not live
                device locations and TrustFind does not request background location access.
              </li>
              <li>
                Reports without coordinates remain available in the text Browse list, which is also
                the accessible alternative to the map.
              </li>
              <li>
                Avoid entering a home address. Use a landmark, building, or public area instead.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="otp" aria-labelledby="otp-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <KeyRound size={19} />
              </span>
              <div>
                <h2 id="otp-title">Email and one-time codes</h2>
                <p>Verification proves inbox or phone control, not ownership.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                Six-digit codes are stored as hashes with an expiry time and an attempt limit. They
                can be used once.
              </li>
              <li>
                A code is never shown on public pages. When email delivery is not configured in local
                development, the API prints the code to the server console as documented developer
                behavior.
              </li>
              <li>
                Verifying an email address or phone number confirms access to that inbox or number.
                It does not prove that you own a lost item; a moderator still reviews the claim.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="flags" aria-labelledby="flags-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Flag size={19} />
              </span>
              <div>
                <h2 id="flags-title">Flags and moderation</h2>
                <p>Signals go to people. They do not auto-convict.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                Duplicate and fraud signals are advisory. They are queued for human review and never
                permanently ban an account on their own.
              </li>
              <li>
                Moderators can change report status, review claims, and restrict accounts for abuse.
                Actions are written to an audit log.
              </li>
              <li>
                If you believe a flag is wrong, contact your organization moderator with context. You
                can also check the item page and your claim status.
              </li>
            </ul>
          </section>

          <section className="section-panel" id="security" aria-labelledby="security-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <ShieldCheck size={19} />
              </span>
              <div>
                <h2 id="security-title">Security controls</h2>
                <p>Layered safeguards, with honest limitations.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>Passwords are hashed with bcrypt and authentication uses signed, expiring tokens.</li>
              <li>API routes check authentication and role permissions; ownership checks protect private notes and claim evidence.</li>
              <li>Uploads use content sniffing and size limits; download links are signed and short-lived.</li>
              <li>Rate limits reduce brute-force and abuse attempts on sensitive endpoints.</li>
              <li>Administrative actions are written to the audit log for accountability.</li>
            </ul>
            <p>
              No service can promise perfect security. If you find a vulnerability, report it to the
              operator or organization moderator rather than testing it against other people&apos;s
              data.
            </p>
          </section>

          <section className="section-panel" id="deletion" aria-labelledby="deletion-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Trash2 size={19} />
              </span>
              <div>
                <h2 id="deletion-title">Your controls and account deletion</h2>
                <p>What you can change, and what deletion does.</p>
              </div>
            </div>
            <ul className="trust-list mt-16">
              <li>
                In <Link to="/settings">Account settings</Link> you can update your name, phone,
                language, notification preferences, privacy toggles, and password.
              </li>
              <li>
                Account deletion deactivates the account and strips the email and phone from the user
                record. You must confirm with your current password.
              </li>
              <li>
                Existing reports, claims, messages, and audit records may be retained for safety and
                record-keeping, without your private contact details. The operator can explain its
                retention schedule.
              </li>
              <li>
                Signing out removes the session token from this browser. To invalidate access on a
                lost device, change your password and contact a moderator.
              </li>
            </ul>
            <div className="info-actions">
              <Link className="btn" to="/settings">
                <Trash2 size={15} aria-hidden="true" />
                Open account settings
              </Link>
            </div>
          </section>

          <section className="section-panel" id="terms" aria-labelledby="terms-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <Scale size={19} />
              </span>
              <div>
                <h2 id="terms-title">Terms of use</h2>
                <p>Plain-language rules for using this deployment.</p>
              </div>
            </div>
            <p className="mt-16">
              By using TrustFind, you agree to use it honestly and lawfully. These terms describe the
              project&apos;s expectations; the organization operating a deployment may add its own
              policies and jurisdiction-specific terms.
            </p>
            <ul className="trust-list">
              <li>
                <strong>Report accurately.</strong> Post items you actually lost or found, with photos
                you have the right to share.
              </li>
              <li>
                <strong>Do not claim what is not yours.</strong> Submitting a false claim, stolen
                evidence, or someone else&apos;s photos is misuse.
              </li>
              <li>
                <strong>Respect private data.</strong> Do not attempt to access another person&apos;s
                claim answers, contact details, messages, or account; do not scrape or attack the
                service.
              </li>
              <li>
                <strong>No guaranteed recovery.</strong> Matching, claims, and moderation are best
                efforts. TrustFind does not promise that an item will be returned.
              </li>
              <li>
                <strong>Moderation is human.</strong> A flag alone does not ban an account.
                Moderators may act on confirmed abuse and record their actions.
              </li>
              <li>
                <strong>Content you upload</strong> remains yours; you allow TrustFind to store and
                display it as needed to operate reports, matches, claims, and recovery records.
              </li>
            </ul>
            <div className="map-privacy">
              <FileText size={16} aria-hidden="true" />
              <span>
                This is an honest project-level notice, not legal advice. Operators should review it
                against their own obligations before a public launch.
              </span>
            </div>
          </section>

          <section className="section-panel" id="contact" aria-labelledby="contact-title">
            <div className="form-section-head">
              <span className="icon-tile" aria-hidden="true">
                <LifeBuoy size={19} />
              </span>
              <div>
                <h2 id="contact-title">Privacy questions</h2>
                <p>Who to ask about data in this deployment.</p>
              </div>
            </div>
            <p className="mt-16">
              This reference deployment does not hardcode a privacy email address. For a campus or
              workplace deployment, contact your organization moderator. For a self-hosted instance,
              contact the operator who configured the server. The{' '}
              <Link to="/help#contact">help centre</Link> explains these routes without inventing a
              contact that does not exist.
            </p>
            <div className="info-actions">
              <Link className="btn" to="/help#contact">
                <LifeBuoy size={15} aria-hidden="true" />
                Contact guidance
              </Link>
              <Link className="btn ghost" to="/privacy#overview">
                <EyeOff size={15} aria-hidden="true" />
                Back to overview
              </Link>
            </div>
          </section>
        </div>

        <aside className="info-aside">
          <nav className="info-nav" aria-label="Privacy sections">
            <h2>On this page</h2>
            {NAV.map(([id, label]) => (
              <a href={`#${id}`} key={id}>
                <span>{label}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            ))}
          </nav>
          <div className="info-card">
            <h2>Short version</h2>
            <p>
              Public pages show items, not contact details. Claims and evidence are private. Signed
              links expire. AI never decides ownership.
            </p>
            <Link className="btn sm ghost" to="/help#matching">
              <Database size={15} aria-hidden="true" />
              How AI is used
            </Link>
          </div>
          <div className="info-card">
            <h2>Your account</h2>
            <p>Update security, notification preferences, and deletion controls in one place.</p>
            <Link className="btn sm" to="/settings">
              Open settings
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
