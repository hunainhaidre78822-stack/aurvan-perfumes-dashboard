import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';

const PROMOTIONS_TTL_MS = 20000;
const PROMOTIONS_STALE_MS = 600000;

function invalidatePromotions() {
  invalidateCache('promotions:');
}

export const PROMOTION_PLACEMENTS = [
  { value: 'hero', label: 'Hero', description: 'Large hero banner near the top of the homepage.' },
  { value: 'mid_page', label: 'Mid-page', description: 'Promotional strip between homepage sections.' },
  { value: 'popup', label: 'Popup', description: 'Timed popup shown after a short delay.' },
];

export function placementLabel(value) {
  return PROMOTION_PLACEMENTS.find((item) => item.value === value)?.label || value || '—';
}

async function fetchPromotionsFresh() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('promotion_banners')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export function fetchPromotions({ force = false, onBackground } = {}) {
  return cachedFetch('promotions:list', fetchPromotionsFresh, {
    ttl: PROMOTIONS_TTL_MS, staleTtl: PROMOTIONS_STALE_MS, force, onBackground,
  });
}

async function fetchPromotionFresh(id) {
  const client = requireSupabase();
  const { data, error } = await client.from('promotion_banners').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export function fetchPromotion(id, { force = false, onBackground } = {}) {
  return cachedFetch(`promotions:item:${id}`, () => fetchPromotionFresh(id), {
    ttl: PROMOTIONS_TTL_MS, staleTtl: PROMOTIONS_STALE_MS, force, onBackground,
  });
}

function toIsoOrNull(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function buildPromotionPayload(form) {
  return {
    title: String(form.title || '').trim(),
    subtitle: String(form.subtitle || '').trim() || null,
    image_url: String(form.image_url || '').trim() || null,
    mobile_image_url: String(form.mobile_image_url || '').trim() || null,
    cta_label: String(form.cta_label || '').trim() || null,
    cta_url: String(form.cta_url || '').trim() || null,
    placement: form.placement || 'mid_page',
    sort_order: Number.isFinite(Number(form.sort_order)) ? Math.trunc(Number(form.sort_order)) : 0,
    is_active: Boolean(form.is_active),
    starts_at: toIsoOrNull(form.starts_at),
    ends_at: toIsoOrNull(form.ends_at),
  };
}

export function validatePromotionForm(form) {
  const errors = {};
  if (!String(form.title || '').trim()) errors.title = 'Banner title is required.';
  if (!form.placement) errors.placement = 'Choose a placement.';
  if (!['hero', 'mid_page', 'popup'].includes(form.placement)) errors.placement = 'Choose a valid placement.';
  if (form.cta_label && String(form.cta_label).trim() && !String(form.cta_url || '').trim()) {
    errors.cta_url = 'Add a destination link for the button, or clear the button text.';
  }
  if (form.cta_url && String(form.cta_url).trim() && !String(form.cta_label || '').trim()) {
    errors.cta_label = 'Add button text for this destination link, or clear the link.';
  }
  const ctaUrl = String(form.cta_url || '').trim();
  if (ctaUrl && !/^(https?:\/\/|\/|#)/i.test(ctaUrl)) {
    errors.cta_url = 'Use a full https:// address or a page path starting with /.';
  }
  let start = null;
  let end = null;
  if (form.starts_at) {
    start = new Date(form.starts_at).getTime();
    if (!Number.isFinite(start)) errors.starts_at = 'Enter a valid start date and time.';
  }
  if (form.ends_at) {
    end = new Date(form.ends_at).getTime();
    if (!Number.isFinite(end)) errors.ends_at = 'Enter a valid end date and time.';
  }
  if (Number.isFinite(start) && Number.isFinite(end) && end <= start) {
    errors.ends_at = 'End date must be after the start date.';
  }
  if (!Number.isFinite(Number(form.sort_order)) || !Number.isInteger(Number(form.sort_order))) {
    errors.sort_order = 'Sort order must be a whole number.';
  }
  return errors;
}

export function getPromotionState(promotion) {
  if (!promotion) return { key: 'paused', label: 'Paused', tone: 'neutral' };
  if (!promotion.is_active) return { key: 'paused', label: 'Paused', tone: 'neutral' };
  const now = Date.now();
  const starts = promotion.starts_at ? new Date(promotion.starts_at).getTime() : null;
  const ends = promotion.ends_at ? new Date(promotion.ends_at).getTime() : null;
  if (Number.isFinite(starts) && starts > now) return { key: 'scheduled', label: 'Scheduled', tone: 'info' };
  if (Number.isFinite(ends) && ends <= now) return { key: 'expired', label: 'Expired', tone: 'warning' };
  return { key: 'live', label: 'Live', tone: 'success' };
}

export async function createPromotion(form) {
  const client = requireSupabase();
  const { data, error } = await client.from('promotion_banners').insert(buildPromotionPayload(form)).select('*').single();
  if (error) throw error;
  invalidatePromotions();
  return data;
}

export async function updatePromotion(id, form) {
  const client = requireSupabase();
  const { data, error } = await client.from('promotion_banners').update(buildPromotionPayload(form)).eq('id', id).select('*').single();
  if (error) throw error;
  invalidatePromotions();
  return data;
}

export async function setPromotionActive(id, isActive) {
  const client = requireSupabase();
  const { data, error } = await client.from('promotion_banners').update({ is_active: isActive }).eq('id', id).select('*').single();
  if (error) throw error;
  invalidatePromotions();
  return data;
}

export async function deletePromotion(id) {
  const client = requireSupabase();
  const { error } = await client.from('promotion_banners').delete().eq('id', id);
  if (error) throw error;
  invalidatePromotions();
}
