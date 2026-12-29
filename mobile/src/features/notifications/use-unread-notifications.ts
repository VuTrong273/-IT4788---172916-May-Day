import { useEffect, useState } from 'react';
import type { Session } from '@/features/auth/session';
import { notificationsApi } from './notifications-api';

const REFRESH_MS = 60_000;

/** Unread count for the header badge; reloads on navigation and every minute. */
export function useUnreadNotifications(session: Session, pathname: string): number {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => notificationsApi.list(session)
      .then((result) => { if (active) setUnread(result.unread_count); })
      // Keep the last known count; the notifications screen reports load errors.
      .catch(() => undefined);
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // The session object is replaced on every access reload; only its token matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.token, pathname]);

  return unread;
}
