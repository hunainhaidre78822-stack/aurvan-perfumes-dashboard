import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, RefreshCw, Search, Users, X } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { EmptyBlock, ErrorBlock, Spinner, TableSkeleton } from '../components/common/StateBlocks';
import { fetchCustomers } from '../lib/customers';
import { getErrorMessage } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { formatCurrency, formatDate, formatNumber, initials } from '../utils/format';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const rows = await fetchCustomers({
        force,
        onBackground: (fresh) => { setCustomers(fresh); setError(''); },
      });
      setCustomers(rows);
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load customers.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(['customer_profiles', 'orders'], () => load({ silent: true }));

  const refresh = async () => {
    setRefreshing(true);
    await load({ silent: true, force: true });
  };

  const stats = useMemo(() => {
    const totalSpent = customers.reduce((sum, customer) => sum + Number(customer.totalSpent || 0), 0);
    const withOrders = customers.filter((customer) => customer.totalOrders > 0);
    return {
      total: customers.length,
      withOrders: withOrders.length,
      repeat: customers.filter((customer) => customer.totalOrders > 1).length,
      totalSpent,
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) =>
      [customer.fullName, customer.email, customer.phone, customer.city, customer.province]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [customers, search]);

  return (
    <>
      <PageHeader
        eyebrow="AUDIENCE"
        title="Customers"
        subtitle="Customers who have created a profile or placed an order on the storefront."
        actions={
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={refreshing || loading}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
            Refresh
          </button>
        }
      />

      {error && customers.length === 0 && !loading ? (
        <ErrorBlock title="Customers could not be loaded" message={error} onRetry={() => load()} />
      ) : (
        <div className="grid gap-4">
          {error && customers.length > 0 && (
            <div className="rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-xs text-[var(--warning)]">
              Could not refresh customers — showing the last loaded list. {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total customers', value: formatNumber(stats.total), dot: 'bg-[var(--gold)]' },
              { label: 'With orders', value: formatNumber(stats.withOrders), dot: 'bg-[var(--info)]' },
              { label: 'Repeat customers', value: formatNumber(stats.repeat), dot: 'bg-[var(--success)]' },
              { label: 'Lifetime spend', value: formatCurrency(stats.totalSpent), dot: 'bg-[var(--ink)]' },
            ].map((item) => (
              <div key={item.label} className="card flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="stat-label">{item.label}</p>
                  <p className="mt-1 truncate font-display text-[26px] font-semibold leading-none text-[var(--ink)]" title={item.value}>
                    {loading && customers.length === 0 ? '—' : item.value}
                  </p>
                </div>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dot}`} />
              </div>
            ))}
          </div>

          <div className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="field flex-1">
              <label className="label" htmlFor="customers-search">Search customers</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="customers-search"
                  type="search"
                  className="input pl-9"
                  placeholder="Name, email, phone or city"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>
            {search && (
              <button type="button" className="btn btn-ghost" onClick={() => setSearch('')}>
                <X size={14} /> Clear
              </button>
            )}
          </div>

          {loading && customers.length === 0 ? (
            <TableSkeleton rows={5} cols={6} />
          ) : filtered.length === 0 ? (
            <div className="card">
              <EmptyBlock
                icon={Users}
                title={customers.length === 0 ? 'No customers yet' : 'No customers match your search'}
                text={
                  customers.length === 0
                    ? 'Customer profiles are created automatically when shoppers sign in with email on the storefront. Order-only customers also appear here.'
                    : 'Try searching with a different name, email or phone number.'
                }
                action={
                  search ? (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setSearch('')}>
                      <X size={13} /> Clear search
                    </button>
                  ) : null
                }
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
                {filtered.map((customer) => (
                  <article key={customer.id} className="card flex flex-col p-4">
                    <div className="flex items-start gap-3">
                      <span className="avatar !h-10 !w-10 !bg-[var(--ivory)] !text-[var(--gold-dark)]">
                        {initials(customer.fullName || customer.email)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-semibold leading-snug text-[var(--ink)]">
                          {customer.fullName || 'Unnamed customer'}
                        </p>
                        <p className="mt-0.5 break-all text-[11px] text-[var(--muted)]">{customer.email || 'No email on file'}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)]">{customer.phone || 'No phone saved'}</p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-[var(--ivory)] px-2.5 py-2">
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">Orders</p>
                        <p className="mt-0.5 text-[13px] font-semibold text-[var(--ink)]">{customer.totalOrders}</p>
                      </div>
                      <div className="rounded-xl bg-[var(--ivory)] px-2.5 py-2">
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">Spent</p>
                        <p className="mt-0.5 truncate text-[13px] font-semibold text-[var(--ink)]" title={formatCurrency(customer.totalSpent)}>
                          {formatCurrency(customer.totalSpent)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[var(--ivory)] px-2.5 py-2">
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">Last order</p>
                        <p className="mt-0.5 text-[11.5px] font-semibold text-[var(--ink)]">
                          {customer.lastOrderAt ? formatDate(customer.lastOrderAt, { time: false }) : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                      <p className="text-[10.5px] text-[var(--muted)]">Joined {formatDate(customer.createdAt, { time: false })}</p>
                      <Link to={`/customers/${customer.id}`} className="btn btn-outline btn-sm">
                        <Eye size={13} /> Profile
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              <div className="table-shell hidden lg:block">
                <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Orders</th>
                      <th>Total spent</th>
                      <th>Last order</th>
                      <th>Registered</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((customer) => (
                      <tr key={customer.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="avatar !bg-[var(--ivory)] !text-[var(--gold-dark)]">
                              {initials(customer.fullName || customer.email)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--ink)]">{customer.fullName || 'Unnamed customer'}</p>
                              <p className="mt-0.5 max-w-[230px] truncate text-[11px] text-[var(--muted)]" title={customer.email}>
                                {customer.email || 'No email on file'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-[var(--ink-soft)]">{customer.phone || '—'}</td>
                        <td>
                          <span className="font-semibold text-[var(--ink)]">{customer.totalOrders}</span>
                        </td>
                        <td className="font-semibold text-[var(--ink)]">{formatCurrency(customer.totalSpent)}</td>
                        <td className="whitespace-nowrap text-[var(--muted)]">
                          {customer.lastOrderAt ? formatDate(customer.lastOrderAt, { time: false }) : '—'}
                        </td>
                        <td className="whitespace-nowrap text-[var(--muted)]">{formatDate(customer.createdAt, { time: false })}</td>
                        <td className="text-right">
                          <Link to={`/customers/${customer.id}`} className="btn btn-outline btn-sm">
                            <Eye size={13} /> Profile
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </>
          )}

          {!loading && filtered.length > 0 && (
            <p className="text-[11.5px] text-[var(--muted)]">
              Showing {filtered.length} of {customers.length} {customers.length === 1 ? 'customer' : 'customers'}
            </p>
          )}
        </div>
      )}
    </>
  );
}
