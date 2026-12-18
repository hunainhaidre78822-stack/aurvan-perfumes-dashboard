import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Spinner } from './StateBlocks';

export default function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) {
        // Capture phase so an Escape closes only this dialog, not a drawer behind it.
        event.stopPropagation();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [busy, onCancel]);

  const confirmClass = tone === 'danger' ? 'btn btn-danger' : 'btn btn-primary';

  // Portal to <body> so the fixed overlay is always positioned against the
  // viewport, even when opened from inside a backdrop-filter / sticky drawer footer.
  return createPortal(
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel?.(); }}>
      <div className="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
        <div className="flex items-start justify-between gap-4 p-6 pb-0">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone === 'danger' ? 'bg-[var(--danger-bg)] text-[var(--danger)]' : 'bg-[var(--gold-soft)] text-[var(--gold-dark)]'}`}>
            <AlertTriangle size={20} />
          </span>
          <button type="button" className="btn btn-ghost btn-icon -mr-1 -mt-1" onClick={onCancel} disabled={busy} aria-label="Close dialog">
            <X size={17} />
          </button>
        </div>
        <div className="px-6 pb-5 pt-4">
          <h2 id="confirm-title" className="font-display text-[26px] font-semibold leading-tight text-[var(--ink)]">{title}</h2>
          {description && <p id="confirm-description" className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]">{description}</p>}
        </div>
        <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--line)] px-6 py-4 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button type="button" className={confirmClass} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner size={14} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
