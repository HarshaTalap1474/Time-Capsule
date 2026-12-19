import { useEffect, useRef } from 'react';
import { MailOpen, X } from 'lucide-react';
import { formatDate } from './CapsuleCard';

export default function CapsuleDialog({ capsule, deleting, onClose, onConfirm, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="capsule-dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="dialog-top">
        <span className="eyebrow">{deleting ? 'LET THIS ONE GO' : 'A LETTER THROUGH TIME'}</span>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
          <X size={20} />
        </button>
      </div>
      {!deleting && (
        <span className="dialog-icon">
          <MailOpen size={28} />
        </span>
      )}
      <h2 id="dialog-title">{deleting ? 'Delete this capsule?' : capsule.title}</h2>
      {deleting ? (
        <>
          <p className="delete-copy">
            “{capsule.title}” will be permanently deleted, including its message.
          </p>
          <div className="dialog-actions">
            <button className="secondary-button" onClick={onClose} disabled={busy}>
              Keep capsule
            </button>
            <button className="danger-button" onClick={onConfirm} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete capsule'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="dialog-date">Unlocked {formatDate(capsule.unlockDate)}</p>
          <div className="letter-message">{capsule.message}</div>
          <p className="letter-signoff">With love, your past self.</p>
          <button className="primary-button" onClick={onClose}>
            Back to my capsules
          </button>
        </>
      )}
    </dialog>
  );
}
