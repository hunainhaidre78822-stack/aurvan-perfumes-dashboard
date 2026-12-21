import { Clock3, Mail, MapPin, Phone, Package, ReceiptText, StickyNote, User } from 'lucide-react';
import { OrderStatusBadge, PaymentStatusBadge, SoftBadge } from '../common/StatusBadge';
import {
  formatAddress,
  formatCurrency,
  formatDate,
  paymentMethodLabel,
  resolveMediaUrl,
} from '../../utils/format';

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--ivory)] text-[var(--gold-dark)]">
        <Icon size={14} strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">{label}</p>
        <div className="mt-0.5 break-words text-[12.5px] font-medium text-[var(--ink)]">{children}</div>
      </div>
    </div>
  );
}

function TimelineStep({ label, timestamp, done, tone = 'gold' }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        className={`relative z-10 mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
          done
            ? tone === 'green'
              ? 'border-[var(--success)] bg-[var(--success)]'
              : tone === 'red'
                ? 'border-[var(--danger)] bg-[var(--danger)]'
                : 'border-[var(--gold)] bg-[var(--gold)]'
            : 'border-[var(--line-strong)] bg-white'
        }`}
      >
        {done && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <div className="-mt-0.5 flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
        <p className={`text-[12.5px] font-semibold ${done ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>{label}</p>
        <p className="text-[10.5px] text-[var(--muted)]">{timestamp ? formatDate(timestamp) : 'Not yet'}</p>
      </div>
      {!done && <span className="absolute left-[9.5px] top-5 bottom-0 w-px bg-[var(--line)]" aria-hidden="true" />}
    </li>
  );
}

export default function OrderDetailPanel({ order }) {
  if (!order) return null;
  const currency = order.currency || 'PKR';
  const items = order.order_items || [];
  const addressLines = formatAddress(order.shipping_address);
  const isCancelled = order.status === 'cancelled';
  const isRefunded = order.status === 'refunded';

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 rounded-2xl border border-[var(--line)] bg-[#fcfbf8] p-4 sm:grid-cols-2">
        <InfoRow icon={User} label="Customer">
          {order.shipping_name || 'Not provided'}
        </InfoRow>
        <InfoRow icon={ReceiptText} label="Order total">
          {formatCurrency(order.grand_total, currency)}
        </InfoRow>
        <InfoRow icon={Mail} label="Email">
          {order.customer_email ? (
            <a href={`mailto:${order.customer_email}`} className="text-[var(--gold-dark)] hover:underline">{order.customer_email}</a>
          ) : 'Not provided'}
        </InfoRow>
        <InfoRow icon={Phone} label="Phone">
          {order.shipping_phone ? (
            <a href={`tel:${order.shipping_phone}`} className="hover:underline">{order.shipping_phone}</a>
          ) : 'Not provided'}
        </InfoRow>
        <div className="sm:col-span-2">
          <InfoRow icon={MapPin} label="Shipping address">
            {addressLines.length ? (
              <span className="block whitespace-pre-line">{addressLines.join('\n')}</span>
            ) : 'No address saved'}
          </InfoRow>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
            <Package size={15} className="text-[var(--gold-dark)]" /> Order items
            <span className="font-normal text-[var(--muted)]">({items.length})</span>
          </h3>
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--line-strong)] px-4 py-6 text-center text-xs text-[var(--muted)]">
            No line items were recorded for this order.
          </p>
        ) : (
          <ul className="grid gap-2.5">
            {items.map((item) => (
              <li key={item.id || `${item.product_id}-${item.product_name}`} className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-white p-3">
                {item.product_image_url ? (
                  <img src={resolveMediaUrl(item.product_image_url)} alt="" className="thumb !h-14 !w-12" />
                ) : (
                  <span className="grid h-14 w-12 shrink-0 place-items-center rounded-lg bg-[var(--ivory)] text-[var(--muted)]">
                    <Package size={17} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[var(--ink)]">{item.product_name}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                    {item.product_sku ? `SKU ${item.product_sku} · ` : ''}
                    {formatCurrency(item.unit_price, currency)} × {item.quantity}
                  </p>
                </div>
                <p className="shrink-0 text-[12.5px] font-semibold text-[var(--ink)]">
                  {formatCurrency(item.line_total ?? Number(item.unit_price || 0) * Number(item.quantity || 0), currency)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--line)] bg-white p-4">
        <h3 className="mb-3 text-[13px] font-semibold text-[var(--ink)]">Payment summary</h3>
        <dl className="grid gap-2 text-[12.5px]">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-[var(--muted)]">Subtotal</dt>
            <dd className="font-medium text-[var(--ink)]">{formatCurrency(order.subtotal, currency)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-[var(--muted)]">Shipping fee</dt>
            <dd className="font-medium text-[var(--ink)]">{formatCurrency(order.shipping_fee ?? 0, currency)}</dd>
          </div>
          {Number(order.discount_total || 0) > 0 && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[var(--muted)]">Discount</dt>
              <dd className="font-medium text-[var(--success)]">−{formatCurrency(order.discount_total, currency)}</dd>
            </div>
          )}
          <div className="mt-1 flex items-center justify-between gap-4 border-t border-[var(--line)] pt-2.5">
            <dt className="font-semibold text-[var(--ink)]">Grand total</dt>
            <dd className="font-display text-[24px] font-semibold leading-none text-[var(--ink)]">
              {formatCurrency(order.grand_total, currency)}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3.5">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.payment_status} />
          {order.refund_status && order.refund_status !== 'not_applicable' && <SoftBadge tone={order.refund_status === 'refunded' ? 'success' : order.refund_status === 'failed' ? 'danger' : 'warning'}>Refund: {String(order.refund_status).replace(/_/g, ' ')}</SoftBadge>}
          <SoftBadge tone="neutral">{paymentMethodLabel(order.payment_method)}</SoftBadge>
          <SoftBadge tone="neutral">{currency}</SoftBadge>
        </div>
      </section>

      {order.status === 'cancellation_requested' && (
        <section className="rounded-xl border border-[#ead7ad] bg-[#fbf7ec] p-4">
          <h3 className="text-[12px] font-semibold text-[var(--gold-dark)]">Customer cancellation request</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-soft)]">Requested {order.cancellation_requested_at ? formatDate(order.cancellation_requested_at) : 'recently'}. Review this request and approve or reject it from the order actions.</p>
        </section>
      )}
      {order.status === 'cancelled' && order.payment_method === 'safepay' && (
        <section className="rounded-xl border border-[var(--line)] bg-[#fcfbf8] p-4">
          <h3 className="text-[12px] font-semibold text-[var(--ink)]">Safepay refund</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">Status: {String(order.refund_status || 'not_applicable').replace(/_/g, ' ')}{order.refunded_at ? ` · Completed ${formatDate(order.refunded_at)}` : ''}</p>
          {order.refund_reference && <p className="mt-1 break-all text-[10px] text-[var(--muted)]">Reference: {order.refund_reference}</p>}
        </section>
      )}


      <div className="invoice-print-root" aria-hidden="true">
        <div className="invoice-sheet">
          <header className="invoice-header"><div className="invoice-brand"><img src="/images/aurevan-logo.png" alt="Aurevan" /><div><div className="invoice-brand-name">AUREVAN</div><div className="invoice-brand-tag">FRAGRANCE · LEAVE AN IMPRESSION</div></div></div><div className="invoice-heading">CUSTOMER INVOICE<p>Original · Packed with your order</p></div></header>
          <div className="invoice-rule" />
          <section className="invoice-meta"><div><span>INVOICE / ORDER NO.</span><strong>{order.order_number || order.id}</strong></div><div><span>ORDER DATE</span><strong>{formatDate(order.created_at)}</strong></div><div><span>PAYMENT METHOD</span><strong>{paymentMethodLabel(order.payment_method)}</strong></div><div><span>PAYMENT STATUS</span><strong>{String(order.payment_status || 'unpaid').replace(/_/g, ' ').toUpperCase()}</strong></div></section>
          <section className="invoice-customer"><div><span className="invoice-section-label">BILL TO / CUSTOMER</span><strong>{order.shipping_name || 'Customer'}</strong><p>{order.customer_email || '—'}</p><p>{order.shipping_phone || '—'}</p></div><div><span className="invoice-section-label">SHIP TO</span><strong>{order.shipping_name || 'Customer'}</strong><p>{addressLines.length ? addressLines.join(', ') : 'Address not provided'}</p></div></section>
          <table className="invoice-table"><thead><tr><th>DESCRIPTION</th><th>SKU</th><th>QTY</th><th>UNIT PRICE</th><th>AMOUNT</th></tr></thead><tbody>{items.map((item, index) => <tr key={item.id || `${item.product_id}-${index}`}><td><strong>{item.product_name || 'Product'}</strong></td><td>{item.product_sku || '—'}</td><td>{item.quantity || 0}</td><td>{formatCurrency(item.unit_price, currency)}</td><td>{formatCurrency(item.line_total ?? Number(item.unit_price || 0) * Number(item.quantity || 0), currency)}</td></tr>)}</tbody></table>
          <section className="invoice-totals"><div><span>Subtotal</span><strong>{formatCurrency(order.subtotal, currency)}</strong></div><div><span>Shipping</span><strong>{formatCurrency(order.shipping_fee ?? 0, currency)}</strong></div>{Number(order.discount_total || 0) > 0 && <div><span>Discount</span><strong>−{formatCurrency(order.discount_total, currency)}</strong></div>}<div className="invoice-grand"><span>Total payable</span><strong>{formatCurrency(order.grand_total, currency)}</strong></div></section>
          <footer className="invoice-footer"><strong>Thank you for choosing AUREVAN.</strong><p>We hope your fragrance leaves a lasting impression.</p><small>Please keep this invoice for your records. For order assistance, contact us using the details on our official storefront.</small></footer>
        </div>
      </div>
      {order.customer_note && (
        <section className="rounded-2xl border border-[#f4dcc2] bg-[var(--warning-bg)] p-4">
          <h3 className="flex items-center gap-2 text-[12px] font-semibold text-[var(--warning)]">
            <StickyNote size={14} /> Customer note
          </h3>
          <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--ink-soft)]">{order.customer_note}</p>
        </section>
      )}

      <section className="rounded-2xl border border-[var(--line)] bg-[#fcfbf8] p-4">
        <h3 className="mb-4 flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
          <Clock3 size={15} className="text-[var(--gold-dark)]" /> Order timeline
        </h3>
        <ol>
          <TimelineStep label="Order placed" timestamp={order.created_at} done tone="gold" />
          <TimelineStep
            label="Order confirmed"
            timestamp={order.confirmed_at}
            done={Boolean(order.confirmed_at) || ['confirmed', 'processing', 'shipped', 'delivered'].includes(order.status)}
            tone="gold"
          />
          <TimelineStep
            label={isCancelled ? 'Order cancelled' : isRefunded ? 'Order refunded' : 'Order delivered'}
            timestamp={order.delivered_at || (isCancelled || isRefunded ? order.updated_at : null)}
            done={Boolean(order.delivered_at) || isCancelled || isRefunded}
            tone={isCancelled || isRefunded ? 'red' : 'green'}
          />
        </ol>
      </section>
    </div>
  );
}
