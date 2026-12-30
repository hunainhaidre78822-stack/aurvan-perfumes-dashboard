import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { EmptyBlock, ErrorBlock, Spinner, TableSkeleton } from '../components/common/StateBlocks';
import { SoftBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/ToastProvider';
import {
  LOW_STOCK_THRESHOLD,
  deleteProduct,
  fetchProducts,
  setProductActive,
  stockState,
} from '../lib/products';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatCurrency, resolveMediaUrl } from '../utils/format';

export default function Products() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const rows = await fetchProducts({
        force,
        onBackground: (fresh) => { setProducts(fresh); setError(''); },
      });
      setProducts(rows);
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load products.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['products'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category).filter(Boolean))].sort(),
    [products]
  );

  const stats = useMemo(
    () => ({
      total: products.length,
      active: products.filter((product) => product.is_active).length,
      low: products.filter((product) => {
        const stock = Number(product.stock_quantity || 0);
        return stock > 0 && stock <= LOW_STOCK_THRESHOLD;
      }).length,
      out: products.filter((product) => Number(product.stock_quantity || 0) <= 0).length,
    }),
    [products]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (category !== 'all' && product.category !== category) return false;
      if (activeFilter === 'active' && !product.is_active) return false;
      if (activeFilter === 'hidden' && product.is_active) return false;
      const stock = Number(product.stock_quantity || 0);
      if (stockFilter === 'in' && stock <= LOW_STOCK_THRESHOLD) return false;
      if (stockFilter === 'low' && !(stock > 0 && stock <= LOW_STOCK_THRESHOLD)) return false;
      if (stockFilter === 'out' && stock > 0) return false;
      if (!query) return true;
      return [product.name, product.slug, product.sku, product.category, product.badge]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [products, search, category, activeFilter, stockFilter]);

  const hasFilters = search || category !== 'all' || activeFilter !== 'all' || stockFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setActiveFilter('all');
    setStockFilter('all');
  };

  const handleToggleActive = async (product) => {
    setBusyId(product.id);
    try {
      const updated = await setProductActive(product.id, !product.is_active);
      setProducts((current) =>
        current.map((item) => (item.id === product.id ? { ...item, ...updated } : item))
      );
      toast.success(updated.is_active ? `${product.name} is now live on the storefront.` : `${product.name} is now hidden from the storefront.`);
    } catch (toggleError) {
      toast.error(getErrorMessage(toggleError, 'Could not update product visibility.'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget.id);
      setProducts((current) => current.filter((item) => item.id !== deleteTarget.id));
      toast.success(`${deleteTarget.name} was deleted.`);
      setDeleteTarget(null);
    } catch (deleteError) {
      toast.error(getErrorMessage(deleteError, 'Could not delete this product.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="CATALOGUE"
        title="Products"
        subtitle="Manage the fragrances shown on the storefront — pricing, stock, imagery and visibility."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
              {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
              Refresh
            </button>
            <Link to="/products/new" className="btn btn-primary">
              <Plus size={15} /> Add product
            </Link>
          </>
        }
      />

      {error && products.length === 0 && !loading ? (
        <ErrorBlock title="Products could not be loaded" message={error} onRetry={() => load()} />
      ) : (
        <div className="grid gap-4">
          {error && products.length > 0 && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Could not refresh products — showing the last loaded list. {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total products', value: stats.total, tone: 'neutral' },
              { label: 'Active on storefront', value: stats.active, tone: 'success' },
              { label: `Low stock (≤ ${LOW_STOCK_THRESHOLD})`, value: stats.low, tone: 'warning' },
              { label: 'Out of stock', value: stats.out, tone: 'danger' },
            ].map((item) => (
              <div key={item.label} className="card flex items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <p className="stat-label">{item.label}</p>
                  <p className="mt-1 font-display text-[28px] font-semibold leading-none text-[var(--ink)]">
                    {loading && products.length === 0 ? '—' : item.value}
                  </p>
                </div>
                <span className={`h-2.5 w-2.5 rounded-full ${
                  item.tone === 'success' ? 'bg-[var(--success)]' : item.tone === 'warning' ? 'bg-[var(--warning)]' : item.tone === 'danger' ? 'bg-[var(--danger)]' : 'bg-[var(--gold)]'
                }`} />
              </div>
            ))}
          </div>

          <div className="card card-pad grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_150px_150px_auto] lg:items-end">
            <div className="field">
              <label className="label" htmlFor="products-search">Search products</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="products-search"
                  type="search"
                  className="input pl-9"
                  placeholder="Name, link name, SKU, category or badge"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="products-category">Category</label>
              <select id="products-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="all">All categories</option>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="products-active">Visibility</label>
              <select id="products-active" className="select" value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)}>
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="products-stock">Stock</label>
              <select id="products-stock" className="select" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
                <option value="all">All stock</option>
                <option value="in">In stock</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>
            <button type="button" className="btn btn-ghost" onClick={clearFilters} disabled={!hasFilters}>
              <X size={14} /> Clear
            </button>
          </div>

          {loading && products.length === 0 ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filtered.length === 0 ? (
            <div className="card">
              <EmptyBlock
                icon={Package}
                title={products.length === 0 ? 'No products yet' : 'No products match these filters'}
                text={
                  products.length === 0
                    ? 'Add your first fragrance to publish it on the storefront.'
                    : 'Try a different search term or clear the filters.'
                }
                action={
                  products.length === 0 ? (
                    <Link to="/products/new" className="btn btn-primary btn-sm"><Plus size={14} /> Add product</Link>
                  ) : hasFilters ? (
                    <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}><X size={13} /> Clear filters</button>
                  ) : null
                }
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
                {filtered.map((product) => {
                  const stock = stockState(product);
                  const price = Number(product.price);
                  const hasPrice = product.price !== null && product.price !== undefined && Number.isFinite(price);
                  const compare = Number(product.compare_at_price);
                  return (
                    <article key={product.id} className="card flex flex-col p-4">
                      <div className="flex items-start gap-3">
                        {product.image_url ? (
                          <img src={resolveMediaUrl(product.image_url)} alt="" className="thumb !h-16 !w-[54px]" />
                        ) : (
                          <span className="grid h-16 w-[54px] shrink-0 place-items-center rounded-lg border border-[var(--line)] bg-[var(--ivory)] text-[var(--muted)]">
                            <Package size={18} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 break-words font-semibold leading-snug text-[var(--ink)]">{product.name}</p>
                            <SoftBadge tone={product.is_active ? 'success' : 'neutral'}>
                              {product.is_active ? 'Active' : 'Hidden'}
                            </SoftBadge>
                          </div>
                          <p className="mt-1 break-all text-[11px] leading-relaxed text-[var(--muted)]">
                            {product.slug}{product.size ? ` · ${product.size}` : ''}{product.sku ? ` · ${product.sku}` : ''}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {product.badge && <span className="badge badge-gold">{product.badge}</span>}
                            <SoftBadge tone="neutral">{product.category || 'Uncategorised'}</SoftBadge>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[12px]">
                        {hasPrice ? (
                          <span className="font-semibold text-[var(--ink)]">
                            {formatCurrency(price, product.currency)}
                            {Number.isFinite(compare) && compare > price && (
                              <span className="ml-1.5 text-[10.5px] font-normal text-[var(--muted)] line-through">
                                {formatCurrency(compare, product.currency)}
                              </span>
                            )}
                          </span>
                        ) : (
                          <SoftBadge tone="warning">Price not set</SoftBadge>
                        )}
                        <SoftBadge tone={stock.tone}>
                          {stock.key !== 'in' && <AlertTriangle size={11} />}
                          {stock.label}
                        </SoftBadge>
                        {product.is_featured && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--gold-dark)]">
                            <Star size={12} fill="currentColor" /> Featured
                          </span>
                        )}
                        {product.is_new_arrival && <span className="text-[11px] font-semibold text-[var(--muted)]">New arrival</span>}
                        {product.is_coming_soon && <span className="text-[11px] font-semibold text-[var(--muted)]">Coming soon</span>}
                      </div>

                      <div className="mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3">
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => handleToggleActive(product)}
                          disabled={busyId === product.id}
                          title={product.is_active ? 'Hide from storefront' : 'Show on storefront'}
                          aria-label={product.is_active ? `Hide ${product.name}` : `Show ${product.name}`}
                        >
                          {busyId === product.id ? <Spinner size={14} /> : product.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                        </button>
                        <Link to={`/products/${product.id}/edit`} className="btn btn-outline btn-sm flex-1">
                          <Pencil size={12} /> Edit product
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-icon"
                          onClick={() => setDeleteTarget(product)}
                          title="Delete product"
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="table-shell hidden lg:block">
                <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Visibility</th>
                      <th>Homepage</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((product) => {
                      const stock = stockState(product);
                      const price = Number(product.price);
                      const hasPrice = product.price !== null && product.price !== undefined && Number.isFinite(price);
                      const compare = Number(product.compare_at_price);
                      return (
                        <tr key={product.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              {product.image_url ? (
                                <img src={resolveMediaUrl(product.image_url)} alt="" className="thumb" />
                              ) : (
                                <span className="grid h-[58px] w-12 shrink-0 place-items-center rounded-lg border border-[var(--line)] bg-[var(--ivory)] text-[var(--muted)]">
                                  <Package size={17} />
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                                  {product.name}
                                  {product.badge && <span className="badge badge-gold">{product.badge}</span>}
                                </p>
                                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                                  {product.slug}{product.size ? ` · ${product.size}` : ''}{product.sku ? ` · ${product.sku}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="text-[var(--ink-soft)]">{product.category || '—'}</td>
                          <td>
                            {hasPrice ? (
                              <>
                                <span className="font-semibold text-[var(--ink)]">{formatCurrency(price, product.currency)}</span>
                                {Number.isFinite(compare) && compare > price && (
                                  <p className="mt-0.5 text-[10.5px] text-[var(--muted)] line-through">
                                    {formatCurrency(compare, product.currency)}
                                  </p>
                                )}
                              </>
                            ) : (
                              <span className="badge badge-warning">Price not set</span>
                            )}
                          </td>
                          <td>
                            <SoftBadge tone={stock.tone}>
                              {stock.key !== 'in' && <AlertTriangle size={11} />}
                              {stock.label}
                            </SoftBadge>
                          </td>
                          <td>
                            {product.is_active ? (
                              <SoftBadge tone="success">Active</SoftBadge>
                            ) : (
                              <SoftBadge tone="neutral">Hidden</SoftBadge>
                            )}
                          </td>
                          <td>
                            <div className="grid gap-1">
                              {product.is_featured && <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--gold-dark)]"><Star size={13} fill="currentColor" /> Featured</span>}
                              {product.is_new_arrival && <span className="text-[11px] text-[var(--muted)]">New arrival</span>}
                              {product.is_coming_soon && <span className="text-[11px] text-[var(--muted)]">Coming soon</span>}
                              {!product.is_featured && !product.is_new_arrival && !product.is_coming_soon && <span className="text-[var(--muted)]">—</span>}
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                onClick={() => handleToggleActive(product)}
                                disabled={busyId === product.id}
                                title={product.is_active ? 'Hide from storefront' : 'Show on storefront'}
                                aria-label={product.is_active ? `Hide ${product.name}` : `Show ${product.name}`}
                              >
                                {busyId === product.id ? <Spinner size={14} /> : product.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                              </button>
                              <Link to={`/products/${product.id}/edit`} className="btn btn-outline btn-sm">
                                <Pencil size={12} /> Edit
                              </Link>
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-icon"
                                onClick={() => setDeleteTarget(product)}
                                title="Delete product"
                                aria-label={`Delete ${product.name}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            </>
          )}

          {!loading && filtered.length > 0 && (
            <p className="text-[11.5px] text-[var(--muted)]">
              Showing {filtered.length} of {products.length} {products.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete "${deleteTarget.name}"?`}
          description="This permanently removes the product from the catalogue. If the product appears in any existing order, deletion is blocked — hide it from the storefront instead."
          confirmLabel="Delete product"
          cancelLabel="Keep product"
          tone="danger"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
        />
      )}
    </>
  );
}
