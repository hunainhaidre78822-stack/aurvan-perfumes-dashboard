import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';
import { slugify } from '../utils/format';

function invalidateCategories() {
  invalidateCache('categories:', 'products:', 'dashboard');
}

async function fetchCategoriesFresh() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('product_categories')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export function fetchCategories({ force = false, onBackground } = {}) {
  return cachedFetch('categories:list', fetchCategoriesFresh, {
    ttl: 20000,
    staleTtl: 600000,
    force,
    onBackground,
  });
}

export async function createCategory(name) {
  const client = requireSupabase();
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Enter a category name.');
  const slug = slugify(cleanName);
  if (!slug) throw new Error('Use a category name containing letters or numbers.');
  const { data, error } = await client
    .from('product_categories')
    .insert({ name: cleanName, slug, is_active: true })
    .select('*')
    .single();
  if (error) throw error;
  invalidateCategories();
  return data;
}

export async function updateCategory(id, name, previousName) {
  const client = requireSupabase();
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Enter a category name.');
  const slug = slugify(cleanName);
  if (!slug) throw new Error('Use a category name containing letters or numbers.');

  const { data, error } = await client
    .from('product_categories')
    .update({ name: cleanName, slug, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;

  if (previousName && previousName !== cleanName) {
    const { error: productsError } = await client
      .from('products')
      .update({ category: cleanName })
      .eq('category', previousName);
    if (productsError) throw productsError;
  }
  invalidateCategories();
  return data;
}

export async function deleteCategory(id, name) {
  const client = requireSupabase();
  const { count, error: countError } = await client
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category', name);
  if (countError) throw countError;
  if ((count || 0) > 0) {
    throw new Error(`This category is assigned to ${count} product(s). Reassign those products before deleting it.`);
  }
  const { error } = await client.from('product_categories').delete().eq('id', id);
  if (error) throw error;
  invalidateCategories();
}
