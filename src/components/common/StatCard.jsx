export default function StatCard({ label, value, note, icon: Icon, loading = false, accent = 'gold' }) {
  const accents = {
    gold: 'bg-[var(--gold-soft)] text-[var(--gold-dark)]',
    dark: 'bg-[#1a1916] text-[var(--gold)]',
    green: 'bg-[var(--success-bg)] text-[var(--success)]',
    blue: 'bg-[var(--info-bg)] text-[var(--info)]',
    red: 'bg-[var(--danger-bg)] text-[var(--danger)]',
    amber: 'bg-[var(--warning-bg)] text-[var(--warning)]',
  };

  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="stat-label">{label}</p>
          {loading ? (
            <div className="skeleton mt-2.5 h-8 w-20" />
          ) : (
            <p className="stat-value">{value}</p>
          )}
        </div>
        {Icon && (
          <span className={`stat-icon ${accents[accent] || accents.gold}`}>
            <Icon size={19} strokeWidth={1.6} />
          </span>
        )}
      </div>
      {note && <p className="stat-note">{loading ? 'Loading…' : note}</p>}
    </div>
  );
}
