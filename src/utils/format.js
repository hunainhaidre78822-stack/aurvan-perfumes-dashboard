export const ORDER_STATUSES = [
  { value: 'pending', label: 'Pending', tone: 'warning' },
  { value: 'cancellation_requested', label: 'Cancellation requested', tone: 'warning' },
  { value: 'confirmed', label: 'Confirmed', tone: 'info' },
  { value: 'processing', label: 'Processing', tone: 'info' },
  { value: 'shipped', label: 'Shipped', tone: 'gold' },
  { value: 'delivered', label: 'Delivered', tone: 'success' },
  { value: 'cancelled', label: 'Cancelled', tone: 'danger' },
  { value: 'refunded', label: 'Refunded', tone: 'neutral' },
];

export function getOrderStatusMeta(status) {
  const key = String(status || 'pending').toLowerCase();
  return ORDER_STATUSES.find((item) => item.value === key) || { value: key, label: key || 'Unknown', tone: 'neutral' };
}

const PAYMENT_STATUS_TONES = {
  unpaid: 'warning',
  pending: 'warning',
  paid: 'success',
  failed: 'danger',
  refunded: 'neutral',
};

export function getPaymentStatusMeta(status) {
  const key = String(status || 'unpaid').toLowerCase();
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  return { value: key, label, tone: PAYMENT_STATUS_TONES[key] || 'neutral' };
}

export function paymentMethodLabel(method) {
  if (!method) return '—';
  const map = {
    cod: 'Cash on Delivery',
    cash_on_delivery: 'Cash on Delivery',
    card: 'Card',
    bank_transfer: 'Bank Transfer',
    bank: 'Bank Transfer',
  };
  return map[String(method).toLowerCase()] || String(method).replace(/[_-]+/g, ' ');
}

export function formatCurrency(value, currency = 'PKR') {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const formatted = num.toLocaleString('en-PK', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  if (!currency || currency === 'PKR') return `Rs. ${formatted}`;
  return `${currency} ${formatted}`;
}

export function formatNumber(value) {
  const num = Number(value || 0);
  return Number.isFinite(num) ? num.toLocaleString('en-PK') : '0';
}

export function parseDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, { time = true } = {}) {
  const date = parseDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export function formatDateShort(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(date);
}

export function formatRelative(value) {
  const date = parseDate(value);
  if (!date) return '—';
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return formatter.format(diffSeconds, 'second');
  if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86400) return formatter.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 86400 * 30) return formatter.format(Math.round(diffSeconds / 86400), 'day');
  return formatDate(date, { time: false });
}

export function toDateTimeInput(value) {
  const date = parseDate(value);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateTimeInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function initials(nameOrEmail) {
  const base = String(nameOrEmail || '').trim();
  if (!base) return 'AU';
  const parts = base.includes('@') ? base.split('@')[0].split(/[._-]+/) : base.split(/\s+/);
  return parts
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'AU';
}

export function formatAddress(address) {
  if (!address) return [];
  if (typeof address === 'string') return address.trim() ? [address.trim()] : [];
  if (typeof address !== 'object') return [];
  const street = address.address || address.address_line1 || address.line1 || address.street || '';
  const line2 = address.address_line2 || address.line2 || '';
  const city = address.city || '';
  const region = address.province || address.state || address.region || '';
  const postal = address.postal_code || address.postalCode || address.zip || '';
  const country = address.country || '';
  const lines = [];
  if (street) lines.push(String(street));
  if (line2) lines.push(String(line2));
  const cityLine = [city, region, postal].filter(Boolean).join(', ');
  if (cityLine) lines.push(cityLine);
  if (country) lines.push(String(country));
  return lines;
}

const STOREFRONT_BASE = (import.meta.env.VITE_STOREFRONT_URL || '').trim().replace(/\/+$/, '');

/**
 * The database stores some legacy media as root-relative paths such as
 * "/images/products/flora.jpeg". Those files are served by the customer
 * storefront, not this admin app, so prefix them with the configured storefront
 * URL. Absolute URLs (for example Supabase Storage public URLs) pass through.
 */
export function resolveMediaUrl(value) {
  if (!value) return '';
  const src = String(value).trim();
  if (!src) return '';
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  if (!STOREFRONT_BASE) return src;
  return `${STOREFRONT_BASE}/${src.replace(/^\/+/, '')}`;
}

export function safeFileName(name) {
  const cleaned = String(name || 'image')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'image';
}
