import { useEffect, useRef } from 'react';
import { isSupabaseConfigured, requireSupabase } from '../lib/supabase';
import { invalidateCache } from '../lib/cache';

// Which cached resources can be affected when a table changes.
const TABLE_CACHE_PREFIXES = {
  products: ['products:', 'dashboard'],
  product_categories: ['categories:'],
  orders: ['orders:', 'customers:', 'dashboard'],
  order_items: ['orders:', 'customers:', 'dashboard'],
  promotion_banners: ['promotions:'],
  customer_profiles: ['customers:', 'dashboard'],
};

export function invalidateCachesForTable(table) {
  const prefixes = TABLE_CACHE_PREFIXES[table];
  if (prefixes) invalidateCache(...prefixes);
}

/**
 * Subscribe to Supabase Realtime changes on one or more public tables and invoke
 * `onChange` (debounced) whenever something changes. Changed tables have their
 * cached copies dropped first so the next load fetches fresh data.
 *
 * Regaining focus only re-runs `onChange`; the data layer then decides between
 * an instant cached response, a background refresh (stale-while-revalidate) or
 * a fresh request, so returning to the tab does not spam the API.
 */
export function useRealtimeRefresh(tables, onChange, { refreshOnFocus = true } = {}) {
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;
  const tableKey = Array.isArray(tables) ? tables.join(',') : String(tables || '');

  useEffect(() => {
    if (!isSupabaseConfigured || !tableKey) return undefined;
    const client = requireSupabase();
    const tableList = tableKey.split(',').map((t) => t.trim()).filter(Boolean);
    let timer;

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => callbackRef.current?.(), 350);
    };

    const channel = client.channel(`admin-realtime-${tableKey}-${Math.random().toString(36).slice(2, 8)}`);
    tableList.forEach((table) => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        invalidateCachesForTable(payload?.table || table);
        schedule();
      });
    });
    channel.subscribe();

    const onFocus = () => {
      if (document.visibilityState === 'visible') callbackRef.current?.();
    };
    if (refreshOnFocus) {
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onFocus);
    }

    return () => {
      window.clearTimeout(timer);
      if (refreshOnFocus) {
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onFocus);
      }
      client.removeChannel(channel);
    };
  }, [tableKey, refreshOnFocus]);
}
