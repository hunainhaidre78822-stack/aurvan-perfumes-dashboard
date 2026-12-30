import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImagePlus, Plus, Save, Settings2, Trash2, X } from 'lucide-react';
import ImageUploader from '../common/ImageUploader';
import { Spinner } from '../common/StateBlocks';
import { useToast } from '../common/ToastProvider';
import SizeManagerDialog from './SizeManagerDialog';
import {
  buildProductPayload,
  createProduct,
  updateProduct,
  validateProductForm,
} from '../../lib/products';
import { getErrorMessage } from '../../lib/supabase';
import { fetchProductSizes } from '../../lib/sizes';
import { resolveMediaUrl, slugify } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  category: '',
  size: '50 ml',
  sku: '',
  price: '',
  compare_at_price: '',
  currency: 'PKR',
  stock_quantity: '0',
  image_url: '',
  images: [],
  badge: '',
  accent_color: '',
  is_active: true,
  is_featured: false,
  is_new_arrival: false,
  is_coming_soon: false,
  coming_soon_sort_order: '0',
  collection_slugs: [],
  sort_order: '0',
};

export function productToForm(product) {
  if (!product) return { ...EMPTY_FORM, images: [] };
  return {
    name: product.name || '',
    slug: product.slug || '',
    description: product.description || '',
    category: product.category || '',
    size: product.size || '50 ml',
    sku: product.sku || '',
    price: product.price === null || product.price === undefined ? '' : String(product.price),
    compare_at_price:
      product.compare_at_price === null || product.compare_at_price === undefined ? '' : String(product.compare_at_price),
    currency: product.currency || 'PKR',
    stock_quantity: String(product.stock_quantity ?? 0),
    image_url: product.image_url || '',
    images: Array.isArray(product.images) ? product.images.filter(Boolean) : [],
    badge: product.badge || '',
    accent_color: product.accent_color || '',
    is_active: Boolean(product.is_active),
    is_featured: Boolean(product.is_featured),
    is_new_arrival: Boolean(product.is_new_arrival),
    is_coming_soon: Boolean(product.is_coming_soon),
    coming_soon_sort_order: String(product.coming_soon_sort_order ?? 0),
    collection_slugs: Array.isArray(product.collection_slugs) ? product.collection_slugs : [],
    sort_order: String(product.sort_order ?? 0),
  };
}

function FormError({ children }) {
  if (!children) return null;
  return <span className="field-error">{children}</span>;
}

export default function ProductForm({ product = null, categories = [] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const isEdit = Boolean(product?.id);
  const [form, setForm] = useState(() => productToForm(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [productSizes, setProductSizes] = useState([]);
  const [sizeManagerOpen, setSizeManagerOpen] = useState(false);
  const [sizeLoadError, setSizeLoadError] = useState('');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [galleryUrl, setGalleryUrl] = useState('');
  const [galleryError, setGalleryError] = useState('');
  const slugRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchProductSizes().then((rows) => { if (active) { setProductSizes(rows); setSizeLoadError(''); } })
      .catch((error) => { if (active) setSizeLoadError(getErrorMessage(error, 'Could not load saved sizes.')); });
    return () => { active = false; };
  }, []);

  const reloadProductSizes = async () => {
    try {
      const rows = await fetchProductSizes({ force: true });
      setProductSizes(rows);
      setSizeLoadError('');
    } catch (error) {
      setSizeLoadError(getErrorMessage(error, 'Could not load saved sizes.'));
    }
  };

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
    setFormError('');
  };

  const handleNameChange = (value) => {
    setForm((current) => {
      const next = { ...current, name: value };
      if (!slugTouched) next.slug = slugify(value);
      return next;
    });
    setErrors((current) => ({ ...current, name: undefined, ...(slugTouched ? {} : { slug: undefined }) }));
    setFormError('');
  };

  const handlePriceChange = (value) => {
    const next = { ...form, price: value };
    // Suggest a compare-at price only when it is empty and user is typing a price.
    setForm(next);
    setErrors((current) => ({ ...current, price: undefined, compare_at_price: undefined }));
    setFormError('');
  };

  const addGalleryImage = () => {
    const url = galleryUrl.trim();
    if (!url) {
      setGalleryError('Paste an image link to add it to the gallery.');
      return;
    }
    if (form.images.includes(url)) {
      setGalleryError('This image is already in the gallery.');
      return;
    }
    setField('images', [...form.images, url]);
    setGalleryUrl('');
    setGalleryError('');
  };

  const removeGalleryImage = (url) => {
    setField('images', form.images.filter((item) => item !== url));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const nextErrors = validateProductForm(form);
    if (form.price === '' || form.price === null || form.price === undefined) {
      nextErrors.price = 'Selling price is required so customers can order this product.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateProduct(product.id, form) : await createProduct(form);
      toast.success(isEdit ? 'Product updated.' : 'Product created.');
      navigate('/products', { state: { highlightId: saved?.id }, replace: false });
    } catch (saveError) {
      const message = getErrorMessage(saveError, 'Could not save the product.');
      const code = saveError?.code;
      const details = `${saveError?.message || ''} ${saveError?.details || ''}`;
      if (code === '23505' || /duplicate key/i.test(details)) {
        if (/slug/i.test(details)) {
          setErrors((current) => ({ ...current, slug: 'This product link name is already used by another product.' }));
          setFormError('A product with this link name already exists. Choose a different link name.');
        } else if (/sku/i.test(details)) {
          setErrors((current) => ({ ...current, sku: 'This SKU is already used by another product.' }));
          setFormError('A product with this SKU already exists. Use a unique SKU or leave it empty.');
        } else {
          setFormError('A product with these unique details already exists.');
        }
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const payloadPreview = buildProductPayload(form);

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      {formError && (
        <div className="rounded-xl border border-[#f3cbc7] bg-[var(--danger-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--danger)]" role="alert">
          {formError}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="grid gap-5">
          <section className="card card-pad">
            <h2 className="section-title">Basic information</h2>
            <p className="mb-5 mt-1 text-[11.5px] text-[var(--muted)]">Name, description and classification shown on the storefront.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field sm:col-span-2">
                <label className="label" htmlFor="product-name">Product name <span className="req">*</span></label>
                <input
                  id="product-name"
                  type="text"
                  className={`input ${errors.name ? 'has-error' : ''}`}
                  placeholder="e.g. Hawas Ice"
                  value={form.name}
                  onChange={(event) => handleNameChange(event.target.value)}
                  aria-invalid={Boolean(errors.name)}
                />
                <FormError>{errors.name}</FormError>
              </div>

              <div className="field">
                <label className="label" htmlFor="product-slug">Product link name <span className="req">*</span></label>
                <input
                  id="product-slug"
                  ref={slugRef}
                  type="text"
                  className={`input ${errors.slug ? 'has-error' : ''}`}
                  placeholder="hawas-ice"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setField('slug', event.target.value.toLowerCase().replace(/\s+/g, '-'));
                  }}
                  onBlur={() => {
                    if (!form.slug && form.name) setField('slug', slugify(form.name));
                  }}
                  aria-invalid={Boolean(errors.slug)}
                />
                {errors.slug ? (
                  <FormError>{errors.slug}</FormError>
                ) : (
                  <span className="hint">Used in product web addresses and links. Lowercase letters, numbers and hyphens.</span>
                )}
              </div>

              <div className="field">
                <label className="label" htmlFor="product-sku">SKU</label>
                <input
                  id="product-sku"
                  type="text"
                  className={`input ${errors.sku ? 'has-error' : ''}`}
                  placeholder="AUR-001"
                  value={form.sku}
                  onChange={(event) => setField('sku', event.target.value)}
                  aria-invalid={Boolean(errors.sku)}
                />
                {errors.sku ? <FormError>{errors.sku}</FormError> : <span className="hint">Optional but must be unique when provided.</span>}
              </div>

              <div className="field">
                <div className="flex items-center justify-between gap-2">
                  <label className="label" htmlFor="product-category">Category <span className="req">*</span></label>
                  <Link to="/categories" className="text-[10.5px] font-semibold text-[var(--gold-dark)] hover:underline">Manage categories</Link>
                </div>
                <select
                  id="product-category"
                  className={`select ${errors.category ? 'has-error' : ''}`}
                  value={form.category}
                  onChange={(event) => setField('category', event.target.value)}
                  aria-invalid={Boolean(errors.category)}
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category.id || category.slug || category.name} value={category.name}>{category.name}</option>
                  ))}
                  {form.category && !categories.some((category) => category.name === form.category) && (
                    <option value={form.category}>{form.category} (currently assigned)</option>
                  )}
                </select>
                {categories.length === 0 && <span className="hint">No categories found. Add one from the Categories page first.</span>}
                <FormError>{errors.category}</FormError>
              </div>

              <div className="field">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="label" htmlFor="product-size">Size</label>
                  <button type="button" className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--gold-dark)] hover:underline" onClick={() => setSizeManagerOpen(true)}><Settings2 size={13}/> Manage sizes</button>
                </div>
                <select id="product-size" className="select" value={form.size} onChange={(event) => setField('size', event.target.value)}>
                  {!productSizes.some((item) => item.name === form.size) && form.size && <option value={form.size}>{form.size} (currently assigned)</option>}
                  {productSizes.filter((item) => item.is_active).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                  {!form.size && <option value="">Select a size</option>}
                </select>
                {sizeLoadError ? <span className="field-error">{sizeLoadError} Use Manage sizes to add saved options.</span> : <span className="hint">Choose a saved size or add one with Manage sizes.</span>}
              </div>

              <div className="field sm:col-span-2">
                <span className="label">Storefront collections</span>
                <p className="hint mb-2">Choose every collection page where this fragrance should appear. Its product category stays separate.</p>
                <div className="grid gap-2 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-2">
                  {categories.filter((item) => item.show_on_homepage || form.collection_slugs.includes(item.slug)).length ? categories
                    .filter((item) => item.show_on_homepage || form.collection_slugs.includes(item.slug))
                    .map((item) => (
                      <label className="checkbox-row" key={item.slug || item.id}>
                        <input
                          type="checkbox"
                          checked={form.collection_slugs.includes(item.slug)}
                          onChange={(event) => {
                            const next = event.target.checked
                              ? [...new Set([...form.collection_slugs, item.slug])]
                              : form.collection_slugs.filter((slug) => slug !== item.slug);
                            setField('collection_slugs', next);
                          }}
                        />
                        <span><strong>{item.name}</strong><small>{item.display_title || 'Collection page'}</small></span>
                      </label>
                    ))
                    : <span className="hint">Create and activate collections from the Categories page first.</span>}
                </div>
              </div>

              <div className="field sm:col-span-2">
                <label className="label" htmlFor="product-description">Description</label>
                <textarea
                  id="product-description"
                  className="textarea"
                  placeholder="Describe the fragrance, its notes and character…"
                  value={form.description}
                  onChange={(event) => setField('description', event.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Pricing &amp; stock</h2>
            <p className="mb-5 mt-1 text-[11.5px] text-[var(--muted)]">Prices are required before the storefront can accept orders for this product.</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="field">
                <label className="label" htmlFor="product-price">Selling price <span className="req">*</span></label>
                <input
                  id="product-price"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className={`input ${errors.price ? 'has-error' : ''}`}
                  placeholder="0.00"
                  value={form.price}
                  onChange={(event) => handlePriceChange(event.target.value)}
                  aria-invalid={Boolean(errors.price)}
                />
                <FormError>{errors.price}</FormError>
              </div>

              <div className="field">
                <label className="label" htmlFor="product-compare">Compare-at price</label>
                <input
                  id="product-compare"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className={`input ${errors.compare_at_price ? 'has-error' : ''}`}
                  placeholder="Optional original price"
                  value={form.compare_at_price}
                  onChange={(event) => setField('compare_at_price', event.target.value)}
                  aria-invalid={Boolean(errors.compare_at_price)}
                />
                {errors.compare_at_price ? (
                  <FormError>{errors.compare_at_price}</FormError>
                ) : (
                  <span className="hint">Shown struck-through next to the selling price.</span>
                )}
              </div>

              <div className="field">
                <label className="label" htmlFor="product-currency">Currency</label>
                <select
                  id="product-currency"
                  className="select"
                  value={form.currency}
                  onChange={(event) => setField('currency', event.target.value)}
                >
                  {['PKR', 'USD', 'AED', 'GBP', 'EUR', 'SAR'].map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="product-stock">Stock quantity <span className="req">*</span></label>
                <input
                  id="product-stock"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  className={`input ${errors.stock_quantity ? 'has-error' : ''}`}
                  value={form.stock_quantity}
                  onChange={(event) => setField('stock_quantity', event.target.value)}
                  aria-invalid={Boolean(errors.stock_quantity)}
                />
                {errors.stock_quantity ? (
                  <FormError>{errors.stock_quantity}</FormError>
                ) : (
                  <span className="hint">0 marks the product as out of stock on the storefront.</span>
                )}
              </div>

              <div className="field">
                <label className="label" htmlFor="product-badge">Badge</label>
                <input
                  id="product-badge"
                  type="text"
                  className="input"
                  placeholder="e.g. New, Best Seller"
                  value={form.badge}
                  onChange={(event) => setField('badge', event.target.value)}
                />
                <span className="hint">Assign this product to Pocket Tester Collection to show it in the homepage Pocket testers section. A TESTER badge also includes it.</span>
              </div>

              <div className="field">
                <label className="label" htmlFor="product-sort">Sort order</label>
                <input
                  id="product-sort"
                  type="number"
                  step="1"
                  inputMode="numeric"
                  className={`input ${errors.sort_order ? 'has-error' : ''}`}
                  value={form.sort_order}
                  onChange={(event) => setField('sort_order', event.target.value)}
                  aria-invalid={Boolean(errors.sort_order)}
                />
                {errors.sort_order ? <FormError>{errors.sort_order}</FormError> : <span className="hint">Lower numbers appear first.</span>}
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Media</h2>
            <p className="mb-5 mt-1 text-[11.5px] text-[var(--muted)]">Upload an image or paste an existing image link.</p>
            <div className="grid gap-5 lg:grid-cols-2">
              <ImageUploader
                label="Primary image"
                value={form.image_url}
                onChange={(value) => setField('image_url', value)}
                folder="products"
                previewClassName="aspect-[4/3] w-full object-contain p-3"
                helperText="Shown on product cards, cart, checkout and order emails. Max 5 MB."
              />

              <div className="field">
                <span className="label">Gallery images</span>
                <div className="rounded-xl border border-[var(--line-strong)] bg-white p-3">
                  {form.images.length === 0 ? (
                    <div className="flex min-h-[128px] flex-col items-center justify-center gap-2 rounded-lg bg-[#fcfbf8] px-4 py-5 text-center text-[var(--muted)]">
                      <ImagePlus size={22} strokeWidth={1.5} className="text-[var(--gold-dark)]" />
                      <span className="text-xs">No gallery images yet</span>
                    </div>
                  ) : (
                    <ul className="grid grid-cols-3 gap-2.5">
                      {form.images.map((url) => (
                        <li key={url} className="group relative overflow-hidden rounded-lg border border-[var(--line)] bg-[#f2efe8]">
                          <img src={resolveMediaUrl(url)} alt="" className="aspect-square w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeGalleryImage(url)}
                            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md bg-black/65 text-white opacity-0 transition-opacity hover:bg-black group-hover:opacity-100 focus-visible:opacity-100"
                            aria-label="Remove gallery image"
                          >
                            <X size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      inputMode="url"
                      className="input"
                      placeholder="https://… or /images/gallery-photo.jpeg"
                      value={galleryUrl}
                      onChange={(event) => { setGalleryUrl(event.target.value); setGalleryError(''); }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addGalleryImage();
                        }
                      }}
                    />
                    <button type="button" className="btn btn-outline shrink-0" onClick={addGalleryImage}>
                      <Plus size={14} /> Add
                    </button>
                  </div>
                  {galleryError ? <span className="field-error mt-2 block">{galleryError}</span> : <span className="hint mt-2 block">Optional extra images for the product detail view.</span>}
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="grid gap-4 xl:sticky xl:top-[92px]">
          <section className="card card-pad">
            <h2 className="section-title">Visibility</h2>
            <div className="mt-4 grid gap-2.5">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => setField('is_active', event.target.checked)}
                />
                <span>
                  <strong>Active on storefront</strong>
                  <small>Hidden products are only visible in this dashboard.</small>
                </span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(event) => setField('is_featured', event.target.checked)}
                />
                <span>
                  <strong>Featured product</strong>
                  <small>Shown in the homepage featured fragrance showcase.</small>
                </span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_new_arrival}
                  onChange={(event) => setField('is_new_arrival', event.target.checked)}
                />
                <span>
                  <strong>New arrival</strong>
                  <small>Shown in the homepage new arrivals shelf.</small>
                </span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_coming_soon}
                  onChange={(event) => setField('is_coming_soon', event.target.checked)}
                />
                <span>
                  <strong>Coming soon</strong>
                  <small>Turn on to show this product in Coming Soon at any size. Set Sort order to choose its position.</small>
                </span>
              </label>
              {form.is_coming_soon && <div className="field rounded-xl border border-[var(--line)] bg-[#fcfbf8] p-3">
                <label className="label" htmlFor="product-coming-soon-order">Coming Soon order</label>
                <input id="product-coming-soon-order" type="number" min="0" step="1" className="input mt-1" value={form.coming_soon_sort_order} onChange={(event) => setField('coming_soon_sort_order', event.target.value)} />
                <span className="hint">Lower numbers appear first in the Coming Soon sections. This is separate from the regular product sort order.</span>
              </div>}
            </div>

            <div className="field mt-4">
              <label className="label" htmlFor="product-accent">Accent colour</label>
              <div className="flex items-center gap-2.5">
                <input
                  id="product-accent"
                  type="text"
                  className="input"
                  placeholder="#c6a45b"
                  value={form.accent_color}
                  onChange={(event) => setField('accent_color', event.target.value)}
                />
                <span
                  className="h-10 w-10 shrink-0 rounded-lg border border-[var(--line-strong)]"
                  style={{ background: /^#[0-9a-f]{6}$/i.test(form.accent_color) ? form.accent_color : '#e8e4dc' }}
                  title="Accent colour preview"
                />
              </div>
              <span className="hint">Hex colour used as the product backdrop on the storefront.</span>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Preview</h2>
            <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--line)] bg-[#f5f2ec]">
              <div
                className="flex aspect-[4/3] items-center justify-center p-4"
                style={{ background: /^#[0-9a-f]{6}$/i.test(form.accent_color) ? form.accent_color : '#ece7dd' }}
              >
                {form.image_url ? (
                  <img src={resolveMediaUrl(form.image_url)} alt="" className="h-full w-full object-contain drop-shadow-lg" />
                ) : (
                  <span className="text-[11px] font-medium text-[var(--ink-soft)]/50">Product image preview</span>
                )}
              </div>
              <div className="bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-[21px] font-semibold leading-tight text-[var(--ink)]">{form.name || 'Product name'}</p>
                  {form.badge && <span className="badge badge-gold">{form.badge}</span>}
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">{form.category || 'Category'} · {form.size || 'Size'}</p>
                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className="text-[13px] font-semibold text-[var(--ink)]">
                    {payloadPreview.price === null ? 'Price not set' : `${form.currency} ${Number(payloadPreview.price).toLocaleString()}`}
                  </span>
                  {payloadPreview.compare_at_price ? (
                    <span className="text-[11px] text-[var(--muted)] line-through">
                      {form.currency} {Number(payloadPreview.compare_at_price).toLocaleString()}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className={`badge ${form.is_active ? 'badge-success' : 'badge-neutral'}`}>{form.is_active ? 'Active' : 'Hidden'}</span>
                  <span className={`badge ${Number(form.stock_quantity || 0) <= 0 ? 'badge-danger' : Number(form.stock_quantity || 0) <= 5 ? 'badge-warning' : 'badge-neutral'}`}>
                    {Number(form.stock_quantity || 0) <= 0 ? 'Out of stock' : `${Number(form.stock_quantity || 0)} in stock`}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-2.5 sm:flex-row xl:flex-col">
            <button type="submit" className="btn btn-primary btn-lg flex-1" disabled={saving}>
              {saving ? <Spinner size={15} /> : <Save size={15} />}
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
            </button>
            <Link to="/products" className={`btn btn-outline btn-lg flex-1 ${saving ? 'pointer-events-none opacity-55' : ''}`}>
              Cancel
            </Link>
            {isEdit && (
              <p className="flex items-center justify-center gap-1.5 text-center text-[10.5px] text-[var(--muted)]">
                <Trash2 size={11} /> Delete is available from the Products list with confirmation.
              </p>
            )}
          </div>
        </aside>
      </div>
      {sizeManagerOpen && <SizeManagerDialog onClose={() => setSizeManagerOpen(false)} onChanged={reloadProductSizes}/>}
    </form>
  );
}
