import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderPlus, Pencil, Plus, RefreshCw, Search, Tag, Trash2, X } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { EmptyBlock, ErrorBlock, Spinner, TableSkeleton } from '../components/common/StateBlocks';
import { useToast } from '../components/common/ToastProvider';
import { createCategory, deleteCategory, fetchCategories, updateCategory } from '../lib/categories';
import { fetchProducts } from '../lib/products';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';

export default function Categories() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [categoryRows, productRows] = await Promise.all([
        fetchCategories({ force }),
        fetchProducts({ force }),
      ]);
      setCategories(categoryRows);
      setProducts(productRows);
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load categories.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRealtimeRefresh(['product_categories', 'products'], () => load({ silent: true }));

  const counts = useMemo(() => {
    const result = new Map();
    products.forEach((product) => {
      const key = product.category || '';
      result.set(key, (result.get(key) || 0) + 1);
    });
    return result;
  }, [products]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.filter((category) => !query || category.name.toLowerCase().includes(query));
  }, [categories, search]);

  const resetForm = () => { setName(''); setEditing(null); };
  const startEdit = (category) => { setEditing(category); setName(category.name); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, name, editing.name);
        toast.success('Category updated.');
      } else {
        await createCategory(name);
        toast.success('Category created.');
      }
      resetForm();
      await load({ silent: true, force: true });
    } catch (saveError) {
      toast.error(getErrorMessage(saveError, 'Could not save this category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id, deleteTarget.name);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      await load({ silent: true, force: true });
    } catch (deleteError) {
      toast.error(getErrorMessage(deleteError, 'Could not delete this category.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const refresh = () => { setRefreshing(true); load({ silent: true, force: true }); };

  return (
    <>
      <PageHeader
        eyebrow="CATALOGUE"
        title="Categories"
        subtitle="Create and organise the product categories used across your fragrance catalogue."
        actions={<button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>{refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />} Refresh</button>}
      />

      {error && categories.length === 0 && !loading ? (
        <ErrorBlock title="Categories could not be loaded" message={error} onRetry={() => load()} />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.5fr)] xl:items-start">
          <section className="card card-pad">
            <div className="mb-5 flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--gold-soft)] text-[var(--gold-dark)]"><FolderPlus size={20} /></span>
              <div>
                <h2 className="section-title">{editing ? 'Edit category' : 'Add category'}</h2>
                <p className="mt-1 text-[11.5px] text-[var(--muted)]">{editing ? 'Rename this category. Products assigned to it will be updated too.' : 'Create a category once and select it whenever you add a product.'}</p>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="grid gap-3">
              <div className="field">
                <label className="label" htmlFor="category-name">Category name <span className="req">*</span></label>
                <input id="category-name" className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Eau de Parfum" maxLength={80} required autoFocus />
                <span className="hint">A clean name customers can understand on the storefront.</span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="submit" className="btn btn-primary flex-1" disabled={saving || !name.trim()}>{saving ? <Spinner size={14} /> : editing ? <Pencil size={14} /> : <Plus size={15} />}{saving ? 'Saving…' : editing ? 'Save changes' : 'Create category'}</button>
                {editing && <button type="button" className="btn btn-outline" onClick={resetForm} disabled={saving}>Cancel</button>}
              </div>
            </form>
            <div className="mt-5 rounded-xl border border-[var(--line)] bg-[#fcfbf8] p-3.5">
              <p className="text-[11px] font-semibold text-[var(--ink-soft)]">Category management</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">Categories are shared with the storefront. You cannot delete a category while products are assigned to it.</p>
            </div>
          </section>

          <section className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="card px-4 py-3.5">
                <p className="stat-label">Total categories</p>
                <p className="mt-1 font-display text-[30px] font-semibold leading-none text-[var(--ink)]">{loading ? '—' : categories.length}</p>
              </div>
              <div className="card px-4 py-3.5">
                <p className="stat-label">Products classified</p>
                <p className="mt-1 font-display text-[30px] font-semibold leading-none text-[var(--ink)]">{loading ? '—' : products.filter((product) => product.category).length}</p>
              </div>
            </div>
            <div className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="section-title">All categories</h2>
                <p className="mt-1 text-[11.5px] text-[var(--muted)]">Manage the options available in Add Product.</p>
              </div>
              <div className="field w-full sm:max-w-[230px]">
                <label className="label" htmlFor="category-search">Search categories</label>
                <div className="relative"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input id="category-search" className="input pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a category…" /></div>
              </div>
            </div>
            {loading && categories.length === 0 ? <TableSkeleton rows={5} cols={3} /> : filtered.length === 0 ? (
              <div className="card"><EmptyBlock icon={Tag} title={categories.length ? 'No matching categories' : 'No categories yet'} text={categories.length ? 'Try another search term.' : 'Create your first category using the form.'} action={categories.length && search ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setSearch('')}><X size={13} /> Clear search</button> : null} /></div>
            ) : (
              <div className="table-shell">
                <div className="table-scroll">
                  <table className="data-table !min-w-[520px]">
                    <thead><tr><th>Category</th><th>Products</th><th className="text-right">Actions</th></tr></thead>
                    <tbody>
                      {filtered.map((category) => (
                        <tr key={category.id}>
                          <td><div className="flex items-center gap-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--gold-soft)] text-[var(--gold-dark)]"><Tag size={15} /></span><div><p className="font-semibold text-[var(--ink)]">{category.name}</p><p className="text-[10.5px] text-[var(--muted)]">{category.slug}</p></div></div></td>
                          <td><span className="badge badge-neutral">{counts.get(category.name) || 0} products</span></td>
                          <td><div className="flex justify-end gap-1.5"><button type="button" className="btn btn-ghost btn-icon" onClick={() => startEdit(category)} title="Edit category" aria-label={`Edit ${category.name}`}><Pencil size={14} /></button><button type="button" className="btn btn-danger-outline btn-icon" onClick={() => setDeleteTarget(category)} title="Delete category" aria-label={`Delete ${category.name}`}><Trash2 size={14} /></button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {deleteTarget && <ConfirmDialog title={`Delete ${deleteTarget.name}?`} description="This category will be removed from the category list. Categories assigned to products cannot be deleted." confirmLabel="Delete category" busy={deleting} onConfirm={handleDelete} onCancel={() => !deleting && setDeleteTarget(null)} />}
    </>
  );
}
