import { requireSupabase } from './supabase';
import { cachedFetch } from './cache';

const NON_SPENDING_STATUSES = new Set(['cancelled', 'refunded']);
const CUSTOMERS_TTL_MS = 20000;
const CUSTOMERS_STALE_MS = 600000;

function firstReadableCity(orders) {
  return orders.map((order) => order.shipping_address?.city).find((value) => {
    const city = String(value || '').trim();
    return city && !/^\\+?[\\d\\s()-]+$/.test(city);
  }) || '';
}

function summarizeOrders(orders) {
  const validSpend = orders.filter((order) => !NON_SPENDING_STATUSES.has(order.status));
  return {
    totalOrders: orders.length,
    totalSpent: validSpend.reduce((sum, order) => sum + Number(order.grand_total || 0), 0),
    lastOrderAt: orders.reduce((latest, order) => {
      if (!latest) return order.created_at;
      return new Date(order.created_at) > new Date(latest) ? order.created_at : latest;
    }, null),
  };
}

/**
 * Builds the customer list from customer_profiles + orders. Admin RLS grants
 * read access to both tables; no auth/users credentials are exposed.
 */
async function fetchCustomersFresh() {
  const client = requireSupabase();
  const [profilesResult, ordersResult] = await Promise.all([
    client.from('customer_profiles').select('*').order('created_at', { ascending: false }),
    client
      .from('orders')
      .select('id, user_id, order_number, status, grand_total, created_at, shipping_name, shipping_phone, shipping_address, customer_email')
      .order('created_at', { ascending: false }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (ordersResult.error) throw ordersResult.error;

  const orders = ordersResult.data || [];
  const ordersByUser = new Map();
  orders.forEach((order) => {
    if (!order.user_id) return;
    const list = ordersByUser.get(order.user_id) || [];
    list.push(order);
    ordersByUser.set(order.user_id, list);
  });

  const customers = new Map();
  (profilesResult.data || []).forEach((profile) => {
    const customerOrders = ordersByUser.get(profile.id) || [];
    customers.set(profile.id, {
      id: profile.id,
      fullName: profile.full_name || customerOrders[0]?.shipping_name || '',
      email: profile.email || customerOrders[0]?.customer_email || '',
      phone: profile.phone || customerOrders[0]?.shipping_phone || '',
      city: profile.city || firstReadableCity(customerOrders),
      province: profile.province || '',
      country: profile.country || 'Pakistan',
      addressLine1: profile.address_line1 || '',
      addressLine2: profile.address_line2 || '',
      postalCode: profile.postal_code || '',
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
      orders: customerOrders,
      ...summarizeOrders(customerOrders),
    });
  });

  // Include any order customers that do not have a profile row yet.
  orders.forEach((order) => {
    if (!order.user_id || customers.has(order.user_id)) return;
    const customerOrders = ordersByUser.get(order.user_id) || [];
    customers.set(order.user_id, {
      id: order.user_id,
      fullName: order.shipping_name || '',
      email: order.customer_email || '',
      phone: order.shipping_phone || '',
      city: '',
      province: '',
      country: 'Pakistan',
      addressLine1: '',
      addressLine2: '',
      postalCode: '',
      createdAt: customerOrders[customerOrders.length - 1]?.created_at || order.created_at,
      updatedAt: order.created_at,
      orders: customerOrders,
      ...summarizeOrders(customerOrders),
    });
  });

  return [...customers.values()].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

export function fetchCustomers({ force = false, onBackground } = {}) {
  return cachedFetch('customers:list', fetchCustomersFresh, {
    ttl: CUSTOMERS_TTL_MS, staleTtl: CUSTOMERS_STALE_MS, force, onBackground,
  });
}

async function fetchCustomerFresh(id) {
  const client = requireSupabase();
  const [profileResult, ordersResult] = await Promise.all([
    client.from('customer_profiles').select('*').eq('id', id).maybeSingle(),
    client.from('orders').select('*, order_items(*)').eq('user_id', id).order('created_at', { ascending: false }),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (ordersResult.error) throw ordersResult.error;

  const orders = (ordersResult.data || []).map((order) => ({
    ...order,
    order_items: order.order_items || [],
  }));
  const profile = profileResult.data;

  if (!profile && orders.length === 0) return null;

  const seed = orders[0];
  const customer = {
    id,
    fullName: profile?.full_name || seed?.shipping_name || '',
    email: profile?.email || seed?.customer_email || '',
    phone: profile?.phone || seed?.shipping_phone || '',
    city: profile?.city || firstReadableCity(orders),
    province: profile?.province || '',
    country: profile?.country || 'Pakistan',
    addressLine1: profile?.address_line1 || '',
    addressLine2: profile?.address_line2 || '',
    postalCode: profile?.postal_code || '',
    createdAt: profile?.created_at || orders[orders.length - 1]?.created_at,
    updatedAt: profile?.updated_at || seed?.created_at,
    ...summarizeOrders(orders),
  };

  return { customer, orders };
}

export function fetchCustomer(id, { force = false, onBackground } = {}) {
  return cachedFetch(`customers:item:${id}`, () => fetchCustomerFresh(id), {
    ttl: CUSTOMERS_TTL_MS, staleTtl: CUSTOMERS_STALE_MS, force, onBackground,
  });
}

export function customerDisplayName(customer) {
  return customer.fullName || customer.email || customer.phone || 'Unnamed customer';
}
