'use client';
import {memo, useEffect, useState} from 'react';
import type {Session} from '@/lib/domain/types';

export function sessionSeconds(session: Session, now = Date.now()) {
  return Math.max(0, session.seconds + (session.resumedAt ? (now - Date.parse(session.resumedAt)) / 1000 : 0));
}

export default memo(function SessionClock({session}: {session: Session}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => { if (!document.hidden) setNow(Date.now()); };
    update();
    const timer = session.resumedAt ? setInterval(update, 1000) : undefined;
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [session.resumedAt, session.seconds]);
  const seconds = Math.floor(now === null ? session.seconds : sessionSeconds(session, now));
  return <span className="session-clock" aria-label="Elapsed focus time" suppressHydrationWarning>
    {String(Math.floor(seconds / 60)).padStart(2, '0')}<span>:</span>{String(seconds % 60).padStart(2, '0')}
  </span>;
});
