import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Package,
  PackageCheck,
  PackageX,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import { EmptyBlock, ErrorBlock, LoadingBlock, Spinner } from '../components/common/StateBlocks';
import { OrderStatusBadge } from '../components/common/StatusBadge';
import SalesChart from '../components/dashboard/SalesChart';
import OrderStatusChart from '../components/dashboard/OrderStatusChart';
import { fetchDashboardData } from '../lib/dashboard';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatCurrency, formatDate, formatRelative, resolveMediaUrl } from '../utils/format';

const ACTIVITY_ICONS = {
  order_created: ShoppingBag,
  order_confirmed: CheckCircle2,
  order_delivered: PackageCheck,
  order_cancelled: XCircle,
  order_refunded: RotateCcw,
  product_updated: Package,
};

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div className="stat-card" key={index}>
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-8 w-16" />
            <div className="skeleton h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8"><LoadingBlock label="Loading sales overview…" rows={2} /></div>
        <div className="xl:col-span-4"><LoadingBlock label="Loading order statuses…" rows={2} /></div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const result = await fetchDashboardData({
        force,
        onBackground: (fresh) => { setData(fresh); setError(''); },
      });
      setData(result);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load dashboard data.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['orders', 'products', 'customer_profiles'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const metrics = data?.metrics;

  const statCards = metrics
    ? [
        { label: 'Total orders', value: metrics.totalOrders, note: `${metrics.cancelledOrders} cancelled`, icon: ReceiptText, accent: 'dark' },
        { label: 'New / pending', value: metrics.pendingOrders, note: 'Awaiting confirmation', icon: Clock3, accent: 'amber' },
        { label: 'Confirmed orders', value: metrics.confirmedOrders, note: 'Ready for fulfilment', icon: CheckCircle2, accent: 'blue' },
        { label: 'Delivered orders', value: metrics.deliveredOrders, note: 'Completed orders', icon: PackageCheck, accent: 'green' },
        { label: 'Total products', value: metrics.totalProducts, note: `${metrics.lowStockProducts} low on stock`, icon: Package, accent: 'gold' },
        { label: 'Active products', value: metrics.activeProducts, note: 'Visible on storefront', icon: TrendingUp, accent: 'green' },
        { label: 'Out of stock', value: metrics.outOfStockProducts, note: 'Needs restocking', icon: PackageX, accent: 'red' },
        { label: 'Total customers', value: metrics.totalCustomers, note: 'Registered profiles', icon: Users, accent: 'blue' },
      ]
    : [];

  return (
    <>
      <PageHeader
        eyebrow="STORE OVERVIEW"
        title="Dashboard"
        subtitle="A live pulse of orders, catalogue health and customer activity across your store."
        actions={
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
            Refresh
          </button>
        }
      />

      {error && !data ? (
        <ErrorBlock title="Dashboard data unavailable" message={error} onRetry={() => load()} />
      ) : loading && !data ? (
        <DashboardSkeleton />
      ) : data && metrics ? (
        <div className="grid grid-cols-1 gap-5">
          {error && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Showing the last loaded data — refresh failed: {error}
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Store statistics">
            {statCards.map((card) => (
              <StatCard key={card.label} {...card} />
            ))}
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12" aria-label="Sales and order charts">
            <div className="card xl:col-span-8">
              <div className="card-head flex-wrap">
                <div>
                  <h2 className="section-title">Sales overview</h2>
                  <p className="mt-1 text-[11.5px] text-[var(--muted)]">Daily order revenue over the last 14 days</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">Total revenue</p>
                  <p className="font-display text-[26px] font-semibold leading-tight text-[var(--ink)]">{formatCurrency(metrics.totalRevenue)}</p>
                </div>
              </div>
              <div className="card-body pt-4">
                <SalesChart data={data.salesSeries} />
              </div>
              <div className="card-foot flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-[var(--muted)]">
                <span>Excludes cancelled and refunded orders</span>
                <span>
                  Average order value: <strong className="font-semibold text-[var(--ink)]">{formatCurrency(metrics.averageOrderValue)}</strong>
                </span>
              </div>
            </div>

            <div className="card xl:col-span-4">
              <div className="card-head">
                <div>
                  <h2 className="section-title">Order status</h2>
                  <p className="mt-1 text-[11.5px] text-[var(--muted)]">Current fulfilment mix</p>
                </div>
              </div>
              <div className="card-body pt-5">
                <OrderStatusChart data={data.statusSeries} />
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12" aria-label="Recent orders and best sellers">
            <div className="card xl:col-span-7">
              <div className="card-head">
                <div>
                  <h2 className="section-title">Recent orders</h2>
                  <p className="mt-1 text-[11.5px] text-[var(--muted)]">Latest customer activity</p>
                </div>
                <Link to="/orders" className="btn btn-ghost btn-sm">
                  View all <ArrowUpRight size={13} />
                </Link>
              </div>
              <div className="card-body pt-4">
                {data.recentOrders.length === 0 ? (
                  <EmptyBlock
                    icon={ReceiptText}
                    title="No orders yet"
                    text="New customer orders will appear here automatically as soon as they are placed."
                    className="!py-10"
                  />
                ) : (
                  <ul className="grid gap-1">
                    {data.recentOrders.map((order) => (
                      <li key={order.id}>
                        <Link to={`/orders/${order.id}`} className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-3 py-3 transition-colors hover:bg-[var(--ivory)]">
                          <div className="min-w-0 flex-1 basis-[180px]">
                            <p className="truncate text-[12.5px] font-semibold text-[var(--ink)] group-hover:text-[var(--gold-dark)]">
                              {order.order_number || 'Order'}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                              {order.shipping_name || 'Customer'}{order.customer_email ? ` · ${order.customer_email}` : ''}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[12px] font-semibold text-[var(--ink)]">{formatCurrency(order.grand_total)}</p>
                            <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">{formatDate(order.created_at, { time: false })}</p>
                          </div>
                          <OrderStatusBadge status={order.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="card xl:col-span-5">
              <div className="card-head">
                <div>
                  <h2 className="section-title">Best-selling products</h2>
                  <p className="mt-1 text-[11.5px] text-[var(--muted)]">Ranked by units sold</p>
                </div>
                <Link to="/products" className="btn btn-ghost btn-sm">
                  Catalogue <ArrowUpRight size={13} />
                </Link>
              </div>
              <div className="card-body pt-4">
                {data.bestSellers.length === 0 ? (
                  <EmptyBlock
                    icon={ShoppingBag}
                    title="No sales data yet"
                    text="Your top-performing fragrances will be ranked here once orders are placed."
                    className="!py-10"
                  />
                ) : (
                  <ol className="grid gap-2.5">
                    {data.bestSellers.map((product, index) => (
                      <li key={product.id || product.name} className="flex items-center gap-3.5 py-1">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--ivory)] text-[11px] font-bold text-[var(--gold-dark)]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        {product.image ? (
                          <img src={resolveMediaUrl(product.image)} alt="" className="thumb !h-12 !w-10" />
                        ) : (
                          <span className="grid h-12 w-10 shrink-0 place-items-center rounded-lg bg-[var(--ivory)] text-[var(--muted)]">
                            <Package size={16} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-semibold text-[var(--ink)]">{product.name}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{product.units} {product.units === 1 ? 'unit' : 'units'} sold</p>
                        </div>
                        <p className="shrink-0 text-[12px] font-semibold text-[var(--ink)]">{formatCurrency(product.revenue)}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </section>

          <section className="card" aria-label="Recent activity">
            <div className="card-head">
              <div>
                <h2 className="section-title">Recent activity</h2>
                <p className="mt-1 text-[11.5px] text-[var(--muted)]">Orders and catalogue updates across the store</p>
              </div>
              <span className="hidden items-center gap-1.5 text-[11px] text-[var(--muted)] sm:inline-flex">
                <Activity size={13} className="text-[var(--gold-dark)]" /> Live feed
              </span>
            </div>
            <div className="card-body pt-4">
              {data.recentActivity.length === 0 ? (
                <EmptyBlock icon={Activity} title="No activity yet" text="Order updates and product changes will be listed here." className="!py-8" />
              ) : (
                <ul className="grid gap-0.5">
                  {data.recentActivity.map((event) => {
                    const Icon = ACTIVITY_ICONS[event.type] || Activity;
                    return (
                      <li key={event.id}>
                        <Link to={event.to} className="group flex items-start gap-3.5 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-[var(--ivory)]">
                          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--line)] bg-[#fcfbf8] text-[var(--gold-dark)]">
                            <Icon size={15} strokeWidth={1.7} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-semibold text-[var(--ink)] group-hover:text-[var(--gold-dark)]">{event.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">{event.detail}</p>
                          </div>
                          <span className="mt-0.5 shrink-0 text-[10.5px] text-[var(--muted)]" title={formatDate(event.timestamp)}>{formatRelative(event.timestamp)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
