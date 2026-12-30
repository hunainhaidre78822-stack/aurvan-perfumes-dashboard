import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';

export const LOW_STOCK_THRESHOLD = 5;

const PRODUCTS_TTL_MS = 20000;
const PRODUCTS_STALE_MS = 600000;

function invalidateProducts() {
  invalidateCache('products:', 'dashboard');
}

async function fetchProductsFresh() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('products')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

export function fetchProducts({ force = false, onBackground } = {}) {
  return cachedFetch('products:list', fetchProductsFresh, {
    ttl: PRODUCTS_TTL_MS, staleTtl: PRODUCTS_STALE_MS, force, onBackground,
  });
}

async function fetchProductFresh(id) {
  const client = requireSupabase();
  const { data, error } = await client.from('products').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export function fetchProduct(id, { force = false, onBackground } = {}) {
  return cachedFetch(`products:item:${id}`, () => fetchProductFresh(id), {
    ttl: PRODUCTS_TTL_MS, staleTtl: PRODUCTS_STALE_MS, force, onBackground,
  });
}

function normalizeNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function buildProductPayload(form) {
  const images = Array.isArray(form.images)
    ? form.images.map((item) => String(item).trim()).filter(Boolean)
    : [];
  return {
    slug: String(form.slug || '').trim().toLowerCase(),
    name: String(form.name || '').trim(),
    description: String(form.description || '').trim() || null,
    category: String(form.category || '').trim() || 'Eau de Parfum',
    size: String(form.size || '').trim() || '50 ml',
    sku: String(form.sku || '').trim() || null,
    price: normalizeNumber(form.price),
    compare_at_price: normalizeNumber(form.compare_at_price),
    currency: String(form.currency || 'PKR').trim().toUpperCase() || 'PKR',
    stock_quantity: Math.max(0, Math.trunc(Number(form.stock_quantity || 0))),
    image_url: String(form.image_url || '').trim() || null,
    images,
    badge: String(form.badge || '').trim() || null,
    accent_color: String(form.accent_color || '').trim() || null,
    is_active: Boolean(form.is_active),
    is_featured: Boolean(form.is_featured),
    is_new_arrival: Boolean(form.is_new_arrival),
    is_coming_soon: Boolean(form.is_coming_soon),
    coming_soon_sort_order: Math.max(0, Math.trunc(Number(form.coming_soon_sort_order || 0))),
    collection_slugs: Array.isArray(form.collection_slugs) ? [...new Set(form.collection_slugs.filter(Boolean))] : [],
    sort_order: Number.isFinite(Number(form.sort_order)) ? Math.trunc(Number(form.sort_order)) : 0,
  };
}

export function validateProductForm(form) {
  const errors = {};
  if (!String(form.name || '').trim()) errors.name = 'Product name is required.';
  const slug = String(form.slug || '').trim();
  if (!slug) errors.slug = 'Product link name is required.';
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = 'Use lowercase letters, numbers and hyphens only (e.g. hawas-ice).';
  if (!String(form.category || '').trim()) errors.category = 'Category is required.';
  if (form.price !== '' && form.price !== null && form.price !== undefined) {
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) errors.price = 'Price must be zero or a positive number.';
  }
  if (form.compare_at_price !== '' && form.compare_at_price !== null && form.compare_at_price !== undefined) {
    const compare = Number(form.compare_at_price);
    if (!Number.isFinite(compare) || compare < 0) errors.compare_at_price = 'Compare-at price must be zero or positive.';
  }
  if (form.price !== '' && form.price !== null && form.compare_at_price !== '' && form.compare_at_price !== null && form.compare_at_price !== undefined) {
    const price = Number(form.price);
    const compare = Number(form.compare_at_price);
    if (Number.isFinite(price) && Number.isFinite(compare) && compare > 0 && compare < price) {
      errors.compare_at_price = 'Compare-at price should be higher than the selling price.';
    }
  }
  if (!Number.isFinite(Number(form.stock_quantity)) || Number(form.stock_quantity) < 0 || !Number.isInteger(Number(form.stock_quantity))) {
    errors.stock_quantity = 'Stock must be a whole number, zero or greater.';
  }
  if (!Number.isFinite(Number(form.sort_order)) || !Number.isInteger(Number(form.sort_order))) {
    errors.sort_order = 'Sort order must be a whole number.';
  }
  return errors;
}

export async function createProduct(form) {
  const client = requireSupabase();
  const payload = buildProductPayload(form);
  const { data, error } = await client.from('products').insert(payload).select('*').single();
  if (error) throw error;
  invalidateProducts();
  return data;
}

export async function updateProduct(id, form) {
  const client = requireSupabase();
  const payload = buildProductPayload(form);
  const { data, error } = await client.from('products').update(payload).eq('id', id).select('*').single();
  if (error) throw error;
  invalidateProducts();
  return data;
}

export async function setProductActive(id, isActive) {
  const client = requireSupabase();
  const { data, error } = await client.from('products').update({ is_active: isActive }).eq('id', id).select('*').single();
  if (error) throw error;
  invalidateProducts();
  return data;
}

export async function deleteProduct(id) {
  const client = requireSupabase();
  const { count, error: refError } = await client
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', id);
  if (refError) throw refError;
  if ((count || 0) > 0) {
    throw new Error('This product appears in existing orders and cannot be deleted. Hide it from the store instead.');
  }
  const { error } = await client.from('products').delete().eq('id', id);
  if (error) throw error;
  invalidateProducts();
}

export function stockState(product, threshold = LOW_STOCK_THRESHOLD) {
  const stock = Number(product?.stock_quantity || 0);
  if (stock <= 0) return { key: 'out', label: 'Out of stock', tone: 'danger' };
  if (stock <= threshold) return { key: 'low', label: `Low stock · ${stock}`, tone: 'warning' };
  return { key: 'in', label: `${stock} in stock`, tone: 'success' };
}
