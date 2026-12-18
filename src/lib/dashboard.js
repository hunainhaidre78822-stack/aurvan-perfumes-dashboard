import { requireSupabase } from './supabase';
import { cachedFetch } from './cache';
import { ORDER_STATUSES, formatDateShort } from '../utils/format';

const DASHBOARD_TTL_MS = 20000;
const DASHBOARD_STALE_MS = 600000;
const DATE_KEYS = ['cancelled', 'refunded'];

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function buildSalesSeries(orders, days = 14) {
  const today = startOfDay(new Date());
  const buckets = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    buckets.push({
      date: day,
      key: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`,
      label: formatDateShort(day),
      revenue: 0,
      orders: 0,
    });
  }
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  orders.forEach((order) => {
    if (DATE_KEYS.includes(order.status)) return;
    const created = new Date(order.created_at);
    const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
    const bucket = byKey.get(key);
    if (!bucket) return;
    bucket.revenue += Number(order.grand_total || 0);
    bucket.orders += 1;
  });
  return buckets.map(({ label, revenue, orders: count }) => ({ label, revenue, orders: count }));
}

function buildStatusSeries(orders) {
  const counts = new Map();
  orders.forEach((order) => {
    const key = order.status || 'pending';
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return ORDER_STATUSES.filter((status) => (counts.get(status.value) || 0) > 0).map((status) => ({
    name: status.label,
    value: counts.get(status.value) || 0,
    status: status.value,
  }));
}

function buildBestSellers(orders) {
  const products = new Map();
  orders.forEach((order) => {
    if (DATE_KEYS.includes(order.status)) return;
    (order.order_items || []).forEach((item) => {
      const key = item.product_id || item.product_name;
      const current = products.get(key) || {
        id: item.product_id,
        name: item.product_name,
        image: item.product_image_url,
        units: 0,
        revenue: 0,
      };
      current.units += Number(item.quantity || 0);
      current.revenue += Number(item.line_total ?? Number(item.unit_price || 0) * Number(item.quantity || 0));
      if (!current.image && item.product_image_url) current.image = item.product_image_url;
      products.set(key, current);
    });
  });
  return [...products.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, 5);
}

function buildRecentActivity(orders, products) {
  const events = [];
  orders.slice(0, 40).forEach((order) => {
    const customer = order.shipping_name || order.customer_email || 'Customer';
    events.push({
      id: `order-created-${order.id}`,
      type: 'order_created',
      title: `New order ${order.order_number || ''}`.trim(),
      detail: `${customer} placed an order worth Rs. ${Number(order.grand_total || 0).toLocaleString('en-PK')}`,
      timestamp: order.created_at,
      to: `/orders/${order.id}`,
    });
    if (order.confirmed_at) {
      events.push({
        id: `order-confirmed-${order.id}`,
        type: 'order_confirmed',
        title: `Order ${order.order_number || ''} confirmed`.trim(),
        detail: `${customer}'s order was confirmed`,
        timestamp: order.confirmed_at,
        to: `/orders/${order.id}`,
      });
    }
    if (order.delivered_at) {
      events.push({
        id: `order-delivered-${order.id}`,
        type: 'order_delivered',
        title: `Order ${order.order_number || ''} delivered`.trim(),
        detail: `${customer}'s order was marked delivered`,
        timestamp: order.delivered_at,
        to: `/orders/${order.id}`,
      });
    }
    if (order.status === 'cancelled' || order.status === 'refunded') {
      events.push({
        id: `order-${order.status}-${order.id}`,
        type: order.status === 'cancelled' ? 'order_cancelled' : 'order_refunded',
        title: `Order ${order.order_number || ''} ${order.status}`.trim(),
        detail: `${customer}'s order was ${order.status}`,
        timestamp: order.updated_at || order.created_at,
        to: `/orders/${order.id}`,
      });
    }
  });
  products.slice(0, 20).forEach((product) => {
    events.push({
      id: `product-${product.id}`,
      type: 'product_updated',
      title: `${product.name} updated`,
      detail: product.is_active ? 'Product is live on the storefront' : 'Product is hidden from the storefront',
      timestamp: product.updated_at || product.created_at,
      to: `/products/${product.id}/edit`,
    });
  });
  return events
    .filter((event) => event.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 8);
}

async function fetchDashboardDataFresh() {
  const client = requireSupabase();
  const [ordersResult, productsResult, customersResult] = await Promise.all([
    client
      .from('orders')
      .select(
        'id, order_number, status, payment_status, payment_method, subtotal, shipping_fee, grand_total, shipping_name, customer_email, created_at, updated_at, confirmed_at, delivered_at, order_items(product_id, product_name, product_image_url, quantity, unit_price, line_total)'
      )
      .order('created_at', { ascending: false }),
    client
      .from('products')
      .select('id, slug, name, category, price, stock_quantity, is_active, is_featured, image_url, created_at, updated_at')
      .order('sort_order', { ascending: true }),
    client.from('customer_profiles').select('id, created_at'),
  ]);

  if (ordersResult.error) throw ordersResult.error;
  if (productsResult.error) throw productsResult.error;
  if (customersResult.error) throw customersResult.error;

  const orders = ordersResult.data || [];
  const products = productsResult.data || [];
  const customers = customersResult.data || [];

  const statusCounts = orders.reduce((acc, order) => {
    const key = order.status || 'pending';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const paidLikeOrders = orders.filter((order) => !DATE_KEYS.includes(order.status));
  const totalRevenue = paidLikeOrders.reduce((sum, order) => sum + Number(order.grand_total || 0), 0);
  const averageOrderValue = paidLikeOrders.length ? totalRevenue / paidLikeOrders.length : 0;

  const metrics = {
    totalOrders: orders.length,
    pendingOrders: statusCounts.pending || 0,
    confirmedOrders: statusCounts.confirmed || 0,
    processingOrders: statusCounts.processing || 0,
    shippedOrders: statusCounts.shipped || 0,
    deliveredOrders: statusCounts.delivered || 0,
    cancelledOrders: statusCounts.cancelled || 0,
    totalProducts: products.length,
    activeProducts: products.filter((product) => product.is_active).length,
    outOfStockProducts: products.filter((product) => Number(product.stock_quantity || 0) <= 0).length,
    lowStockProducts: products.filter((product) => {
      const stock = Number(product.stock_quantity || 0);
      return stock > 0 && stock <= 5;
    }).length,
    totalCustomers: customers.length,
    totalRevenue,
    averageOrderValue,
  };

  return {
    orders,
    products,
    customers,
    metrics,
    salesSeries: buildSalesSeries(orders),
    statusSeries: buildStatusSeries(orders),
    bestSellers: buildBestSellers(orders),
    recentOrders: orders.slice(0, 6),
    recentActivity: buildRecentActivity(orders, products),
  };
}

export function fetchDashboardData({ force = false, onBackground } = {}) {
  return cachedFetch('dashboard', fetchDashboardDataFresh, {
    ttl: DASHBOARD_TTL_MS, staleTtl: DASHBOARD_STALE_MS, force, onBackground,
  });
}
