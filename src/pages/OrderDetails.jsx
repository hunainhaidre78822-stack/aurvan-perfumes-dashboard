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
import { formatDate } from '../utils/format';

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
                {order.status !== 'cancellation_requested' && !(order.status === 'cancelled' && order.refund_status === 'failed') && !['pending', 'confirmed', 'processing', 'shipped'].includes(order.status) && !(order.status === 'delivered' && String(order.payment_method || '').toLowerCase() === 'cod') && (
                  <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                    {order.status === 'delivered' && String(order.payment_method || '').toLowerCase() !== 'cod'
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
    </>
  );
}

