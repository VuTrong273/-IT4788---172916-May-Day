import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '@/components/ui/icon';
import { useAuth } from '@/features/auth/auth-context';
import { notificationsApi, type NotificationEvent } from '@/features/notifications/api';

export function RecordNotifications() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<NotificationEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const result = await notificationsApi.list(session);
      setEvents(result.data);
      setUnread(result.unread_count);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được thông báo.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  async function markRead(event: NotificationEvent) {
    if (!session || event.read) return;
    try {
      await notificationsApi.read(session, event.event_key);
      setEvents((current) => current.map((item) => item.event_key === event.event_key ? { ...item, read: true } : item));
      setUnread((current) => Math.max(0, current - 1));
    } catch {
      void refresh();
    }
  }

  async function markAllRead() {
    if (!session) return;
    try {
      await notificationsApi.readAll(session);
      setEvents((current) => current.map((item) => ({ ...item, read: true })));
      setUnread(0);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không đánh dấu được thông báo.');
    }
  }

  return (
    <div className="record-notifications" ref={containerRef}>
      <button type="button" className="icon-button notification-button"
        aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`}
        aria-expanded={open} aria-controls="record-notifications-panel" title="Thông báo"
        onClick={() => { setOpen((current) => !current); if (!open) void refresh(); }}>
        <Icon name="bell" />
        {unread > 0 ? <span className="notification-count">{unread > 99 ? '99+' : unread}</span> : null}
      </button>
      {open ? <div id="record-notifications-panel" className="record-notifications__panel">
        <div className="record-notifications__heading">
          <div><strong>Thông báo</strong><small>{unread} chưa đọc</small></div>
          {unread > 0 ? <button type="button" onClick={() => void markAllRead()}>Đánh dấu đã đọc</button> : null}
        </div>
        {error ? <p role="alert">{error}</p> : loading && !events.length ? <p>Đang tải thông báo…</p>
          : events.length ? <div className="record-notifications__list">
            {events.map((event) => <Link key={event.event_key}
              className={event.read ? '' : 'record-notifications__unread'}
              to={`/app/records/${event.medical_record_id}`}
              onClick={() => { void markRead(event); setOpen(false); }}>
              <span className="record-notifications__icon"><Icon name="records" size={17} /></span>
              <span><strong>{event.title}</strong><small>{event.body} · {new Date(event.occurred_at).toLocaleDateString('vi-VN')}</small></span>
              <Icon name="chevron" size={14} />
            </Link>)}
          </div> : <p>Hiện chưa có thông báo.</p>}
      </div> : null}
    </div>
  );
}
