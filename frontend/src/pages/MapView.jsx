import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Layers, MapPin, MapPinned, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { Breadcrumbs, EmptyState, PageHeader, Skeleton } from '../components/ui';

const DEFAULT_CENTER = [22.7196, 75.8577];

export default function MapView() {
  const [points, setPoints] = useState([]);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api('/reports/map')
      .then((data) => setPoints(data.points || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load, attempt]);

  const counts = useMemo(
    () => ({
      lost: points.filter((point) => point.type === 'lost').length,
      found: points.filter((point) => point.type === 'found').length
    }),
    [points]
  );

  const visible = useMemo(
    () => (filter === 'all' ? points : points.filter((point) => point.type === filter)),
    [points, filter]
  );

  const center = useMemo(() => {
    if (!points.length) return DEFAULT_CENTER;
    const total = points.reduce(
      (acc, point) => ({ lat: acc.lat + Number(point.latitude), lng: acc.lng + Number(point.longitude) }),
      { lat: 0, lng: 0 }
    );
    return [total.lat / points.length, total.lng / points.length];
  }, [points]);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Browse', to: '/browse' }]} current="Map" />
      <PageHeader
        eyebrow="Discover nearby"
        title="Approximate map discovery"
        description="Explore public approximate locations for lost and found reports. Markers are rounded and never show home addresses or live locations."
        actions={
          <Link className="btn secondary" to="/browse">
            <Layers size={16} aria-hidden="true" />
            Browse as a list
          </Link>
        }
      />

      <div className="map-toolbar">
        <div className="segmented" role="group" aria-label="Filter map markers by report type">
          {[
            ['all', `All (${points.length})`],
            ['lost', `Lost (${counts.lost})`],
            ['found', `Found (${counts.found})`]
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={filter === value ? 'active' : ''}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="map-meta">
          <MapPin size={15} aria-hidden="true" />
          <span>
            Showing <strong>{visible.length}</strong> approximate {visible.length === 1 ? 'marker' : 'markers'}
          </span>
        </div>
      </div>

      {error && (
        <div className="banner error mb-16" role="alert">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="btn sm subtle" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
      )}

      {loading && (
        <div className="map-shell" aria-busy="true" aria-label="Loading approximate map">
          <Skeleton style={{ height: 520, borderRadius: 0 }} />
        </div>
      )}

      {!loading && !error && points.length === 0 && (
        <EmptyState
          icon={MapPinned}
          title="No mapped reports yet"
          description="Reports appear here once someone adds an approximate place and coordinate. You can still browse or post the first report."
          action={
            <div className="btn-row">
              <Link className="btn" to="/report/lost">
                Report a lost item
              </Link>
              <Link className="btn ghost" to="/report/found">
                Report a found item
              </Link>
            </div>
          }
        />
      )}

      {!loading && !error && visible.length > 0 && (
        <div
          className="map-shell"
          role="region"
          aria-label={`Map with ${visible.length} approximate report locations`}
        >
          <MapContainer center={center} zoom={12} scrollWheelZoom>
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {visible.map((point) => (
              <CircleMarker
                key={point.id}
                center={[Number(point.latitude), Number(point.longitude)]}
                radius={10}
                pathOptions={{
                  color: point.type === 'lost' ? '#b42318' : '#0e7c7b',
                  fillColor: point.type === 'lost' ? '#d9534f' : '#149e9b',
                  fillOpacity: 0.55,
                  weight: 2
                }}
              >
                <Popup>
                  <strong>{point.title}</strong>
                  <br />
                  <span style={{ textTransform: 'capitalize' }}>{point.type}</span> · {point.locationName}
                  <br />
                  <Link to={`/items/${point.id}`}>View report</Link>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      )}

      {!loading && !error && visible.length === 0 && points.length > 0 && (
        <div className="map-empty">
          <MapPinned size={26} aria-hidden="true" />
          <h2>No {filter} markers</h2>
          <p>There are no {filter} reports with public coordinates yet. Switch the filter or browse all reports.</p>
          <div className="btn-row">
            <button type="button" className="btn ghost" onClick={() => setFilter('all')}>
              Show all markers
            </button>
            <Link className="btn subtle" to="/browse">
              Browse reports
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && points.length > 0 && (
        <>
          <div className="map-legend" aria-label="Map legend">
            <span>
              <span className="legend-dot lost" aria-hidden="true" /> Lost reports ({counts.lost})
            </span>
            <span>
              <span className="legend-dot found" aria-hidden="true" /> Found reports ({counts.found})
            </span>
          </div>
          <p className="map-privacy">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Coordinates are rounded to an approximate public area. TrustFind never shows live
              location, home addresses, or private contact details on the map. Use the{' '}
              <Link to="/browse">accessible list view</Link> if the map is difficult to use.
            </span>
          </p>
        </>
      )}
    </>
  );
}
