import { requireSupabase } from './supabase';
import { cachedFetch, invalidateCache } from './cache';

const ORDER_SELECT = '*, order_items(*)';
const ORDERS_TTL_MS = 15000;
const ORDERS_STALE_MS = 600000;

function normalizeOrder(order) {
  return { ...order, order_items: [...(order.order_items || [])].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))) };
}

function invalidateOrders() {
  invalidateCache('orders:', 'customers:', 'dashboard');
}

async function fetchOrdersFresh() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select(ORDER_SELECT)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(normalizeOrder);
}

export function fetchOrders({ force = false, onBackground } = {}) {
  return cachedFetch('orders:list', fetchOrdersFresh, {
    ttl: ORDERS_TTL_MS, staleTtl: ORDERS_STALE_MS, force, onBackground,
  });
}

async function fetchOrderFresh(id) {
  const client = requireSupabase();
  const { data, error } = await client.from('orders').select(ORDER_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeOrder(data);
}

export function fetchOrder(id, { force = false, onBackground } = {}) {
  return cachedFetch(`orders:item:${id}`, () => fetchOrderFresh(id), {
    ttl: ORDERS_TTL_MS, staleTtl: ORDERS_STALE_MS, force, onBackground,
  });
}

const STATUS_TIMESTAMP_FIELDS = {
  confirmed: 'confirmed_at',
  delivered: 'delivered_at',
};

export async function updateOrderPaymentStatus(order, paymentStatus) {
  const client = requireSupabase();
  if (String(order?.payment_method || '').toLowerCase() !== 'cod') {
    throw new Error('Manual payment updates are only available for Cash on Delivery orders.');
  }
  if (!['paid', 'unpaid'].includes(String(paymentStatus).toLowerCase())) {
    throw new Error('Payment status must be Paid or Unpaid.');
  }
  if (String(order?.payment_status || '').toLowerCase() === 'refunded') {
    throw new Error('A refunded order payment status cannot be changed.');
  }
  const { data, error } = await client
    .from('orders')
    .update({ payment_status: paymentStatus })
    .eq('id', order.id)
    .eq('payment_method', 'cod')
    .select(ORDER_SELECT)
    .single();
  if (error) throw error;
  invalidateOrders();
  return normalizeOrder(data);
}

export async function updateOrderStatus(orderId, status) {
  const client = requireSupabase();
  const patch = { status };
  const timestampField = STATUS_TIMESTAMP_FIELDS[status];
  if (timestampField) patch[timestampField] = new Date().toISOString();

  const { data, error } = await client
    .from('orders')
    .update(patch)
    .eq('id', orderId)
    .select(ORDER_SELECT)
    .single();
  if (error) throw error;
  invalidateOrders();
  return data;
}

function friendlyEmailError(rawMessage) {
  const message = String(rawMessage || '').trim();
  if (!message) return 'The email notification could not be sent.';
  if (/Missing Supabase Edge Function secrets:/i.test(message)) {
    return message + ' The order status was saved; add these secrets under Supabase → Edge Functions → Secrets, then use Resend email.';
  }
  if (/smtp[^.]*(not configured|missing|not set)|not configured yet|missing .*secret/i.test(message)) {
    return 'The order-email function is missing its SMTP Edge Function secrets. Supabase Auth SMTP is separate. The order status was saved; add the SMTP secrets under Edge Functions → Secrets, then use Resend email.';
  }
  if (/failed to fetch|networkerror|load failed|fetch failed|timed out|timeout/i.test(message)) {
    return 'The email service could not be reached. The order update was saved — please check your connection and try resending.';
  }
  if (/rate limit|too many requests/i.test(message)) {
    return 'The email service is busy right now. The order update was saved — please try resending in a moment.';
  }
  if (/edge function|function returned|non-2xx|status code|econn|enotfound|smtp|host|port|auth|tls|ssl|html|<html/i.test(message)) {
    return 'The email service returned an error. The order update was saved — please try resending, or contact your website administrator if it keeps failing.';
  }
  return message;
}

async function extractFunctionError(error) {
  const context = error?.context;
  if (context) {
    try {
      const response = typeof context.clone === 'function' ? context.clone() : context;
      if (response && typeof response.json === 'function') {
        const body = await response.json();
        if (body?.error) return friendlyEmailError(body.error);
        if (body?.message) return friendlyEmailError(body.message);
      }
    } catch {
      /* response body was not JSON */
    }
  }
  return friendlyEmailError(error?.message || 'The email notification could not be sent.');
}

/**
 * Calls the existing Supabase Edge Function `order-email`.
 * Supported events: new_order, order_confirmed, order_delivered.
 * Never throws — always returns { sent, error } so callers can keep the saved
 * order status and report email failure separately.
 */
export async function sendOrderEmail(event, orderId) {
  const client = requireSupabase();
  try {
    const { data, error } = await client.functions.invoke('order-email', {
      body: { event, order_id: orderId },
    });
    if (error) {
      return { sent: false, error: await extractFunctionError(error) };
    }
    if (data && (data.error || data.ok === false || data.success === false)) {
      return { sent: false, error: friendlyEmailError(data.error || data.message || 'The email service reported a failure.') };
    }
    return { sent: true, error: null, data };
  } catch (error) {
    return { sent: false, error: friendlyEmailError(error?.message || 'The email notification could not be sent.') };
  }
}

/**
 * Saves the new status first, then triggers the relevant customer email.
 * If the email fails, the status change is preserved and the error is returned.
 */
export async function changeOrderStatus(order, nextStatus) {
  const updated = await updateOrderStatus(order.id, nextStatus);
  const emailEvent = nextStatus === 'confirmed' ? 'order_confirmed' : nextStatus === 'delivered' ? 'order_delivered' : null;
  let email = null;
  if (emailEvent) {
    email = await sendOrderEmail(emailEvent, order.id);
  }
  return { order: updated, email };
}


export async function reviewSafepayCancellation(orderId, decision, note = '') {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('safepay-cancellation', {
    body: { order_id: orderId, decision, note },
  });
  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || 'Cancellation review failed.');
  invalidateOrders();
  return data;
}
