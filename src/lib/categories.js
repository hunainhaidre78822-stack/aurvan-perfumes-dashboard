import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';
import { slugify } from '../utils/format';

function invalidateCategories() { invalidateCache('categories:', 'products:', 'dashboard'); }

async function fetchCategoriesFresh() {
  const { data, error } = await requireSupabase().from('product_categories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export function fetchCategories({ force = false, onBackground } = {}) {
  return cachedFetch('categories:list', fetchCategoriesFresh, { ttl: 20000, staleTtl: 600000, force, onBackground });
}

function normalizeCategory(input) {
  const name = String(input.name || '').trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Enter a category name.');
  const slug = slugify(name);
  if (!slug) throw new Error('Use a category name containing letters or numbers.');
  return {
    name, slug,
    display_title: String(input.display_title || '').trim() || null,
    caption: String(input.caption || '').trim() || null,
    image_url: String(input.image_url || '').trim() || null,
    target_url: String(input.target_url || '#bestsellers').trim() || '#bestsellers',
    sort_order: Math.max(0, Number.parseInt(input.sort_order, 10) || 0),
    show_on_homepage: Boolean(input.show_on_homepage),
    is_active: Boolean(input.is_active),
    updated_at: new Date().toISOString(),
  };
}

export async function createCategory(input) {
  const { data, error } = await requireSupabase().from('product_categories').insert(normalizeCategory(input)).select('*').single();
  if (error) throw error;
  invalidateCategories();
  return data;
}

export async function updateCategory(id, input, previousName) {
  const payload = normalizeCategory(input);
  const { data, error } = await requireSupabase().from('product_categories').update(payload).eq('id', id).select('*').single();
  if (error) throw error;
  if (previousName && previousName !== payload.name) {
    const { error: productsError } = await requireSupabase().from('products').update({ category: payload.name }).eq('category', previousName);
    if (productsError) throw productsError;
  }
  invalidateCategories();
  return data;
}

export async function deleteCategory(id, name) {
  const client = requireSupabase();
  const { count, error: countError } = await client.from('products').select('id', { count: 'exact', head: true }).eq('category', name);
  if (countError) throw countError;
  if ((count || 0) > 0) throw new Error(`This category is assigned to ${count} product(s). Reassign those products before deleting it.`);
  const { error } = await client.from('product_categories').delete().eq('id', id);
  if (error) throw error;
  invalidateCategories();
}
