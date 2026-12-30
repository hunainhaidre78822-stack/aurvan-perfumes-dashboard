import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { Spinner } from '../components/common/StateBlocks';
import { SoftBadge } from '../components/common/StatusBadge';
import { useAuth } from '../lib/auth';
import { MEDIA_BUCKET } from '../lib/storage';
import { isSupabaseConfigured, requireSupabase } from '../lib/supabase';
import { formatDate } from '../utils/format';

const CHECKS = [
  { key: 'products', label: 'Catalogue access', description: 'Products and stock are available to manage', table: 'products' },
  { key: 'orders', label: 'Orders access', description: 'Orders and their items are available to manage', table: 'orders' },
  { key: 'promotion_banners', label: 'Promotions access', description: 'Banners and placements are available to manage', table: 'promotion_banners' },
  { key: 'customer_profiles', label: 'Customer profiles access', description: 'Customer profiles and order history are available to view', table: 'customer_profiles' },
];

const UNAVAILABLE_MESSAGE = 'Not reachable right now. Please try again in a moment.';
const DEFAULT_DELIVERY_RATES = {
  karachiCityName: 'Karachi',
  karachiFee: '200',
  sindhFee: '300',
  outsideSindhFee: '350',
};

export default function Settings() {
  const { user } = useAuth();
  const storefrontUrl = import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5177';
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [checkedAt, setCheckedAt] = useState(null);
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('10000');
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [deliveryRates, setDeliveryRates] = useState(DEFAULT_DELIVERY_RATES);
  const [deliveryFeeLoading, setDeliveryFeeLoading] = useState(true);
  const [deliveryFeeSaving, setDeliveryFeeSaving] = useState(false);
  const [deliveryFeeMessage, setDeliveryFeeMessage] = useState('');
  const [deliveryFeeError, setDeliveryFeeError] = useState('');

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      let result = await requireSupabase().from('store_settings').select('delivery_fee, free_delivery_threshold, announcement_enabled, announcement_text, delivery_rate_config').eq('id', 'default').maybeSingle();
      if (result.error && /(announcement_enabled|announcement_text|delivery_rate_config).*(does not exist|not found|schema cache)/i.test(result.error.message || '')) {
        result = await requireSupabase().from('store_settings').select('delivery_fee, free_delivery_threshold').eq('id', 'default').maybeSingle();
      }
      const { data, error } = result;
        if (!active) return;
        if (error) setDeliveryFeeError(getErrorMessage(error, 'Could not load delivery charges.'));
        else {
          setDeliveryFee(String(data?.delivery_fee ?? 0));
          setFreeDeliveryThreshold(String(data?.free_delivery_threshold ?? 10000));
          setAnnouncementText(String(data?.announcement_text || ''));
          setAnnouncementEnabled(data?.announcement_enabled === true);
          setDeliveryRates({ ...DEFAULT_DELIVERY_RATES, ...(data?.delivery_rate_config || {}) });
        }
    };
    loadSettings()
      .catch((error) => { if (active) setDeliveryFeeError(getErrorMessage(error, 'Could not load delivery charges.')); })
      .finally(() => { if (active) setDeliveryFeeLoading(false); });
    return () => { active = false; };
  }, []);

  const saveDeliveryFee = async (event) => {
    event.preventDefault();
    const amount = Number(deliveryFee);
    const threshold = Number(freeDeliveryThreshold);
    const rates = ['karachiFee', 'sindhFee', 'outsideSindhFee'].map((key) => Number(deliveryRates[key]));
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(threshold) || threshold < 0 || rates.some((rate) => !Number.isFinite(rate) || rate < 0)) { setDeliveryFeeError('Enter valid delivery amounts of zero or more.'); return; }
    setDeliveryFeeSaving(true); setDeliveryFeeError(''); setDeliveryFeeMessage('');
    try {
      const { error } = await requireSupabase().from('store_settings')
        .upsert({ id: 'default', delivery_fee: amount, free_delivery_threshold: threshold, announcement_text: announcementText.trim(), announcement_enabled: announcementEnabled, delivery_rate_config: { ...deliveryRates, karachiFee: Number(deliveryRates.karachiFee), sindhFee: Number(deliveryRates.sindhFee), outsideSindhFee: Number(deliveryRates.outsideSindhFee) }, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) throw error;
      setDeliveryFee(String(amount));
      setFreeDeliveryThreshold(String(threshold));
      setDeliveryFeeMessage('Delivery rates and announcement saved.');
    } catch (error) { setDeliveryFeeError(getErrorMessage(error, 'Could not save delivery charges.')); }
    finally { setDeliveryFeeSaving(false); }
  };

  const runDiagnostics = async () => {
    setRunning(true);
    setResults(null);
    const next = {};
    try {
      const client = requireSupabase();
      await Promise.all(
        CHECKS.map(async (check) => {
          try {
            const { count, error } = await client
              .from(check.table)
              .select('*', { count: 'exact', head: true });
            if (error) {
              next[check.key] = { ok: false, message: UNAVAILABLE_MESSAGE };
            } else {
              const total = count ?? 0;
              next[check.key] = { ok: true, message: `Connected · ${total} ${total === 1 ? 'record' : 'records'} available` };
            }
          } catch {
            next[check.key] = { ok: false, message: UNAVAILABLE_MESSAGE };
          }
        })
      );

      try {
        const { error } = await client.storage.from(MEDIA_BUCKET).list('', { limit: 1 });
        if (error) {
          next.storage = { ok: false, message: 'Image uploads are not available yet. Please contact your website administrator.' };
        } else {
          next.storage = { ok: true, message: 'Product and promotion images are ready to upload' };
        }
      } catch {
        next.storage = { ok: false, message: 'Image uploads could not be checked right now. Please try again.' };
      }
      setCheckedAt(new Date());
    } catch {
      next.general = { ok: false, message: 'The checks could not run right now. Please try again in a moment.' };
    } finally {
      setResults(next);
      setRunning(false);
    }
  };

  const storageResult = results?.storage;

  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE"
        title="Settings"
        subtitle="Account details and a quick health check for your workspace."
        actions={
          <button type="button" className="btn btn-primary" onClick={runDiagnostics} disabled={running}>
            {running ? <Spinner size={14} /> : <RefreshCw size={14} />}
            {running ? 'Running checks…' : 'Run connection checks'}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <div className="grid grid-cols-1 gap-5">
          <section className="card card-pad">
            <span className="eyebrow">STORE CONFIGURATION</span>
            <h2 className="section-title mt-1">Store announcement &amp; delivery</h2>
            <p className="mt-1.5 max-w-2xl text-[11.5px] leading-relaxed text-[var(--muted)]">Set delivery charges and write any short store announcement or tagline. The delivery amount is used in the storefront bag and checkout.</p>
            <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={saveDeliveryFee}>
              <label className="field w-full sm:max-w-xs">
                <span className="label">Fallback delivery fee (PKR)</span>
                <input className="input" type="number" min="0" step="1" inputMode="numeric" value={deliveryFee} onChange={(event) => setDeliveryFee(event.target.value)} disabled={deliveryFeeLoading || deliveryFeeSaving} />
              </label>
              <label className="field w-full sm:max-w-xs"><span className="label">Free delivery threshold (PKR, 0 disables)</span><input className="input" type="number" min="0" step="1" inputMode="numeric" value={freeDeliveryThreshold} onChange={(event) => setFreeDeliveryThreshold(event.target.value)} disabled={deliveryFeeLoading || deliveryFeeSaving}/><span className="hint">Orders at or above this amount get free delivery. Add {'{amount}'} to the announcement only if you want to display it there.</span></label>
              <button type="submit" className="btn btn-primary" disabled={deliveryFeeLoading || deliveryFeeSaving}>{deliveryFeeSaving ? <Spinner size={14}/> : null}{deliveryFeeSaving ? 'Saving…' : 'Save delivery settings'}</button>
            </form>
            <div className="mt-4 grid gap-3 border-t border-[var(--line)] pt-4">
              <div><h3 className="text-[12px] font-semibold text-[var(--ink)]">Delivery rates by area</h3><p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">Checkout uses the Karachi rate for the named city, the Sindh rate for the rest of Sindh, and the outside-Sindh rate for other provinces and territories.</p></div>
              <label className="field w-full sm:max-w-xs"><span className="label">Karachi city name</span><input className="input" type="text" placeholder="Karachi" value={deliveryRates.karachiCityName} onChange={(event) => setDeliveryRates({ ...deliveryRates, karachiCityName: event.target.value })} disabled={deliveryFeeLoading || deliveryFeeSaving}/></label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['karachiFee', 'Karachi delivery fee (PKR)'], ['sindhFee', 'Rest of Sindh (PKR)'], ['outsideSindhFee', 'Outside Sindh (PKR)'],
                ].map(([key, label]) => <label className="field" key={key}><span className="label">{label}</span><input className="input" type="number" min="0" step="1" inputMode="numeric" value={deliveryRates[key]} onChange={(event) => setDeliveryRates({ ...deliveryRates, [key]: event.target.value })} disabled={deliveryFeeLoading || deliveryFeeSaving}/></label>)}
              </div>
            </div>
            <div className="mt-4 grid gap-3 border-t border-[var(--line)] pt-4">
              <label className="field">
                <span className="label">Store announcement or tagline</span>
                <input className="input" type="text" maxLength={160} placeholder="Write any short message for your store" value={announcementText} onChange={(event) => setAnnouncementText(event.target.value)} disabled={deliveryFeeLoading || deliveryFeeSaving}/>
                <span className="hint">Write any message you like. Add {'{amount}'} only if you want to include the free delivery threshold.</span>
              </label>
              <label className="checkbox-row max-w-sm">
                <input type="checkbox" checked={announcementEnabled} onChange={(event) => setAnnouncementEnabled(event.target.checked)} disabled={deliveryFeeLoading || deliveryFeeSaving}/>
                <span><strong>Show announcement</strong><small>Turn off to hide the top storefront message.</small></span>
              </label>
            </div>
            {deliveryFeeLoading && <p className="mt-2 text-[11px] text-[var(--muted)]">Loading current delivery fee…</p>}
            {deliveryFeeError && <p className="mt-2 text-[11.5px] text-[var(--danger)]">{deliveryFeeError}</p>}
            {deliveryFeeMessage && <p className="mt-2 text-[11.5px] text-[var(--success)]">{deliveryFeeMessage}</p>}
          </section>

          <section className="card card-pad">
            <span className="eyebrow">ORDER NOTIFICATIONS</span>
            <h2 className="section-title mt-1">Customer email setup</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--muted)]">The confirmation email is sent by the <strong>order-email</strong> Edge Function. Supabase Auth SMTP is separate; configuring OTP emails alone does not configure order notifications.</p>
            <div className="mt-3 rounded-xl border border-[var(--line)] bg-[#fcfbf8] p-3 text-[11.5px] leading-relaxed">
              <p className="font-semibold text-[var(--ink)]">Add these secrets in Supabase → Edge Functions → Secrets:</p>
              <ul className="mt-2 grid gap-1 text-[var(--muted)]">
                <li><code>SMTP_HOST</code> = smtp.gmail.com</li>
                <li><code>SMTP_PORT</code> = 465</li>
                <li><code>SMTP_USER</code> = aurevanfragranceofficial@gmail.com</li>
                <li><code>SMTP_PASS</code> = Gmail App Password (keep private)</li>
                <li><code>SMTP_FROM</code> = aurevanfragranceofficial@gmail.com</li>
                <li><code>ADMIN_EMAIL</code> = aurevanfragranceofficial@gmail.com</li>
              </ul>
            </div>
            <a className="btn btn-outline btn-sm mt-3" href="https://supabase.com/dashboard/project/lixqkoclylweybnhiycq/functions/secrets" target="_blank" rel="noreferrer">Open Edge Function Secrets <ExternalLink size={13}/></a>
          </section>

          <section className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <span className="eyebrow">HEALTH CHECK</span>
                <h2 className="section-title mt-1">Connection health</h2>
              </div>
              {checkedAt && (
                <span className="text-[11px] text-[var(--muted)]">Checked {formatDate(checkedAt)}</span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {CHECKS.map((check) => {
                const result = results?.[check.key];
                return (
                  <div key={check.key} className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[#fcfbf8] px-4 py-3">
                    <span className="mt-0.5 shrink-0">
                      {result ? (
                        result.ok ? <CheckCircle2 size={17} className="text-[var(--success)]" /> : <XCircle size={17} className="text-[var(--danger)]" />
                      ) : (
                        <span className="block h-[17px] w-[17px] rounded-full border border-dashed border-[var(--line-strong)]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-[var(--ink)]">{check.label}</p>
                      <p className="mt-0.5 break-words text-[11.5px] text-[var(--muted)]">
                        {result ? result.message : check.description}
                      </p>
                    </div>
                    {result && <SoftBadge tone={result.ok ? 'success' : 'danger'}>{result.ok ? 'OK' : 'Failed'}</SoftBadge>}
                  </div>
                );
              })}

              <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[#fcfbf8] px-4 py-3">
                <span className="mt-0.5 shrink-0">
                  {storageResult ? (
                    storageResult.ok ? <CheckCircle2 size={17} className="text-[var(--success)]" /> : <XCircle size={17} className="text-[var(--danger)]" />
                  ) : (
                    <span className="block h-[17px] w-[17px] rounded-full border border-dashed border-[var(--line-strong)]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[var(--ink)]">Image storage</p>
                  <p className="mt-0.5 break-words text-[11.5px] text-[var(--muted)]">
                    {storageResult ? storageResult.message : 'Upload product and promotion images'}
                  </p>
                </div>
                {storageResult && <SoftBadge tone={storageResult.ok ? 'success' : 'danger'}>{storageResult.ok ? 'OK' : 'Failed'}</SoftBadge>}
              </div>

              {results?.general && (
                <div className="rounded-xl border border-[#f3cbc7] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger)]">
                  {results.general.message}
                </div>
              )}

              {!results && !running && (
                <p className="mt-1 flex items-start gap-2 text-[11.5px] leading-relaxed text-[var(--muted)]">
                  <CircleAlert size={14} className="mt-0.5 shrink-0 text-[var(--gold-dark)]" />
                  Run the checks to confirm that orders, catalogue, promotions, customer profiles and image uploads are all available in this workspace.
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className="grid grid-cols-1 gap-4 xl:sticky xl:top-[92px]">
          <section className="card card-pad">
            <span className="eyebrow">ACCOUNT</span>
            <div className="mt-4 flex items-center gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--ink)] text-[var(--gold)]">
                <UserRound size={20} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[var(--ink)]">{user?.email}</p>
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">Signed in as administrator</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[var(--line)] pt-4 text-[12px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Access</dt>
                <dd><SoftBadge tone="gold">Administrator</SoftBadge></dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Last sign in</dt>
                <dd className="font-medium text-[var(--ink)]">{user?.last_sign_in_at ? formatDate(user.last_sign_in_at) : '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Session</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-[var(--success)]">
                  <ShieldCheck size={13} /> Active &amp; secure
                </dd>
              </div>
            </dl>
          </section>

          <section className="card card-pad">
            <span className="eyebrow">CONNECTION</span>
            <h2 className="section-title mt-1">Store connection</h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-[12px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Store data</dt>
                <dd>
                  <SoftBadge tone={isSupabaseConfigured ? 'success' : 'danger'}>
                    {isSupabaseConfigured ? 'Connected' : 'Not connected'}
                  </SoftBadge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Live updates</dt>
                <dd><SoftBadge tone="info">Enabled</SoftBadge></dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted)]">Fast page loads</dt>
                <dd><SoftBadge tone="info">Cached &amp; refreshed</SoftBadge></dd>
              </div>
            </dl>
            <p className="mt-4 flex items-start gap-2 border-t border-[var(--line)] pt-3.5 text-[11px] leading-relaxed text-[var(--muted)]">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-[var(--gold-dark)]" />
              This workspace is securely connected to your store. Sensitive account credentials are never stored in the browser.
            </p>
          </section>

          <section className="card card-pad">
            <span className="eyebrow">STOREFRONT</span>
            <h2 className="section-title mt-1">Customer website</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
              This dashboard and the customer website share the same live store, so product, promotion and order changes sync automatically.
            </p>
            <a href={storefrontUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm mt-4">
              Open storefront <ExternalLink size={13} />
            </a>
          </section>
        </aside>
      </div>
    </>
  );
}
