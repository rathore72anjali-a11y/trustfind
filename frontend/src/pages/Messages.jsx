import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Inbox,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import {
  Breadcrumbs,
  EmptyState,
  PageHeader,
  Skeleton,
  StatusBadge
} from '../components/ui';

function formatDay(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function ChatSkeleton() {
  return (
    <div className="chat-messages" aria-label="Loading conversation" role="status">
      {[0, 1, 2, 3].map((key) => (
        <Skeleton
          key={key}
          style={{
            width: key % 2 ? '62%' : '44%',
            height: 62,
            borderRadius: 13,
            alignSelf: key % 2 ? 'flex-end' : 'flex-start'
          }}
        />
      ))}
    </div>
  );
}

export default function Messages() {
  const { push } = useToast();
  const [threads, setThreads] = useState([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [threadsError, setThreadsError] = useState('');
  const [threadsReload, setThreadsReload] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const messagesRef = useRef(null);

  const activeThread = threads.find((thread) => String(thread.id) === String(activeId));

  useEffect(() => {
    let active = true;
    setThreadsLoading(true);
    setThreadsError('');
    api('/messages/threads')
      .then((data) => {
        if (active) setThreads(data.threads || []);
      })
      .catch((err) => {
        if (active) setThreadsError(err.message);
      })
      .finally(() => {
        if (active) setThreadsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [threadsReload]);

  useEffect(() => {
    const container = messagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [detail]);

  async function openThread(id) {
    if (!id) return;
    setActiveId(id);
    setDetailLoading(true);
    setDetailError('');
    setSendError('');
    setDetail(null);
    try {
      const data = await api(`/messages/threads/${id}`);
      setDetail(data);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function send(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text || !activeId) return;
    setSending(true);
    setSendError('');
    try {
      await api(`/messages/threads/${activeId}`, { method: 'POST', body: { body: text } });
      setBody('');
      push('Message sent.');
      const data = await api(`/messages/threads/${activeId}`);
      setDetail(data);
      api('/messages/threads')
        .then((refreshed) => setThreads(refreshed.threads || []))
        .catch(() => {});
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  const noThreads = !threadsLoading && !threadsError && !threads.length;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Dashboard', to: '/dashboard' }
        ]}
        current="Messages"
      />
      <PageHeader
        eyebrow="Private contact"
        title="Messages"
        description="Conversations stay inside TrustFind. Phone numbers, email addresses, and private verification evidence are not shared automatically."
        actions={
          <Link className="btn ghost" to="/browse">
            Find a report
          </Link>
        }
      />

      {threadsError && (
        <div className="banner error mb-16" role="alert">
          {threadsError}
          <button
            type="button"
            className="link-btn"
            onClick={() => setThreadsReload((key) => key + 1)}
            style={{ marginLeft: 10 }}
          >
            Try again
          </button>
        </div>
      )}

      {noThreads ? (
        <EmptyState
          icon={MessageSquare}
          title="No conversations yet"
          description="When you contact a reporter about an item, the private conversation appears here."
          action={
            <Link className="btn" to="/browse">
              Browse reports
            </Link>
          }
        />
      ) : (
        <div className={`message-layout ${activeId ? 'has-active' : ''}`.trim()}>
          <aside className="thread-list" aria-label="Conversations">
            <div className="thread-list-head">
              <div>
                <span className="eyebrow">Conversations</span>
                <strong>{threads.length ? `${threads.length} total` : 'None yet'}</strong>
              </div>
              <Lock size={15} aria-hidden="true" />
            </div>
            {threadsLoading ? (
              <div className="thread-loading" aria-hidden="true">
                {[0, 1, 2].map((key) => (
                  <div className="thread-item" key={key}>
                    <Skeleton className="text title" style={{ width: '72%' }} />
                    <Skeleton className="text" style={{ width: '90%', marginTop: 6 }} />
                    <Skeleton className="text" style={{ width: '34%', marginTop: 6 }} />
                  </div>
                ))}
              </div>
            ) : threads.length ? (
              threads.map((thread) => (
                <button
                  type="button"
                  className={`thread-item ${String(thread.id) === String(activeId) ? 'active' : ''}`.trim()}
                  key={thread.id}
                  onClick={() => openThread(thread.id)}
                  aria-pressed={String(thread.id) === String(activeId)}
                >
                  <strong>{thread.title}</strong>
                  <span>
                    {thread.report_id ? `${thread.report_id} · ` : ''}
                    {thread.last_message || 'No messages yet'}
                  </span>
                  <time dateTime={thread.created_at}>
                    {formatDay(thread.created_at)}
                    {thread.status ? ` · ${String(thread.status).replaceAll('_', ' ')}` : ''}
                  </time>
                </button>
              ))
            ) : (
              <div className="thread-empty">
                <Inbox size={20} aria-hidden="true" />
                <p>No conversations match your account.</p>
              </div>
            )}
          </aside>

          <section className="chat-panel" aria-label="Conversation">
            {activeId ? (
              <>
                <div className="chat-head">
                  <div className="chat-head-main">
                    <button
                      type="button"
                      className="icon-btn chat-back"
                      onClick={() => {
                        setActiveId(null);
                        setDetail(null);
                        setDetailError('');
                      }}
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={17} aria-hidden="true" />
                    </button>
                    <div>
                      <strong>{activeThread?.title || 'Conversation'}</strong>
                      <span>
                        {activeThread?.report_id ? `Report ${activeThread.report_id}` : 'Private thread'}
                      </span>
                    </div>
                  </div>
                  {activeThread?.status && <StatusBadge status={activeThread.status} />}
                </div>

                {detailLoading ? (
                  <ChatSkeleton />
                ) : detailError ? (
                  <div className="chat-messages">
                    <div className="banner error" role="alert">
                      {detailError}
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => openThread(activeId)}
                        style={{ marginLeft: 10 }}
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="chat-messages" ref={messagesRef} aria-live="polite">
                    {detail?.messages?.length ? (
                      detail.messages.map((message) => (
                        <article
                          className={`chat-bubble ${message.mine ? 'mine' : ''}`.trim()}
                          key={message.id}
                        >
                          <strong>{message.mine ? 'You' : message.senderName}</strong>
                          <p>{message.body}</p>
                          <time dateTime={message.createdAt}>
                            {formatDay(message.createdAt)} · {formatTime(message.createdAt)}
                          </time>
                        </article>
                      ))
                    ) : (
                      <div className="chat-placeholder">
                        <MessageSquare size={22} aria-hidden="true" />
                        <p>No messages in this thread yet. Start with a short, factual note.</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="chat-composer">
                  {sendError && (
                    <p className="banner error mb-16" role="alert">
                      {sendError}
                    </p>
                  )}
                  <form onSubmit={send}>
                    <label className="sr-only" htmlFor="message-body">
                      Message
                    </label>
                    <textarea
                      id="message-body"
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
                      maxLength={2000}
                      placeholder="Write a private message…"
                      required
                    />
                    <button
                      type="submit"
                      className="btn"
                      disabled={!body.trim() || sending || detailLoading}
                    >
                      <Send size={15} aria-hidden="true" />
                      {sending ? 'Sending…' : 'Send'}
                    </button>
                  </form>
                  <p className="chat-footnote">
                    <ShieldCheck size={13} aria-hidden="true" />
                    Never share passwords, one-time codes, bank details, or payment information in a
                    message.
                  </p>
                </div>
              </>
            ) : (
              <div className="chat-placeholder">
                <span className="chat-placeholder-icon" aria-hidden="true">
                  <MessageSquare size={24} />
                </span>
                <h2>Choose a conversation</h2>
                <p>Select a thread to read the private messages and reply.</p>
                <div className="inline-actions">
                  <Lock size={13} aria-hidden="true" />
                  <span>Only the people in the thread and moderators can access it.</span>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <p className="form-note mt-24">
        <Lock size={15} aria-hidden="true" />
        <span>
          Keep conversations inside TrustFind. Contact details are not shared automatically, and
          never arrange a cash payment or share codes from a message.
        </span>
      </p>
    </>
  );
}
