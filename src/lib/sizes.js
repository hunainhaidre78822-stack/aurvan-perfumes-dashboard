import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';

function invalidateSizes() {
  invalidateCache('sizes:', 'products:', 'dashboard');
}

async function fetchProductSizesFresh() {
  const { data, error } = await requireSupabase()
    .from('product_sizes')
    .select('id,name,sort_order,is_active')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export function fetchProductSizes({ force = false } = {}) {
  return cachedFetch('sizes:list', fetchProductSizesFresh, {
    ttl: 20000, staleTtl: 600000, force,
  });
}

export async function createProductSize(value) {
  const name = String(value || '').trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Enter a size.');
  const { data, error } = await requireSupabase()
    .from('product_sizes')
    .insert({ name, sort_order: 100 })
    .select('id,name,sort_order,is_active')
    .single();
  if (error) throw error;
  invalidateSizes();
  return data;
}

export async function deleteProductSize(id, name) {
  const client = requireSupabase();
  const { count, error: countError } = await client
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('size', name);
  if (countError) throw countError;
  if ((count || 0) > 0) {
    throw new Error(`This size is assigned to ${count} product(s). Change those products to another size first.`);
  }
  const { error } = await client.from('product_sizes').delete().eq('id', id);
  if (error) throw error;
  invalidateSizes();
}
