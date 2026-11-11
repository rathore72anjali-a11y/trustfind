import { Link } from 'react-router-dom';

export default function Logo({ to = '/', light = false, showWord = true, className = '' }) {
  return (
    <Link
      to={to}
      className={`brand ${light ? 'brand-light' : ''} ${className}`.trim()}
      aria-label="TrustFind home"
    >
      <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect className="brand-mark-bg" x="0.5" y="0.5" width="39" height="39" rx="11" />
        <circle cx="18" cy="17" r="7.2" fill="none" stroke="#ffffff" strokeWidth="2.6" />
        <path d="M23.4 22.4 30.6 29.6" stroke="#2cc4b7" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="18" cy="17" r="2.1" fill="#2cc4b7" />
      </svg>
      {showWord && (
        <span className="brand-word">
          Trust<em>Find</em>
        </span>
      )}
    </Link>
  );
}
