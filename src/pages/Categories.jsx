import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderPlus, Pencil, Plus, RefreshCw, Search, Tag, Trash2, X, Image as ImageIcon } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ImageUploader from '../components/common/ImageUploader';
import { EmptyBlock, ErrorBlock, Spinner, TableSkeleton } from '../components/common/StateBlocks';
import { useToast } from '../components/common/ToastProvider';
import { createCategory, deleteCategory, fetchCategories, updateCategory } from '../lib/categories';
import { fetchProducts } from '../lib/products';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';

const EMPTY = { name: '', display_title: '', caption: '', image_url: '', target_url: '#bestsellers', sort_order: '100', show_on_homepage: false, is_active: true };

export default function Categories() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [rows, productRows] = await Promise.all([fetchCategories({ force }), fetchProducts({ force })]);
      setCategories(rows); setProducts(productRows); setError('');
    } catch (e) { setError(getErrorMessage(e, 'Unable to load categories.')); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtimeRefresh(['product_categories', 'products'], () => load({ silent: true, force: true }));

  const counts = useMemo(() => {
    const map = new Map();
    products.forEach((p) => map.set(p.category || '', (map.get(p.category || '') || 0) + 1));
    return map;
  }, [products]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => !q || [c.name, c.display_title, c.caption].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [categories, search]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const reset = () => { setForm(EMPTY); setEditing(null); };
  const edit = (c) => {
    setEditing(c);
    setForm({ name: c.name || '', display_title: c.display_title || '', caption: c.caption || '', image_url: c.image_url || '', target_url: c.target_url || '#bestsellers', sort_order: String(c.sort_order ?? 100), show_on_homepage: Boolean(c.show_on_homepage), is_active: Boolean(c.is_active) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const submit = async (e) => {
    e.preventDefault(); if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) { await updateCategory(editing.id, form, editing.name); toast.success('Category updated.'); }
      else { await createCategory(form); toast.success('Category created.'); }
      reset(); await load({ silent: true, force: true });
    } catch (e2) { toast.error(getErrorMessage(e2, 'Could not save this category.')); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try { await deleteCategory(deleteTarget.id, deleteTarget.name); toast.success('Category deleted.'); setDeleteTarget(null); await load({ silent: true, force: true }); }
    catch (e) { toast.error(getErrorMessage(e, 'Could not delete this category.')); setDeleteTarget(null); }
    finally { setDeleting(false); }
  };

  return <>
    <PageHeader eyebrow="CATALOGUE" title="Categories" subtitle="One shared category library for product classification and homepage collection tiles." actions={<button type="button" className="btn btn-outline" onClick={() => { setRefreshing(true); load({ silent: true, force: true }); }} disabled={refreshing || loading}>{refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />} Refresh</button>} />
    {error && !categories.length && !loading ? <ErrorBlock title="Categories could not be loaded" message={error} onRetry={() => load({ force: true })} /> : <div className="grid gap-5 xl:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.5fr)] xl:items-start">
      <section className="card card-pad">
        <div className="mb-5 flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--gold-soft)] text-[var(--gold-dark)]"><FolderPlus size={20} /></span><div><h2 className="section-title">{editing ? 'Edit category' : 'Add category'}</h2><p className="mt-1 text-[11.5px] text-[var(--muted)]">Set the category label and optional homepage collection content.</p></div></div>
        <form onSubmit={submit} className="grid gap-3.5">
          <div className="field"><label className="label" htmlFor="category-name">Category label <span className="req">*</span></label><input id="category-name" className="input" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. MEN or Eau de Parfum" maxLength={80} required /><span className="hint">Also appears in the Add Product dropdown.</span></div>
          <div className="field"><label className="label" htmlFor="category-display-title">Homepage title</label><input id="category-display-title" className="input" value={form.display_title} onChange={(e) => setField('display_title', e.target.value)} placeholder="e.g. Fragrances for him" maxLength={120} /></div>
          <div className="field"><label className="label" htmlFor="category-caption">Homepage label / eyebrow</label><input id="category-caption" className="input" value={form.caption} onChange={(e) => setField('caption', e.target.value)} placeholder="e.g. MEN" maxLength={80} /></div>
          <ImageUploader label="Category / collection image" value={form.image_url} onChange={(v) => setField('image_url', v)} folder="categories" previewClassName="aspect-[16/10] w-full object-cover" helperText="Upload the homepage tile image. JPG, PNG or WEBP, max 5 MB." />
          <div className="grid grid-cols-2 gap-3">
            <div className="field"><label className="label" htmlFor="category-order">Display order</label><input id="category-order" type="number" min="0" className="input" value={form.sort_order} onChange={(e) => setField('sort_order', e.target.value)} /></div>
            <div className="field"><label className="label" htmlFor="category-target">Tile link</label><select id="category-target" className="select" value={form.target_url} onChange={(e) => setField('target_url', e.target.value)}><option value="#bestsellers">Best sellers</option><option value="#coming-soon">Coming soon</option><option value="#collections">Collections</option></select></div>
          </div>
          <div className="grid gap-2 rounded-xl border border-[var(--line)] p-3">
            <label className="checkbox-row"><input type="checkbox" checked={form.show_on_homepage} onChange={(e) => setField('show_on_homepage', e.target.checked)} /><span><strong>Show on homepage</strong><small>Display this category as a collection tile.</small></span></label>
            <label className="checkbox-row"><input type="checkbox" checked={form.is_active} onChange={(e) => setField('is_active', e.target.checked)} /><span><strong>Active</strong><small>Inactive categories are hidden from storefront and product dropdown.</small></span></label>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row"><button type="submit" className="btn btn-primary flex-1" disabled={saving || !form.name.trim()}>{saving ? <Spinner size={14} /> : editing ? <Pencil size={14} /> : <Plus size={15} />}{saving ? 'Saving…' : editing ? 'Save changes' : 'Create category'}</button>{editing && <button type="button" className="btn btn-outline" onClick={reset} disabled={saving}>Cancel</button>}</div>
        </form>
      </section>
      <section className="grid gap-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="card px-4 py-3.5"><p className="stat-label">Total categories</p><p className="mt-1 font-display text-[28px] font-semibold leading-none text-[var(--ink)]">{loading ? '—' : categories.length}</p></div>
          <div className="card px-4 py-3.5"><p className="stat-label">Homepage tiles</p><p className="mt-1 font-display text-[28px] font-semibold leading-none text-[var(--ink)]">{loading ? '—' : categories.filter((c) => c.is_active && c.show_on_homepage).length}</p></div>
          <div className="card px-4 py-3.5"><p className="stat-label">Products classified</p><p className="mt-1 font-display text-[28px] font-semibold leading-none text-[var(--ink)]">{loading ? '—' : products.filter((p) => p.category).length}</p></div>
        </div>
        <div className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="section-title">All categories</h2><p className="mt-1 text-[11.5px] text-[var(--muted)]">Manage homepage collections and product dropdown options here.</p></div><div className="field w-full sm:max-w-[230px]"><label className="label" htmlFor="category-search">Search categories</label><div className="relative"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input id="category-search" className="input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a category…" /></div></div></div>
        {loading && !categories.length ? <TableSkeleton rows={5} cols={4} /> : !filtered.length ? <div className="card"><EmptyBlock icon={Tag} title={categories.length ? 'No matching categories' : 'No categories yet'} text={categories.length ? 'Try another search term.' : 'Create your first category using the form.'} action={categories.length && search ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setSearch('')}><X size={13} /> Clear search</button> : null} /></div> : <div className="grid gap-2.5">
          {filtered.map((c) => <article key={c.id} className="card flex items-center gap-3 p-3">
            <div className="h-[76px] w-[88px] shrink-0 overflow-hidden rounded-lg bg-[#f2efe8]">{c.image_url ? <img src={c.image_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-[var(--muted)]"><ImageIcon size={20} /></div>}</div>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-[13px] font-semibold text-[var(--ink)]">{c.name}</p>{c.show_on_homepage && <span className="badge badge-gold">Homepage</span>}{!c.is_active && <span className="badge badge-neutral">Inactive</span>}</div><p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">{c.display_title || c.caption || c.slug}</p><p className="mt-1 text-[10.5px] text-[var(--muted)]">{counts.get(c.name) || 0} products · Order {c.sort_order ?? 0}</p></div>
            <div className="flex shrink-0 gap-1"><button type="button" className="btn btn-ghost btn-icon" onClick={() => edit(c)} title="Edit category" aria-label={`Edit ${c.name}`}><Pencil size={14} /></button><button type="button" className="btn btn-danger-outline btn-icon" onClick={() => setDeleteTarget(c)} title="Delete category" aria-label={`Delete ${c.name}`}><Trash2 size={14} /></button></div>
          </article>)}
        </div>}
      </section>
    </div>}
    {deleteTarget && <ConfirmDialog title={`Delete ${deleteTarget.name}?`} description="Categories assigned to products cannot be deleted." confirmLabel="Delete category" busy={deleting} onConfirm={remove} onCancel={() => !deleting && setDeleteTarget(null)} />}
  </>;
}
