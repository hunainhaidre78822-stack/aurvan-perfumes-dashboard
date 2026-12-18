import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ImageOff,
  Megaphone,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Drawer from '../components/common/Drawer';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { EmptyBlock, ErrorBlock, Spinner } from '../components/common/StateBlocks';
import { SoftBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/ToastProvider';
import PromotionForm from '../components/promotions/PromotionForm';
import {
  PROMOTION_PLACEMENTS,
  deletePromotion,
  fetchPromotions,
  getPromotionState,
  placementLabel,
  setPromotionActive,
} from '../lib/promotions';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatDate, resolveMediaUrl } from '../utils/format';

const STATE_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'live', label: 'Live' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'paused', label: 'Paused' },
  { value: 'expired', label: 'Expired' },
];

function PromotionsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-live="polite">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="card overflow-hidden">
          <div className="skeleton h-[160px] w-full !rounded-none" />
          <div className="grid gap-3 p-5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-6 w-3/4" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-1/2" />
            <div className="mt-2 flex gap-2">
              <div className="skeleton h-8 w-20 rounded-lg" />
              <div className="skeleton h-8 w-20 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Promotions() {
  const toast = useToast();
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [placementFilter, setPlacementFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [drawer, setDrawer] = useState(null); // { promotion: object | null }
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const rows = await fetchPromotions({
        force,
        onBackground: (fresh) => { setPromotions(fresh); setError(''); },
      });
      setPromotions(rows);
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load promotions.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['promotion_banners'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const stats = useMemo(() => {
    const counts = { total: promotions.length, live: 0, scheduled: 0, paused: 0, expired: 0 };
    promotions.forEach((promotion) => {
      counts[getPromotionState(promotion).key] += 1;
    });
    return counts;
  }, [promotions]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return promotions.filter((promotion) => {
      if (placementFilter !== 'all' && promotion.placement !== placementFilter) return false;
      if (stateFilter !== 'all' && getPromotionState(promotion).key !== stateFilter) return false;
      if (!query) return true;
      return [promotion.title, promotion.subtitle, promotion.cta_label, promotion.cta_url]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [promotions, search, placementFilter, stateFilter]);

  const hasFilters = search || placementFilter !== 'all' || stateFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setPlacementFilter('all');
    setStateFilter('all');
  };

  const handleToggleActive = async (promotion) => {
    setBusyId(promotion.id);
    try {
      const updated = await setPromotionActive(promotion.id, !promotion.is_active);
      setPromotions((current) =>
        current.map((item) => (item.id === promotion.id ? { ...item, ...updated } : item))
      );
      toast.success(updated.is_active ? `"${promotion.title}" is now active.` : `"${promotion.title}" was paused.`);
    } catch (toggleError) {
      toast.error(getErrorMessage(toggleError, 'Could not update this promotion.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaved = (saved) => {
    if (saved?.id) {
      setPromotions((current) => {
        const exists = current.some((item) => item.id === saved.id);
        if (exists) return current.map((item) => (item.id === saved.id ? { ...item, ...saved } : item));
        return [saved, ...current];
      });
    } else {
      load({ silent: true });
    }
    setDrawer(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePromotion(deleteTarget.id);
      setPromotions((current) => current.filter((item) => item.id !== deleteTarget.id));
      toast.success(`"${deleteTarget.title}" was deleted.`);
      setDeleteTarget(null);
    } catch (deleteError) {
      toast.error(getErrorMessage(deleteError, 'Could not delete this promotion.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="STOREFRONT MARKETING"
        title="Promotions"
        subtitle="Create hero banners, mid-page offers and popups. Only active promotions inside their date window appear on the storefront."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
              {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
              Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setDrawer({ promotion: null })}>
              <Plus size={15} /> New promotion
            </button>
          </>
        }
      />

      {error && promotions.length === 0 && !loading ? (
        <ErrorBlock title="Promotions could not be loaded" message={error} onRetry={() => load()} />
      ) : (
        <div className="grid gap-4">
          {error && promotions.length > 0 && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Could not refresh promotions — showing the last loaded list. {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total banners', value: stats.total, dot: 'bg-[var(--gold)]' },
              { label: 'Live now', value: stats.live, dot: 'bg-[var(--success)]' },
              { label: 'Scheduled', value: stats.scheduled, dot: 'bg-[var(--info)]' },
              { label: 'Paused', value: stats.paused + stats.expired, dot: 'bg-[var(--muted)]' },
            ].map((item) => (
              <div key={item.label} className="card flex items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <p className="stat-label">{item.label}</p>
                  <p className="mt-1 font-display text-[28px] font-semibold leading-none text-[var(--ink)]">
                    {loading && promotions.length === 0 ? '—' : item.value}
                  </p>
                </div>
                <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
              </div>
            ))}
          </div>

          <div className="card card-pad grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_170px_auto] lg:items-end">
            <div className="field">
              <label className="label" htmlFor="promotions-search">Search promotions</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="promotions-search"
                  type="search"
                  className="input pl-9"
                  placeholder="Title, subtitle, button text or link"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="promotions-placement">Placement</label>
              <select id="promotions-placement" className="select" value={placementFilter} onChange={(event) => setPlacementFilter(event.target.value)}>
                <option value="all">All placements</option>
                {PROMOTION_PLACEMENTS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="promotions-state">Status</label>
              <select id="promotions-state" className="select" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
                {STATE_FILTERS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-ghost" onClick={clearFilters} disabled={!hasFilters}>
              <X size={14} /> Clear
            </button>
          </div>

          {loading && promotions.length === 0 ? (
            <PromotionsSkeleton />
          ) : filtered.length === 0 ? (
            <div className="card">
              <EmptyBlock
                icon={Megaphone}
                title={promotions.length === 0 ? 'No promotions yet' : 'No promotions match these filters'}
                text={
                  promotions.length === 0
                    ? 'Create a hero banner, mid-page strip or popup to feature an offer on the storefront.'
                    : 'Try a different search term, placement or status filter.'
                }
                action={
                  promotions.length === 0 ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setDrawer({ promotion: null })}>
                      <Plus size={14} /> New promotion
                    </button>
                  ) : hasFilters ? (
                    <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
                      <X size={13} /> Clear filters
                    </button>
                  ) : null
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((promotion) => {
                const state = getPromotionState(promotion);
                const previewImage = resolveMediaUrl(promotion.image_url);
                return (
                  <article key={promotion.id} className="card flex flex-col overflow-hidden transition-shadow hover:shadow-[var(--shadow-lift)]">
                    <div className="relative h-[160px] overflow-hidden bg-[#e9e3d7]">
                      {previewImage ? (
                        <img src={previewImage} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#f0ece3] to-[#e2dbcd] text-[var(--muted)]">
                          <ImageOff size={24} strokeWidth={1.5} />
                          <span className="text-[11px]">No banner image</span>
                        </div>
                      )}
                      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                        <SoftBadge tone={state.tone}>{state.label}</SoftBadge>
                        <span className="badge border-white/20 bg-black/55 text-white backdrop-blur-sm">
                          {placementLabel(promotion.placement)}
                        </span>
                      </div>
                      {promotion.mobile_image_url && (
                        <span className="badge absolute right-3 top-3 border-white/20 bg-white/85 text-[var(--ink)]">
                          Mobile image set
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-display text-[24px] font-semibold leading-[1.08] text-[var(--ink)]">{promotion.title}</h2>
                        <span className="mt-1 shrink-0 rounded-md bg-[var(--ivory)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]" title="Sort order">
                          #{promotion.sort_order ?? 0}
                        </span>
                      </div>
                      {promotion.subtitle ? (
                        <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">{promotion.subtitle}</p>
                      ) : (
                        <p className="mt-1.5 text-[12px] italic text-[var(--muted)]">No subtitle</p>
                      )}

                      {promotion.cta_label ? (
                        <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-soft)]">
                          <span className="font-semibold text-[var(--ink)]">{promotion.cta_label}</span>
                          <span className="text-[var(--muted)]">→</span>
                          <span className="max-w-[190px] truncate" title={promotion.cta_url || ''}>{promotion.cta_url || 'No link'}</span>
                        </p>
                      ) : (
                        <p className="mt-3 text-[11px] italic text-[var(--muted)]">No call-to-action button</p>
                      )}

                      <div className="mt-4 grid gap-1.5 border-t border-[var(--line)] pt-3.5 text-[11px] text-[var(--muted)]">
                        <p className="flex items-center gap-1.5">
                          <CalendarClock size={12} className="shrink-0 text-[var(--gold-dark)]" />
                          <span>
                            Start: <strong className="font-medium text-[var(--ink-soft)]">{promotion.starts_at ? formatDate(promotion.starts_at) : 'Immediately'}</strong>
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <CalendarClock size={12} className="shrink-0 text-[var(--gold-dark)]" />
                          <span>
                            End: <strong className="font-medium text-[var(--ink-soft)]">{promotion.ends_at ? formatDate(promotion.ends_at) : 'No end date'}</strong>
                          </span>
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setDrawer({ promotion })}>
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleActive(promotion)}
                          disabled={busyId === promotion.id}
                        >
                          {busyId === promotion.id ? <Spinner size={12} /> : promotion.is_active ? <Pause size={12} /> : <Play size={12} />}
                          {promotion.is_active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-icon ml-auto"
                          onClick={() => setDeleteTarget(promotion)}
                          title="Delete promotion"
                          aria-label={`Delete ${promotion.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <p className="text-[11.5px] text-[var(--muted)]">
              Showing {filtered.length} of {promotions.length} {promotions.length === 1 ? 'banner' : 'banners'}
            </p>
          )}
        </div>
      )}

      {drawer && (
        <Drawer
          eyebrow="PROMOTION BANNER"
          title={drawer.promotion ? 'Edit promotion' : 'New promotion'}
          subtitle={drawer.promotion ? `Last updated ${formatDate(drawer.promotion.updated_at)}` : 'Design a banner for the storefront.'}
          onClose={() => setDrawer(null)}
        >
          <PromotionForm
            key={drawer.promotion?.id || 'new'}
            promotion={drawer.promotion}
            onSaved={handleSaved}
            onCancel={() => setDrawer(null)}
          />
        </Drawer>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete "${deleteTarget.title}"?`}
          description="This permanently removes the promotion banner. It will disappear from the storefront immediately if it was live."
          confirmLabel="Delete promotion"
          cancelLabel="Keep promotion"
          tone="danger"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
        />
      )}
    </>
  );
}
