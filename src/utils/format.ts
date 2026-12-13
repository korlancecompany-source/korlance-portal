export function formatDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const h12 = rawHours % 12 || 12;
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}, ${String(h12).padStart(2, '0')}:${mm} ${period}`;
}

export function formatTime12(timeOrIso: string): string {
  if (!timeOrIso) return '—';

  const amPmMatch = timeOrIso.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (amPmMatch) {
    const h = amPmMatch[1].padStart(2, '0');
    const m = amPmMatch[2];
    return `${h}:${m} ${amPmMatch[3].toUpperCase()}`;
  }

  const hhmmMatch = timeOrIso.match(/^(\d{1,2}):(\d{2})/);
  if (hhmmMatch) {
    const rawH = Number(hhmmMatch[1]);
    const mm = hhmmMatch[2];
    const period = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${mm} ${period}`;
  }

  const d = new Date(timeOrIso);
  if (!Number.isNaN(d.getTime())) {
    const rawH = d.getHours();
    const period = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${period}`;
  }
  return timeOrIso;
}

export const TIME_SLOTS_12H: { value: string; label: string }[] = Array.from(
  { length: 28 },
  (_, idx) => {
    const totalMins = 8 * 60 + idx * 30; // 08:00 AM to 09:30 PM in 30-min increments
    const rawH = Math.floor(totalMins / 60);
    const mm = String(totalMins % 60).padStart(2, '0');
    const value = `${String(rawH).padStart(2, '0')}:${mm}`;
    return {
      value,
      label: `${formatTime12(value)} IST`,
    };
  }
);

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function buildGmailComposeUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    params.to
  )}&su=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;
}

export function buildOutlookComposeUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  return `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(
    params.to
  )}&subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;
}
