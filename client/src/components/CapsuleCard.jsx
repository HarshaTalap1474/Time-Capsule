import { ArrowUpRight, Clock3, LockKeyhole, MailOpen, Trash2 } from 'lucide-react';

export function formatDate(value) {
  const formatted = new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
  return `${formatted} IST`;
}

export function countdown(value, now) {
  let seconds = Math.max(0, Math.ceil((new Date(value).getTime() - now) / 1000));
  const days = Math.floor(seconds / 86400);
  seconds %= 86400;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days ? `${days}d ` : ''}${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export default function CapsuleCard({ capsule, now, onOpen, onDelete, busy }) {
  const locked = new Date(capsule.unlockDate).getTime() > now;
  return (
    <article className={`capsule-card ${locked ? '' : 'ready'}`}>
      <div className="card-top">
        <span className={`status-badge ${locked ? 'locked' : 'unlocked'}`}>
          {locked ? <LockKeyhole size={11} /> : <MailOpen size={12} />}
          {locked ? 'SEALED FOR LATER' : 'READY TO OPEN'}
        </span>
        <button
          className="icon-button delete-button"
          aria-label={`Delete ${capsule.title}`}
          title="Delete capsule"
          disabled={busy}
          onClick={() => onDelete(capsule)}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <h3>{capsule.title}</h3>
      <p className="card-date">
        {locked ? 'Opens' : 'Unlocked'} {formatDate(capsule.unlockDate)}
      </p>
      <div className="card-bottom">
        {locked ? (
          <>
            <div className="countdown">
              <Clock3 size={15} />
              <span>{countdown(capsule.unlockDate, now)}</span>
            </div>
            <span className="waiting-label">Good things take time</span>
          </>
        ) : (
          <>
            <span className="ready-label">A moment from your past awaits.</span>
            <button className="open-button" disabled={busy} onClick={() => onOpen(capsule)}>
              {busy ? 'Opening…' : 'Open capsule'}
              <ArrowUpRight size={15} />
            </button>
          </>
        )}
      </div>
    </article>
  );
}
