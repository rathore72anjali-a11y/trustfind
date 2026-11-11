import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronRight,
  ImageOff,
  Inbox
} from 'lucide-react';

const STATUS_TONES = {
  reported: 'blue',
  potential_match: 'teal',
  claim_submitted: 'amber',
  under_review: 'amber',
  return_arranged: 'teal',
  recovered: 'green',
  closed: 'neutral',
  submitted: 'blue',
  needs_info: 'amber',
  approved: 'green',
  rejected: 'red',
  disputed: 'red',
  withdrawn: 'neutral',
  suggested: 'teal',
  accepted: 'green',
  open: 'amber',
  reviewed: 'blue',
  cleared: 'green',
  dismissed: 'neutral',
  confirmed: 'green',
  active: 'green',
  disabled: 'neutral',
  lost: 'lost',
  found: 'found'
};

export function Badge({ children, tone = 'neutral', className = '', icon: Icon }) {
  return (
    <span className={`badge ${tone} ${className}`.trim()}>
      {Icon && <Icon size={12} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const value = String(status || 'unknown');
  return (
    <Badge tone={STATUS_TONES[value] || 'neutral'}>{value.replaceAll('_', ' ')}</Badge>
  );
}

export function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p className="lede">{description}</p>}
        {children}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function Breadcrumbs({ items = [], current }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {items.map((item) => (
        <span key={item.to} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Link to={item.to}>{item.label}</Link>
          <ChevronRight size={13} aria-hidden="true" />
        </span>
      ))}
      {current && <span aria-current="page">{current}</span>}
    </nav>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, children }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={25} strokeWidth={1.8} />
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action}
      {children}
    </div>
  );
}

export function Spinner({ label = 'Loading', large = false, block = true }) {
  const spinner = (
    <span className={`spinner ${large ? 'lg' : ''}`.trim()} role="status" aria-label={label} />
  );
  if (!block) return spinner;
  return (
    <div className="loading-state">
      {spinner}
      <span>{label}</span>
    </div>
  );
}

export function Skeleton({ className = '', style, ...rest }) {
  return <div className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" {...rest} />;
}

export function SkeletonCard() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <Skeleton className="skeleton-media" />
      <div className="skeleton-body">
        <Skeleton className="text title" />
        <Skeleton className="text" style={{ width: '82%' }} />
        <Skeleton className="text" style={{ width: '54%' }} />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6, className = 'browse-grid' }) {
  return (
    <div className={className} aria-label="Loading items" role="status">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  );
}

export function Avatar({ name = '', size = '' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <span className={`avatar ${size}`.trim()} aria-hidden="true">
      {initials || 'TF'}
    </span>
  );
}

export function Field({ label, htmlFor, hint, error, children, className = '' }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="field-error" id={htmlFor ? `${htmlFor}-error` : undefined} role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={htmlFor ? `${htmlFor}-hint` : undefined}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function SafeImage({ src, alt, className = '', ...rest }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`image-placeholder ${className}`.trim()} role="img" aria-label={alt || 'Image unavailable'}>
        <ImageOff size={22} aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
      {...rest}
    />
  );
}
