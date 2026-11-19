import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Camera,
  ImagePlus,
  Lock,
  MapPin,
  PackageSearch,
  QrCode,
  Sparkles,
  X
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { Breadcrumbs, Field, PageHeader } from '../components/ui';

const CATEGORIES = [
  ['electronics', 'Electronics'],
  ['wallet', 'Wallet or purse'],
  ['id-card', 'ID card or licence'],
  ['keys', 'Keys'],
  ['bag', 'Bag or backpack'],
  ['clothing', 'Clothing'],
  ['jewelry', 'Jewellery or watch'],
  ['documents', 'Documents or books'],
  ['pet', 'Pet'],
  ['other', 'Other']
];

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const FIELD_IDS = {
  title: 'report-title',
  category: 'report-category',
  description: 'report-description',
  incidentDate: 'report-date',
  locationName: 'report-location',
  latitude: 'report-latitude',
  longitude: 'report-longitude'
};

function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function emptyValues() {
  return {
    title: '',
    category: 'other',
    description: '',
    color: '',
    distinguishingFeatures: '',
    privateVerificationNotes: '',
    incidentDate: today(),
    locationName: '',
    latitude: '',
    longitude: '',
    organizationId: ''
  };
}

function guessCategory(title) {
  const text = String(title || '').toLowerCase();
  if (/\b(wallet|purse)\b/.test(text)) return 'wallet';
  if (/\b(phone|iphone|laptop|tablet|earbud|headphone|camera|charger|powerbank)\b/.test(text)) {
    return 'electronics';
  }
  if (/\b(key|keys)\b/.test(text)) return 'keys';
  if (/\b(bag|backpack|rucksack|handbag)\b/.test(text)) return 'bag';
  if (/\b(passport|licence|license|id card|aadhaar)\b/.test(text)) return 'id-card';
  if (/\b(dog|cat|pet)\b/.test(text)) return 'pet';
  if (/\b(watch|ring|necklace|bracelet)\b/.test(text)) return 'jewelry';
  if (/\b(shirt|jacket|hoodie|coat|scarf)\b/.test(text)) return 'clothing';
  if (/\b(book|notebook|document|file)\b/.test(text)) return 'documents';
  return 'other';
}

function validate(values) {
  const errors = {};
  if (values.title.trim().length < 4) {
    errors.title = 'Add a short title of at least 4 characters.';
  }
  if (!CATEGORIES.some(([key]) => key === values.category)) {
    errors.category = 'Choose a category.';
  }
  if (values.description.trim().length < 20) {
    errors.description = 'Describe the item in at least 20 characters so others can help identify it.';
  }
  if (!values.incidentDate) {
    errors.incidentDate = 'Choose the date you lost or found the item.';
  } else if (values.incidentDate > today()) {
    errors.incidentDate = 'The date cannot be in the future.';
  }
  if (!values.locationName.trim()) {
    errors.locationName = 'Add an approximate place. Do not use a private home address.';
  }
  if (values.latitude !== '') {
    const latitude = Number(values.latitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      errors.latitude = 'Latitude must be a number between -90 and 90.';
    }
  }
  if (values.longitude !== '') {
    const longitude = Number(values.longitude);
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      errors.longitude = 'Longitude must be a number between -180 and 180.';
    }
  }
  return errors;
}

export default function ReportForm({ type }) {
  const isLost = type === 'lost';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { push } = useToast();
  const [values, setValues] = useState(emptyValues);
  const [orgs, setOrgs] = useState([]);
  const [orgError, setOrgError] = useState('');
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [fromQr, setFromQr] = useState(false);
  const previewUrls = useRef(new Set());

  useEffect(() => {
    api('/organizations')
      .then((data) => setOrgs(data.organizations || []))
      .catch((err) => setOrgError(err.message));

    const qrTitle = (searchParams.get('title') || '').trim().slice(0, 160);
    if (!isLost && searchParams.get('qr') === '1' && qrTitle.length >= 4) {
      setValues((current) => ({
        ...current,
        title: qrTitle,
        category: guessCategory(qrTitle),
        description: `This item was found with a TrustFind QR label reading "${qrTitle}". I found it at `
      }));
      setFromQr(true);
    }

    const raw = sessionStorage.getItem('tf_draft');
    if (!raw) return;
    sessionStorage.removeItem('tf_draft');
    try {
      const draft = JSON.parse(raw);
      setValues((current) => ({
        ...current,
        title: draft.title || current.title,
        category: CATEGORIES.some(([key]) => key === draft.category)
          ? draft.category
          : current.category,
        description: draft.description || current.description,
        color: draft.color || current.color,
        distinguishingFeatures: draft.distinguishingFeatures || current.distinguishingFeatures,
        incidentDate: String(draft.incidentDate || '').slice(0, 10) || current.incidentDate,
        locationName: draft.locationName || current.locationName
      }));
      setPrefilled(true);
    } catch {
      // An unreadable draft is ignored; the form starts blank.
    }
  }, [isLost, searchParams]);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    []
  );

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: '' } : current));
  }

  function addPhotos(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = '';
    if (!incoming.length) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setPhotoError(`You can attach up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const messages = [];
    const accepted = [];
    for (const file of incoming.slice(0, remaining)) {
      if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
        messages.push(`${file.name} is not a JPEG, PNG, WebP, or GIF image.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        messages.push(`${file.name} is larger than 8 MB.`);
        continue;
      }
      accepted.push(file);
    }
    if (incoming.length > remaining) {
      messages.push(`Only ${MAX_PHOTOS} photos can be attached; extra files were ignored.`);
    }
    const next = accepted.map((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.current.add(url);
      return { file, url, name: file.name };
    });
    setPhotos((current) => [...current, ...next]);
    setPhotoError(messages.join(' '));
  }

  function removePhoto(url) {
    URL.revokeObjectURL(url);
    previewUrls.current.delete(url);
    setPhotos((current) => current.filter((photo) => photo.url !== url));
    setPhotoError('');
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const first = Object.keys(FIELD_IDS).find((field) => nextErrors[field]);
      if (first) document.getElementById(FIELD_IDS[first])?.focus();
      return;
    }
    setLoading(true);
    const body = new FormData();
    body.set('reportType', type);
    Object.entries(values).forEach(([key, value]) => body.set(key, value));
    photos.forEach((photo) => body.append('photos', photo.file));
    try {
      const data = await api('/reports', { method: 'POST', form: body });
      push(`Your ${type} report was published.`);
      navigate(`/items/${data.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const headline = isLost ? 'Report a lost item' : 'Report a found item';

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current={isLost ? 'Report lost' : 'Report found'}
      />
      <PageHeader
        eyebrow={isLost ? 'Lost report' : 'Found report'}
        title={headline}
        description={
          isLost
            ? 'Share what went missing and where. Matching runs against found reports so the community can spot a possible return.'
            : 'Record an item you found without exposing private details. The owner will need to prove ownership through a moderated claim.'
        }
      />

      {fromQr && (
        <div className="add-note mb-16">
          <QrCode size={16} aria-hidden="true" />
          <span>
            Prefilled from a scanned QR label. Add the place and date you found the item, check
            the category, then publish. The label&apos;s private owner notes stay hidden.
          </span>
        </div>
      )}

      {prefilled && (
        <div className="add-note mb-16">
          <Sparkles size={16} aria-hidden="true" />
          <span>
            Some fields were pre-filled from the assistant. Check every detail, especially the
            category and date, before publishing.
          </span>
        </div>
      )}

      {error && (
        <div className="banner error mb-16" role="alert">
          {error}
        </div>
      )}

      <form className="stack" onSubmit={onSubmit} noValidate>
        <section className="form-section" aria-labelledby="report-item-heading">
          <div className="form-section-head">
            <span className="icon-tile" aria-hidden="true">
              <PackageSearch size={18} />
            </span>
            <div>
              <h2 id="report-item-heading">Item details</h2>
              <p>Describe the item the way a stranger would recognise it in public.</p>
            </div>
          </div>
          <div className="form-grid">
            <Field
              className="span-2"
              label="Title"
              htmlFor={FIELD_IDS.title}
              hint={`${values.title.length}/160 characters`}
              error={errors.title}
            >
              <input
                id={FIELD_IDS.title}
                value={values.title}
                maxLength={160}
                placeholder={isLost ? 'e.g. Black leather wallet with a silver clasp' : 'e.g. Blue water bottle with stickers'}
                onChange={(event) => update('title', event.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? `${FIELD_IDS.title}-error` : `${FIELD_IDS.title}-hint`}
              />
            </Field>
            <Field label="Category" htmlFor={FIELD_IDS.category} error={errors.category}>
              <select
                id={FIELD_IDS.category}
                value={values.category}
                onChange={(event) => update('category', event.target.value)}
                aria-invalid={Boolean(errors.category)}
              >
                {CATEGORIES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Main colour" htmlFor="report-color" hint="Optional, e.g. black and silver.">
              <input
                id="report-color"
                value={values.color}
                maxLength={48}
                onChange={(event) => update('color', event.target.value)}
              />
            </Field>
            <Field
              className="span-2"
              label="Public description"
              htmlFor={FIELD_IDS.description}
              hint="Visible to everyone. Keep serial numbers and unique proof in the private notes below."
              error={errors.description}
            >
              <textarea
                id={FIELD_IDS.description}
                value={values.description}
                maxLength={4000}
                rows={5}
                placeholder="Where it was last seen, what it looks like, and anything a finder should check."
                onChange={(event) => update('description', event.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? `${FIELD_IDS.description}-error` : `${FIELD_IDS.description}-hint`
                }
              />
            </Field>
            <Field
              className="span-2"
              label="Visible distinguishing features"
              htmlFor="report-features"
              hint="Optional. Features that are safe to show publicly, such as a sticker or a scratch on the case."
            >
              <textarea
                id="report-features"
                value={values.distinguishingFeatures}
                maxLength={2000}
                rows={3}
                onChange={(event) => update('distinguishingFeatures', event.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="form-section" aria-labelledby="report-where-heading">
          <div className="form-section-head">
            <span className="icon-tile navy" aria-hidden="true">
              <CalendarDays size={18} />
            </span>
            <div>
              <h2 id="report-where-heading">Where and when</h2>
              <p>Use an approximate place, never a private home address.</p>
            </div>
          </div>
          <div className="form-grid">
            <Field
              label={isLost ? 'Date you lost it' : 'Date you found it'}
              htmlFor={FIELD_IDS.incidentDate}
              error={errors.incidentDate}
            >
              <input
                id={FIELD_IDS.incidentDate}
                type="date"
                max={today()}
                value={values.incidentDate}
                onChange={(event) => update('incidentDate', event.target.value)}
                aria-invalid={Boolean(errors.incidentDate)}
                aria-describedby={
                  errors.incidentDate ? `${FIELD_IDS.incidentDate}-error` : undefined
                }
              />
            </Field>
            <Field
              label="Approximate location"
              htmlFor={FIELD_IDS.locationName}
              error={errors.locationName}
            >
              <input
                id={FIELD_IDS.locationName}
                value={values.locationName}
                maxLength={160}
                placeholder="e.g. Central Library, second floor"
                onChange={(event) => update('locationName', event.target.value)}
                aria-invalid={Boolean(errors.locationName)}
                aria-describedby={
                  errors.locationName ? `${FIELD_IDS.locationName}-error` : undefined
                }
              />
            </Field>
            <Field
              label="Latitude"
              htmlFor={FIELD_IDS.latitude}
              hint="Optional. Rounded to about 110 m before it appears on the public map."
              error={errors.latitude}
            >
              <input
                id={FIELD_IDS.latitude}
                type="number"
                inputMode="decimal"
                step="0.0001"
                value={values.latitude}
                onChange={(event) => update('latitude', event.target.value)}
                aria-invalid={Boolean(errors.latitude)}
              />
            </Field>
            <Field
              label="Longitude"
              htmlFor={FIELD_IDS.longitude}
              hint="Optional, used only for the approximate map marker."
              error={errors.longitude}
            >
              <input
                id={FIELD_IDS.longitude}
                type="number"
                inputMode="decimal"
                step="0.0001"
                value={values.longitude}
                onChange={(event) => update('longitude', event.target.value)}
                aria-invalid={Boolean(errors.longitude)}
              />
            </Field>
          </div>
          <p className="form-note">
            <MapPin size={15} aria-hidden="true" />
            <span>
              Public reports show the place name you enter and an approximate map point. They never
              show your email, phone number, or full name.
            </span>
          </p>
        </section>

        <section className="form-section" aria-labelledby="report-photos-heading">
          <div className="form-section-head">
            <span className="icon-tile" aria-hidden="true">
              <Camera size={18} />
            </span>
            <div>
              <h2 id="report-photos-heading">Photos</h2>
              <p>Optional. Up to {MAX_PHOTOS} images, 8 MB each. JPEG, PNG, WebP, or GIF.</p>
            </div>
          </div>
          <Field
            label={`Photos (${photos.length} of ${MAX_PHOTOS})`}
            htmlFor="report-photos"
            hint="Avoid photos that reveal identity documents, home addresses, or private screens."
            error={photoError}
          >
            <input
              id="report-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={photos.length >= MAX_PHOTOS}
              onChange={addPhotos}
              aria-describedby={photoError ? 'report-photos-error' : 'report-photos-hint'}
            />
          </Field>
          {photos.length > 0 ? (
            <div className="photo-previews">
              {photos.map((photo, index) => (
                <div className="photo-preview" key={photo.url}>
                  <img src={photo.url} alt={`Selected photo ${index + 1}: ${photo.name}`} />
                  <button
                    type="button"
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => removePhoto(photo.url)}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="form-note">
              <ImagePlus size={15} aria-hidden="true" />
              <span>
                Photos help matching and give finders confidence. You can add them later from the
                report page if you are not ready yet.
              </span>
            </p>
          )}
        </section>

        <section className="form-section" aria-labelledby="report-private-heading">
          <div className="form-section-head">
            <span className="icon-tile amber" aria-hidden="true">
              <Lock size={18} />
            </span>
            <div>
              <h2 id="report-private-heading">Private verification notes</h2>
              <p>Only you and moderators can read this. It is never shown publicly.</p>
            </div>
          </div>
          <Field
            label="Proof details"
            htmlFor="report-private"
            hint={
              isLost
                ? 'Examples: serial number, engraving, hidden contents, a photo only you would recognise.'
                : 'Examples: where exactly you stored it after finding it or a detail you noticed before handover.'
            }
          >
            <textarea
              id="report-private"
              value={values.privateVerificationNotes}
              maxLength={2000}
              rows={4}
              placeholder="Add details that only the true owner or finder would know."
              onChange={(event) => update('privateVerificationNotes', event.target.value)}
            />
          </Field>
          <p className="private-note">
            <Lock size={15} aria-hidden="true" />
            <span>
              Private notes are treated as evidence, not proof. A moderator reviews claims and can
              ask for more information before arranging a return.
            </span>
          </p>
        </section>

        <section className="form-section" aria-labelledby="report-org-heading">
          <div className="form-section-head">
            <span className="icon-tile navy" aria-hidden="true">
              <Building2 size={18} />
            </span>
            <div>
              <h2 id="report-org-heading">Organization workspace</h2>
              <p>Optional. Use this if a library, campus desk, or office is handling the item.</p>
            </div>
          </div>
          <Field
            label="Organization"
            htmlFor="report-organization"
            hint="Leave as none for a personal report."
            error={orgError}
          >
            <select
              id="report-organization"
              value={values.organizationId}
              onChange={(event) => update('organizationId', event.target.value)}
            >
              <option value="">None</option>
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                  {org.city ? ` — ${org.city}` : ''}
                </option>
              ))}
            </select>
          </Field>
        </section>

        <div className="form-actions">
          <Link className="btn ghost" to="/dashboard">
            Cancel
          </Link>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? 'Publishing…' : isLost ? 'Publish lost report' : 'Publish found report'}
          </button>
        </div>
      </form>
    </>
  );
}
