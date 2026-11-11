import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellOff,
  CheckCheck,
  ClipboardCheck,
  MessageSquare,
  PackageCheck,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  PageHeader,
  Skeleton
} from '../components/ui';

const TYPE_META = {
  match: { label: 'Match', icon: Sparkles },
  claim: { label: 'Claim', icon: ClipboardCheck },
  message: { label: 'Message', icon: MessageSquare },
  recovery: { label: 'Recovery', icon: PackageCheck },
  admin: { label: 'Safety review', icon: ShieldAlert }
};

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function NotificationSkeleton() {
  return (
    <div className="notification-list" aria-hidden="true">
      {[0, 1, 2].map((key) => (
        <div className="notification-item" key={key}>
          <Skeleton style={{ width: 38, height: 38, borderRadius: 10, flex: 'none' }} />
          <div className="notification-copy">
            <Skeleton className="text title" style={{ width: '42%', marginBottom: 8 }} />
            <Skeleton className="text" style={{ width: '88%', marginBottom: 6 }} />
            <Skeleton className="text" style={{ width: '30%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Notifications() {
  const { push } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api('/notifications')
      .then((data) => {
        if (active) setItems(data.notifications || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const unread = items.filter((item) => !item.isRead);
  const counts = { all: items.length, unread: unread.length };
  const visible = useMemo(
    () => (filter === 'unread' ? items.filter((item) => !item.isRead) : items),
    [filter, items]
  );

  function announceChange() {
    window.dispatchEvent(new Event('tf:notifications-changed'));
  }

  async function markRead(id, { quiet = false } = {}) {
    setBusyId(id);
    setError('');
    try {
      await api(`/notifications/${id}/read`, { method: 'POST', body: {} });
      setItems((current) => current.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
      announceChange();
      if (!quiet) push('Notification marked as read.');
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    setError('');
    try {
      await api('/notifications/read-all', { method: 'POST', body: {} });
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      announceChange();
      push('All notifications marked as read.');
    } catch (err) {
      setError(err.message);
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="Notifications"
      />
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Updates about possible matches, claims, private messages, and recovery steps. We never include private verification answers in these alerts."
        actions={
          <button
            type="button"
            className="btn ghost"
            onClick={markAllRead}
            disabled={!unread.length || markingAll}
          >
            <CheckCheck size={15} aria-hidden="true" />
            {markingAll ? 'Marking…' : 'Mark all read'}
          </button>
        }
      />

      {error && (
        <div className="banner error mb-16" role="alert">
          {error}
          <button
            type="button"
            className="link-btn"
            onClick={() => setReloadKey((key) => key + 1)}
            style={{ marginLeft: 10 }}
          >
            Try again
          </button>
        </div>
      )}

      <div className="result-summary">
        <div className="segmented" role="group" aria-label="Filter notifications">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All ({counts.all})
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'active' : ''}
            aria-pressed={filter === 'unread'}
            onClick={() => setFilter('unread')}
          >
            Unread ({counts.unread})
          </button>
        </div>
        <span className="inline-actions">
          <Bell size={14} aria-hidden="true" />
          <span>
            {counts.unread
              ? `${counts.unread} unread ${counts.unread === 1 ? 'update' : 'updates'}`
              : 'You are all caught up'}
          </span>
        </span>
      </div>

      {loading ? (
        <NotificationSkeleton />
      ) : !items.length ? (
        error ? null : (
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="We will let you know when a possible match, claim update, or private message arrives."
            action={
              <Link className="btn" to="/browse">
                Browse reports
              </Link>
            }
          />
        )
      ) : !visible.length ? (
        <EmptyState
          icon={CheckCheck}
          title="No unread notifications"
          description="Everything has been read. Switch back to All to review older updates."
          action={
            <button type="button" className="btn ghost" onClick={() => setFilter('all')}>
              Show all notifications
            </button>
          }
        />
      ) : (
        <>
          <h2 className="sr-only">Notification list</h2>
          <div className="notification-list">
          {visible.map((item) => {
            const meta = TYPE_META[item.type] || { label: 'Update', icon: Bell };
            const Icon = meta.icon;
            return (
              <article
                className={`notification-item ${item.isRead ? '' : 'unread'}`.trim()}
                key={item.id}
              >
                <span className="notification-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div className="notification-copy">
                  <h3>
                    {item.title}
                    {!item.isRead && <span className="unread-dot" aria-label="Unread" role="img" />}
                  </h3>
                  {item.body && <p>{item.body}</p>}
                  <div className="notification-meta">
                    <span>{meta.label}</span>
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                    {item.isRead && <Badge tone="neutral">Read</Badge>}
                  </div>
                  <div className="notification-actions">
                    {item.link && (
                      <Link
                        className="btn sm"
                        to={item.link}
                        onClick={() => {
                          if (!item.isRead) markRead(item.id, { quiet: true });
                        }}
                      >
                        Open
                      </Link>
                    )}
                    {!item.isRead && (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => markRead(item.id)}
                        disabled={busyId === item.id}
                      >
                        {busyId === item.id ? 'Saving…' : 'Mark as read'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          </div>
        </>
      )}
    </>
  );
}
