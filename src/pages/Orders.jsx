import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Eye,
  ReceiptText,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Drawer from '../components/common/Drawer';
import { EmptyBlock, ErrorBlock, Spinner, TableSkeleton } from '../components/common/StateBlocks';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/common/StatusBadge';
import OrderDetailPanel from '../components/orders/OrderDetailPanel';
import OrderStatusActions from '../components/orders/OrderStatusActions';
import PackingSlipPrint from '../components/orders/PackingSlipPrint';
import { fetchOrders } from '../lib/orders';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatCurrency, formatDate } from '../utils/format';

const STATUS_TABS = [
  { key: 'all', label: 'All orders', match: () => true },
  { key: 'pending', label: 'New / Pending', match: (order) => order.status === 'pending' },
  { key: 'cancellation_requested', label: 'Cancellation requests', match: (order) => order.status === 'cancellation_requested' },
  { key: 'confirmed', label: 'Confirmed', match: (order) => order.status === 'confirmed' },
  { key: 'delivered', label: 'Delivered', match: (order) => order.status === 'delivered' },
  { key: 'cancelled', label: 'Cancelled', match: (order) => order.status === 'cancelled' },
];

function inDateRange(createdAt, from, to) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return true;
  if (from) {
    const start = new Date(`${from}T00:00:00`);
    if (date < start) return false;
  }
  if (to) {
    const end = new Date(`${to}T23:59:59.999`);
    if (date > end) return false;
  }
  return true;
}

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = STATUS_TABS.some((tab) => tab.key === searchParams.get('status')) ? searchParams.get('status') : 'all';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [statusTab, setStatusTab] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const rows = await fetchOrders({
        force,
        onBackground: (fresh) => { setOrders(fresh); setError(''); },
      });
      setOrders(rows);
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load orders.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['orders', 'order_items'], () => load({ silent: true }));

  const changeTab = (key) => {
    setStatusTab(key);
    const next = new URLSearchParams(searchParams);
    if (key === 'all') next.delete('status');
    else next.set('status', key);
    setSearchParams(next, { replace: true });
  };

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const counts = useMemo(() => {
    const result = { all: orders.length };
    STATUS_TABS.slice(1).forEach((tab) => {
      result[tab.key] = orders.filter((order) => tab.match(order)).length;
    });
    return result;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    const activeTab = STATUS_TABS.find((tab) => tab.key === statusTab) || STATUS_TABS[0];
    return orders.filter((order) => {
      if (!activeTab.match(order)) return false;
      if (!inDateRange(order.created_at, fromDate, toDate)) return false;
      if (!query) return true;
      const haystack = [
        order.order_number,
        order.id,
        order.shipping_name,
        order.customer_email,
        order.shipping_phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [orders, statusTab, search, fromDate, toDate]);

  const selectedOrder = useMemo(
    () => (selectedId ? orders.find((order) => order.id === selectedId) || null : null),
    [orders, selectedId]
  );

  const hasFilters = Boolean(search || fromDate || toDate || statusTab !== 'all');
  const selectedSlipOrders = useMemo(() => selectedOrderIds.map((id) => orders.find((order) => order.id === id)).filter(Boolean), [orders, selectedOrderIds]);
  const allVisibleSelected = filteredOrders.length > 0 && filteredOrders.every((order) => selectedOrderIds.includes(order.id));
  const toggleOrderSelection = (id) => setSelectedOrderIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const toggleVisibleSelection = () => setSelectedOrderIds((current) => allVisibleSelected ? current.filter((id) => !filteredOrders.some((order) => order.id === id)) : [...new Set([...current, ...filteredOrders.map((order) => order.id)])]);

  const clearFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    changeTab('all');
  };

  const handleOrderUpdated = (updated) => {
    if (!updated?.id) return;
    setOrders((current) => current.map((order) => (order.id === updated.id ? { ...order, ...updated } : order)));
  };

  return (
    <>
      <PageHeader
        eyebrow="FULFILMENT"
        title="Orders"
        subtitle="Review incoming orders, confirm purchases and keep customers updated by email."
        actions={
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
            Refresh
          </button>
        }
      />

      {error && orders.length === 0 && !loading ? (
        <ErrorBlock title="Orders could not be loaded" message={error} onRetry={() => load()} />
      ) : (
        <div className="grid gap-4">
          {error && orders.length > 0 && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Could not refresh orders — showing the last loaded list. {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-white p-1.5 shadow-[var(--shadow-card)]">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => changeTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-colors ${
                  statusTab === tab.key
                    ? 'bg-[var(--ink)] text-white'
                    : 'text-[var(--ink-soft)] hover:bg-[var(--ivory)]'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    statusTab === tab.key ? 'bg-white/15 text-[var(--gold)]' : 'bg-[var(--ivory)] text-[var(--muted)]'
                  }`}
                >
                  {loading ? '…' : counts[tab.key] ?? 0}
                </span>
              </button>
            ))}
          </div>

          {selectedOrderIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--gold)]/40 bg-[#fbf8f0] px-4 py-3">
              <div><strong className="text-[13px]">{selectedOrderIds.length} orders selected</strong><p className="text-[11px] text-[var(--muted)]">Print four packing slips per A4 sheet.</p></div>
              <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={13} /> Generate {selectedOrderIds.length} slips</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedOrderIds([])}>Clear selection</button></div>
            </div>
          )}
          <div className="card card-pad grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
            <div className="field">
              <label className="label" htmlFor="orders-search">Search orders</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="orders-search"
                  type="search"
                  className="input pl-9"
                  placeholder="Order number, customer name, email or phone"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="orders-from">From date</label>
              <div className="relative">
                <CalendarDays size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="orders-from"
                  type="date"
                  className="input pl-9"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="orders-to">To date</label>
              <div className="relative">
                <CalendarDays size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="orders-to"
                  type="date"
                  className="input pl-9"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => setToDate(event.target.value)}
                />
              </div>
            </div>
            <button type="button" className="btn btn-ghost" onClick={clearFilters} disabled={!hasFilters}>
              <X size={14} /> Clear
            </button>
          </div>

          {loading && orders.length === 0 ? (
            <TableSkeleton rows={6} cols={6} />
          ) : (
            <div className="table-shell">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th><input aria-label="Select all visible orders" type="checkbox" checked={allVisibleSelected} onChange={toggleVisibleSelection} /></th>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Placed</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => {
                      const itemCount = (order.order_items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
                      const address = order.shipping_address;
                      const city = address && typeof address === 'object' ? (address.city || address.province || address.country || '') : '';
                      return (
                        <tr key={order.id} className="cursor-pointer" onClick={() => setSelectedId(order.id)}>
                          <td><input aria-label={'Select order ' + (order.order_number || order.id)} type="checkbox" checked={selectedOrderIds.includes(order.id)} onClick={(event) => event.stopPropagation()} onChange={() => toggleOrderSelection(order.id)} /></td>
                          <td>
                            <Link
                              to={`/orders/${order.id}`}
                              onClick={(event) => event.stopPropagation()}
                              className="font-semibold text-[var(--ink)] hover:text-[var(--gold-dark)]"
                            >
                              {order.order_number || 'Order'}
                            </Link>
                            {city ? (
                              <p className="mt-0.5 truncate text-[10.5px] text-[var(--muted)]">{city}</p>
                            ) : null}
                          </td>
                          <td>
                            <p className="font-medium text-[var(--ink)]">{order.shipping_name || '—'}</p>
                            <p className="mt-0.5 max-w-[210px] truncate text-[11px] text-[var(--muted)]" title={order.customer_email || ''}>
                              {order.customer_email || 'No email'}
                            </p>
                          </td>
                          <td>
                            <span className="font-semibold text-[var(--ink)]">{itemCount}</span>
                            <span className="text-[var(--muted)]"> {itemCount === 1 ? 'item' : 'items'}</span>
                          </td>
                          <td className="font-semibold text-[var(--ink)]">{formatCurrency(order.grand_total, order.currency)}</td>
                          <td><OrderStatusBadge status={order.status} /></td>
                          <td><PaymentStatusBadge status={order.payment_status} /></td>
                          <td className="whitespace-nowrap text-[var(--muted)]">{formatDate(order.created_at)}</td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedId(order.id);
                              }}
                            >
                              <Eye size={13} /> View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredOrders.length === 0 && (
                <EmptyBlock
                  icon={ReceiptText}
                  title={orders.length === 0 ? 'No orders yet' : 'No orders match these filters'}
                  text={
                    orders.length === 0
                      ? 'When customers place an order on the storefront, it will appear here in real time.'
                      : 'Try changing the status tab, search text or date range.'
                  }
                  action={
                    orders.length > 0 && hasFilters ? (
                      <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
                        <X size={13} /> Clear filters
                      </button>
                    ) : null
                  }
                />
              )}
            </div>
          )}

          {!loading && filteredOrders.length > 0 && (
            <p className="text-[11.5px] text-[var(--muted)]">
              Showing {filteredOrders.length} of {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              <span className="lg:hidden"> · Tap an order row to open its details</span>
            </p>
          )}
        </div>
      )}

      {selectedSlipOrders.length > 0 && <PackingSlipPrint orders={selectedSlipOrders} />}

      {selectedOrder && (
        <Drawer
          eyebrow="ORDER DETAILS"
          title={selectedOrder.order_number || 'Order'}
          subtitle={`Placed ${formatDate(selectedOrder.created_at)}`}
          onClose={() => setSelectedId(null)}
          footer={
            <div className="flex flex-col gap-3">
              <button type="button" className="btn btn-primary btn-sm w-full" onClick={() => window.print()}>
                <Printer size={14} /> Generate Invoice
              </button>
              <OrderStatusActions order={selectedOrder} onUpdated={handleOrderUpdated} size="sm" />
              <Link to={`/orders/${selectedOrder.id}`} className="btn btn-outline btn-sm justify-between">
                Open full order page <ChevronRight size={14} />
              </Link>
            </div>
          }
        >
          <OrderDetailPanel order={selectedOrder} showPackingSlipPrint={selectedSlipOrders.length === 0} />
        </Drawer>
      )}
    </>
  );
}
