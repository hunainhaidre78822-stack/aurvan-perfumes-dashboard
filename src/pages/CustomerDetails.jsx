import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarDays,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { EmptyBlock, ErrorBlock, LoadingBlock, Spinner } from '../components/common/StateBlocks';
import { OrderStatusBadge } from '../components/common/StatusBadge';
import { customerDisplayName, fetchCustomer } from '../lib/customers';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import {
  formatAddress,
  formatCurrency,
  formatDate,
  initials,
} from '../utils/format';

function ProfileRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--ivory)] text-[var(--gold-dark)]">
        <Icon size={15} strokeWidth={1.7} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">{label}</p>
        <div className="mt-0.5 break-words text-[12.5px] font-medium text-[var(--ink)]">{children}</div>
      </div>
    </div>
  );
}

export default function CustomerDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(
    async ({ silent = false, force = false } = {}) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const result = await fetchCustomer(id, {
          force,
          onBackground: (fresh) => {
            if (!fresh) { setNotFound(true); setData(null); } else { setData(fresh); setNotFound(false); }
            setError('');
          },
        });
        if (!result) {
          setNotFound(true);
          setData(null);
        } else {
          setData(result);
          setNotFound(false);
        }
        setError('');
      } catch (loadError) {
        setError(getErrorMessage(loadError, 'Unable to load this customer.'));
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

  useRealtimeRefresh(['customer_profiles', 'orders'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const customer = data?.customer || null;
  const orders = data?.orders || [];

  const stats = useMemo(() => {
    if (!customer) return { orders: 0, spent: 0, average: 0, delivered: 0 };
    const delivered = orders.filter((order) => order.status === 'delivered').length;
    const average = customer.totalOrders > 0 ? customer.totalSpent / customer.totalOrders : 0;
    return {
      orders: customer.totalOrders,
      spent: customer.totalSpent,
      average,
      delivered,
    };
  }, [customer, orders]);

  const addressLines = customer
    ? formatAddress({
        address: customer.addressLine1,
        address_line2: customer.addressLine2,
        city: customer.city,
        province: customer.province,
        postal_code: customer.postalCode,
        country: customer.country,
      })
    : [];

  return (
    <>
      <PageHeader
        backTo="/customers"
        backLabel="Back to customers"
        eyebrow="CUSTOMER PROFILE"
        title={customer ? customerDisplayName(customer) : 'Customer'}
        subtitle={customer?.email || 'View contact details and order history.'}
        actions={
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
            Refresh
          </button>
        }
      />

      {loading && !data ? (
        <LoadingBlock label="Loading customer profile…" rows={4} />
      ) : notFound ? (
        <div className="card card-pad text-center">
          <h2 className="font-display text-[28px] font-semibold text-[var(--ink)]">Customer not found</h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-[var(--muted)]">
            This customer profile does not exist or has no orders associated with it.
          </p>
          <Link to="/customers" className="btn btn-primary mt-5">Back to customers</Link>
        </div>
      ) : error && !data ? (
        <ErrorBlock title="Customer could not be loaded" message={error} onRetry={() => load()} />
      ) : customer ? (
        <div className="grid gap-5">
          {error && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Could not refresh this profile — showing the last loaded data. {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total orders', value: stats.orders, icon: ReceiptText, accent: 'bg-[var(--info-bg)] text-[var(--info)]' },
              { label: 'Delivered', value: stats.delivered, icon: ShoppingBag, accent: 'bg-[var(--success-bg)] text-[var(--success)]' },
              { label: 'Total spent', value: formatCurrency(stats.spent), icon: Wallet, accent: 'bg-[var(--gold-soft)] text-[var(--gold-dark)]' },
              { label: 'Average order', value: formatCurrency(stats.average), icon: ReceiptText, accent: 'bg-[var(--ivory)] text-[var(--ink-soft)]' },
            ].map(({ label, value, icon: Icon, accent }) => (
              <div key={label} className="stat-card !gap-3 !p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="stat-label">{label}</p>
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ${accent}`}>
                    <Icon size={15} strokeWidth={1.7} />
                  </span>
                </div>
                <p className="truncate font-display text-[28px] font-semibold leading-none text-[var(--ink)]" title={String(value)}>
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)] xl:items-start">
            <aside className="grid gap-4">
              <section className="card card-pad">
                <div className="flex items-center gap-3.5 pb-4">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--ink)] font-display text-[22px] font-semibold text-[var(--gold)]">
                    {initials(customer.fullName || customer.email)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[24px] font-semibold leading-tight text-[var(--ink)]">{customerDisplayName(customer)}</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-[0.1em] text-[var(--gold-dark)]">Customer since {formatDate(customer.createdAt, { time: false })}</p>
                  </div>
                </div>
                <div className="grid gap-3.5 border-t border-[var(--line)] pt-4">
                  <ProfileRow icon={Mail} label="Email">
                    {customer.email ? (
                      <a href={`mailto:${customer.email}`} className="break-all text-[var(--gold-dark)] hover:underline">{customer.email}</a>
                    ) : 'Not provided'}
                  </ProfileRow>
                  <ProfileRow icon={Phone} label="Phone">
                    {customer.phone ? (
                      <a href={`tel:${customer.phone}`} className="hover:underline">{customer.phone}</a>
                    ) : 'Not provided'}
                  </ProfileRow>
                  <ProfileRow icon={CalendarDays} label="Last order">
                    {customer.lastOrderAt ? formatDate(customer.lastOrderAt) : 'No orders yet'}
                  </ProfileRow>
                </div>
              </section>

              <section className="card card-pad">
                <h2 className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
                  <MapPin size={15} className="text-[var(--gold-dark)]" /> Saved address
                </h2>
                {addressLines.length ? (
                  <p className="mt-3 whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--ink-soft)]">{addressLines.join('\n')}</p>
                ) : (
                  <p className="mt-2 text-[12px] leading-relaxed text-[var(--muted)]">
                    No saved address on the customer profile. Shipping addresses from individual orders are shown in each order.
                  </p>
                )}
              </section>
            </aside>

            <section className="table-shell">
              <div className="card-head !pb-4">
                <div>
                  <h2 className="section-title">Order history</h2>
                  <p className="mt-1 text-[11.5px] text-[var(--muted)]">All orders placed by this customer</p>
                </div>
                <span className="badge badge-neutral">{orders.length} {orders.length === 1 ? 'order' : 'orders'}</span>
              </div>
              {orders.length === 0 ? (
                <EmptyBlock
                  icon={ReceiptText}
                  title="No orders yet"
                  text="This customer has a profile but has not placed an order so far."
                  className="!py-12"
                />
              ) : (
                <div className="table-scroll border-t border-[var(--line)]">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Placed</th>
                        <th className="text-right">View</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => {
                        const items = order.order_items || [];
                        const units = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
                        return (
                          <tr key={order.id}>
                            <td>
                              <Link to={`/orders/${order.id}`} className="font-semibold text-[var(--ink)] hover:text-[var(--gold-dark)]">
                                {order.order_number || 'Order'}
                              </Link>
                              <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                                {order.payment_status ? `Payment: ${order.payment_status}` : ''}
                              </p>
                            </td>
                            <td>
                              <p className="max-w-[230px] truncate text-[12px] text-[var(--ink-soft)]" title={items.map((item) => `${item.product_name} × ${item.quantity}`).join(', ')}>
                                {items.length ? items.map((item) => `${item.product_name} × ${item.quantity}`).join(', ') : '—'}
                              </p>
                              <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">{units} {units === 1 ? 'unit' : 'units'}</p>
                            </td>
                            <td className="font-semibold text-[var(--ink)]">{formatCurrency(order.grand_total, order.currency)}</td>
                            <td><OrderStatusBadge status={order.status} /></td>
                            <td className="whitespace-nowrap text-[var(--muted)]">{formatDate(order.created_at)}</td>
                            <td className="text-right">
                              <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">Open</Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </>
  );
}
