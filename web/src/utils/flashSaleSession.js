import { formatCountdown } from '../hooks/useFlashSaleRealtime';

export function formatRealtimeCountdown(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  if (safe >= 86400) {
    const days = Math.floor(safe / 86400);
    return `${days} ngày ${formatCountdown(safe % 86400)}`;
  }
  return formatCountdown(safe);
}

export function getSessionPhase(session, nowMs = Date.now()) {
  if (!session) return 'ended';
  if (session.is_ended || session.status === 'ended') return 'ended';

  const startMs = session.start_time ? Date.parse(session.start_time) : NaN;
  const endMs = session.end_time ? Date.parse(session.end_time) : NaN;

  if (Number.isFinite(endMs) && nowMs > endMs) return 'ended';
  if (Number.isFinite(startMs)) {
    return nowMs >= startMs ? 'live' : 'upcoming';
  }
  if (session.is_live) return 'live';
  if (session.is_upcoming) return 'upcoming';
  return 'ended';
}

export function formatSessionWindow(session) {
  if (!session) return '';
  const start = session.start_time ? new Date(session.start_time) : null;
  const end = session.end_time ? new Date(session.end_time) : null;
  if (!start || Number.isNaN(start.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  const fmtTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const fmtDate = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

  if (!end || Number.isNaN(end.getTime())) {
    return `${fmtTime(start)} ${fmtDate(start)}`;
  }
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  if (sameDay) {
    return `${fmtTime(start)} – ${fmtTime(end)} · ${fmtDate(start)}`;
  }
  return `${fmtTime(start)} ${fmtDate(start)} – ${fmtTime(end)} ${fmtDate(end)}`;
}

export function resolveRealFlashSession(flashData, nowMs = Date.now()) {
  const byId = new Map();
  const list = Array.isArray(flashData?.sessions) ? flashData.sessions : [];
  for (const s of list) {
    if (s && s.id != null) byId.set(String(s.id), s);
  }
  if (flashData?.session && flashData.session.id != null) {
    const key = String(flashData.session.id);
    byId.set(key, { ...(byId.get(key) || {}), ...flashData.session });
  } else if (flashData?.session && byId.size === 0) {
    byId.set('active', flashData.session);
  }

  const sessions = Array.from(byId.values()).sort((a, b) => {
    const ta = Date.parse(a.start_time || '') || 0;
    const tb = Date.parse(b.start_time || '') || 0;
    if (ta !== tb) return ta - tb;
    return Number(a.id || 0) - Number(b.id || 0);
  });

  const live = [];
  const upcoming = [];
  const ended = [];
  for (const sess of sessions) {
    const phase = getSessionPhase(sess, nowMs);
    if (phase === 'live') live.push(sess);
    else if (phase === 'upcoming') upcoming.push(sess);
    else ended.push(sess);
  }

  let currentSession = null;
  let phase = 'ended';
  if (live.length > 0) {
    currentSession = live[live.length - 1];
    phase = 'live';
  } else if (upcoming.length > 0) {
    currentSession = upcoming[0];
    phase = 'upcoming';
  } else if (ended.length > 0) {
    currentSession = ended[ended.length - 1];
    phase = 'ended';
  }

  const nextSession =
    phase === 'live'
      ? upcoming[0] || null
      : phase === 'upcoming'
        ? upcoming[1] || null
        : null;

  return {
    sessions,
    currentSession,
    nextSession,
    phase,
  };
}
