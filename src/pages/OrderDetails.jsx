import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, RefreshCw, UserRound } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { ErrorBlock, LoadingBlock, Spinner } from '../components/common/StateBlocks';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/common/StatusBadge';
import OrderDetailPanel from '../components/orders/OrderDetailPanel';
import OrderStatusActions from '../components/orders/OrderStatusActions';
import { fetchOrder } from '../lib/orders';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatAddress, formatCurrency, formatDate, paymentMethodLabel } from '../utils/format';

export default function OrderDetails() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(
    async ({ silent = false, force = false } = {}) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const data = await fetchOrder(id, {
          force,
          onBackground: (fresh) => {
            if (fresh) { setOrder(fresh); setNotFound(false); } else { setNotFound(true); setOrder(null); }
            setError('');
          },
        });
        if (!data) {
          setNotFound(true);
          setOrder(null);
        } else {
          setOrder(data);
          setNotFound(false);
        }
        setError('');
      } catch (loadError) {
        setError(getErrorMessage(loadError, 'Unable to load this order.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['orders', 'order_items'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  return (
    <>
      <PageHeader
        backTo="/orders"
        backLabel="Back to orders"
        eyebrow="ORDER"
        title={order?.order_number || 'Order details'}
        subtitle={
          order
            ? `Placed ${formatDate(order.created_at)} · ${order.order_items?.length || 0} line ${
                (order.order_items?.length || 0) === 1 ? 'item' : 'items'
              }`
            : 'Review order information and update fulfilment status.'
        }
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => window.print()} disabled={!order || loading}>
              <Printer size={14} /> Generate Invoice
            </button>
            <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
              {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
              Refresh
            </button>
          </>
        }
      />

      {loading && !order ? (
        <LoadingBlock label="Loading order…" rows={5} />
      ) : notFound ? (
        <div className="card card-pad text-center">
          <h2 className="font-display text-[28px] font-semibold text-[var(--ink)]">Order not found</h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-[var(--muted)]">
            This order does not exist or you no longer have access to it.
          </p>
          <Link to="/orders" className="btn btn-primary mt-5">Back to orders</Link>
        </div>
      ) : error && !order ? (
        <ErrorBlock title="Order could not be loaded" message={error} onRetry={() => load()} />
      ) : order ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
          {error && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)] xl:col-span-2">
              Could not refresh this order — showing the last loaded data. {error}
            </div>
          )}

          <div className="card card-pad">
            <OrderDetailPanel order={order} />
          </div>

          <aside className="grid gap-4 xl:sticky xl:top-[92px]">
            <div className="card card-pad">
              <p className="eyebrow">FULFILMENT ACTIONS</p>
              <h2 className="mt-2 font-display text-[25px] font-semibold leading-tight text-[var(--ink)]">Update this order</h2>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
                Status changes are saved immediately. Confirmation and delivery emails are sent to the
                customer automatically.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <OrderStatusBadge status={order.status} />
                <PaymentStatusBadge status={order.payment_status} />
              </div>
              <div className="mt-5 border-t border-[var(--line)] pt-4">
                <OrderStatusActions order={order} onUpdated={(updated) => setOrder((current) => ({ ...current, ...updated }))} />
                {order.status !== 'cancellation_requested' && !(order.status === 'cancelled' && order.refund_status === 'failed') && !['pending', 'confirmed', 'processing', 'shipped'].includes(order.status) && (
                  <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                    {order.status === 'delivered'
                      ? 'This order is complete. No further status changes are available.'
                      : 'No further status changes are available for this order.'}
                  </p>
                )}
              </div>
            </div>

            {order.user_id && (
              <div className="card card-pad">
                <p className="eyebrow">CUSTOMER</p>
                <p className="mt-2 text-[13px] font-semibold text-[var(--ink)]">{order.shipping_name || 'Customer'}</p>
                <p className="mt-0.5 break-words text-[11.5px] text-[var(--muted)]">{order.customer_email || 'No email on file'}</p>
                <Link to={`/customers/${order.user_id}`} className="btn btn-outline btn-sm mt-4">
                  <UserRound size={13} /> View customer profile
                </Link>
              </div>
            )}
          </aside>
        </div>
      ) : null}
      {order && <OrderInvoice order={order} />}
    </>
  );
}


function OrderInvoice({ order }) {
  const currency = order.currency || 'PKR';
  const items = order.order_items || [];
  const address = formatAddress(order.shipping_address);
  const invoiceDate = order.created_at ? formatDate(order.created_at) : '—';
  const paymentLabel = paymentMethodLabel(order.payment_method);
  return (
    <div className="invoice-print-root" aria-hidden="true">
      <div className="invoice-sheet">
        <header className="invoice-header">
          <div className="invoice-brand">
            <img src="/images/aurevan-logo.png" alt="Aurevan" />
            <div><div className="invoice-brand-name">AUREVAN</div><div className="invoice-brand-tag">FRAGRANCE · LEAVE AN IMPRESSION</div></div>
          </div>
          <div className="invoice-heading"><div> CUSTOMER INVOICE </div><p>Original · Packed with your order</p></div>
        </header>
        <div className="invoice-rule" />
        <section className="invoice-meta">
          <div><span>INVOICE / ORDER NO.</span><strong>{order.order_number || order.id}</strong></div>
          <div><span>ORDER DATE</span><strong>{invoiceDate}</strong></div>
          <div><span>PAYMENT METHOD</span><strong>{paymentLabel}</strong></div>
          <div><span>PAYMENT STATUS</span><strong>{String(order.payment_status || 'unpaid').replace(/_/g, ' ').toUpperCase()}</strong></div>
        </section>
        <section className="invoice-customer">
          <div><span className="invoice-section-label">BILL TO / CUSTOMER</span><strong>{order.shipping_name || 'Customer'}</strong><p>{order.customer_email || '—'}</p><p>{order.shipping_phone || '—'}</p></div>
          <div><span className="invoice-section-label">SHIP TO</span><strong>{order.shipping_name || 'Customer'}</strong><p>{address.length ? address.join(', ') : 'Address not provided'}</p></div>
        </section>
        <table className="invoice-table"><thead><tr><th>DESCRIPTION</th><th>SKU</th><th>QTY</th><th>UNIT PRICE</th><th>AMOUNT</th></tr></thead>
          <tbody>{items.map((item, index) => <tr key={item.id || `${item.product_id}-${index}`}><td><strong>{item.product_name || 'Product'}</strong></td><td>{item.product_sku || '—'}</td><td>{item.quantity || 0}</td><td>{formatCurrency(item.unit_price, currency)}</td><td>{formatCurrency(item.line_total ?? Number(item.unit_price || 0) * Number(item.quantity || 0), currency)}</td></tr>)}</tbody>
        </table>
        <section className="invoice-totals"><div><span>Subtotal</span><strong>{formatCurrency(order.subtotal, currency)}</strong></div><div><span>Shipping</span><strong>{formatCurrency(order.shipping_fee ?? 0, currency)}</strong></div>{Number(order.discount_total || 0) > 0 && <div><span>Discount</span><strong>−{formatCurrency(order.discount_total, currency)}</strong></div>}<div className="invoice-grand"><span>Total payable</span><strong>{formatCurrency(order.grand_total, currency)}</strong></div></section>
        <footer className="invoice-footer"><strong>Thank you for choosing AUREVAN.</strong><p>We hope your fragrance leaves a lasting impression.</p><small>Please keep this invoice for your records. For order assistance, contact us using the details on our official storefront.</small></footer>
      </div>
    </div>
  );
}
