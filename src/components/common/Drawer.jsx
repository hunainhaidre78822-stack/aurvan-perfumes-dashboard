import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Drawer({ eyebrow = 'DETAILS', title, subtitle, onClose, children, footer }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div className="drawer-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <aside className="drawer-panel" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-[var(--line)] bg-white px-5 py-4 sm:px-6 sm:py-5">
          <div>
            <span className="eyebrow mb-1 block">{eyebrow}</span>
            <h2 className="font-display text-[28px] font-semibold leading-none text-[var(--ink)]">{title}</h2>
            {subtitle && <p className="mt-1.5 text-xs text-[var(--muted)]">{subtitle}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </div>
        <div className="thin-scroll px-5 py-5 sm:px-6" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>{children}</div>
        {footer && <div className="shrink-0 border-t border-[var(--line)] bg-white px-5 py-4 sm:px-6">{footer}</div>}
      </aside>
    </div>
  );
}
