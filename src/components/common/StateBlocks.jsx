import { AlertTriangle, Inbox, LoaderCircle, RefreshCw } from 'lucide-react';

export function Spinner({ size = 16, className = '' }) {
  return <LoaderCircle size={size} className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading workspace…' }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[var(--ivory)]">
      <div className="flex flex-col items-center gap-4">
        <img src="/images/aurevan-logo.png" alt="Aurvans Perfumes" className="h-24 w-auto object-contain" />
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted)]">
          <Spinner size={15} /> {label}
        </div>
      </div>
    </div>
  );
}

export function LoadingBlock({ label = 'Loading data…', rows = 3 }) {
  return (
    <div className="card card-pad" role="status" aria-live="polite">
      <div className="mb-5 flex items-center gap-2 text-xs font-medium text-[var(--muted)]">
        <Spinner size={15} /> {label}
      </div>
      <div className="grid gap-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="skeleton h-11 w-11 rounded-xl" />
            <div className="flex-1">
              <div className="skeleton mb-2 h-3.5" style={{ width: `${55 - index * 7}%` }} />
              <div className="skeleton h-3" style={{ width: `${32 + index * 5}%` }} />
            </div>
            <div className="skeleton h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="table-shell" role="status" aria-live="polite">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {Array.from({ length: cols }).map((_, index) => (
                <th key={index}>
                  <div className="skeleton h-3 w-20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <tr key={rowIndex}>
                {Array.from({ length: cols }).map((__, colIndex) => (
                  <td key={colIndex}>
                    <div className="skeleton h-4" style={{ width: colIndex === 0 ? '70%' : '55%' }} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ErrorBlock({ message, onRetry, title = 'We could not load this data' }) {
  return (
    <div className="card card-pad" role="alert">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]">
          <AlertTriangle size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[var(--ink)]">{title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{message || 'An unexpected error occurred.'}</p>
        </div>
        {onRetry && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
            <RefreshCw size={13} /> Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyBlock({ icon: Icon = Inbox, title = 'Nothing here yet', text, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center px-6 py-14 text-center ${className}`}>
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--ivory)] text-[var(--gold-dark)]">
        <Icon size={23} strokeWidth={1.5} />
      </span>
      <h3 className="font-display text-[24px] font-semibold leading-tight text-[var(--ink)]">{title}</h3>
      {text && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--muted)]">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
