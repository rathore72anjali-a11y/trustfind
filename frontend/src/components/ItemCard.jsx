import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Handshake, MapPin, PackageSearch } from 'lucide-react';
import { Badge, SafeImage, StatusBadge } from './ui';

function categoryLabel(category) {
  return String(category || '').replaceAll('-', ' ');
}

function formatDate(value) {
  return String(value || '').slice(0, 10);
}

export default function ItemCard({ item, showStatus = true }) {
  const hasImage = Boolean(item.images?.length);
  return (
    <Link className="card item-card lift" to={`/items/${item.id}`}>
      <div className="item-media">
        <SafeImage
          src={item.images?.[0]?.url}
          alt={hasImage ? `Reported photo of ${item.title}` : `No photo available for ${item.title}`}
        />
        <Badge tone={item.type} icon={item.type === 'lost' ? PackageSearch : Handshake}>
          {item.type}
        </Badge>
        {item.isDemo && (
          <Badge tone="demo" className="demo-badge">
            Demo
          </Badge>
        )}
      </div>
      <div className="item-body">
        <div className="item-meta">
          <span>{categoryLabel(item.category)}</span>
          {showStatus && (
            <>
              <span aria-hidden="true">·</span>
              <StatusBadge status={item.status} />
            </>
          )}
        </div>
        <h3>{item.title}</h3>
        <div className="item-meta">
          <MapPin size={13} aria-hidden="true" />
          {item.locationName}
        </div>
        <div className="item-footer">
          <span className="inline-actions">
            <CalendarDays size={12} aria-hidden="true" />
            {formatDate(item.incidentDate) || 'Date not set'}
          </span>
          <span className="view-details">
            View details
            <ChevronRight size={13} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
