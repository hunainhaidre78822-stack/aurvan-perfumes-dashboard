import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { Spinner } from '../common/StateBlocks';
import { createProductSize, deleteProductSize, fetchProductSizes } from '../../lib/sizes';
import { getErrorMessage } from '../../lib/supabase';

export default function SizeManagerDialog({ onClose, onChanged }) {
  const [sizes, setSizes] = useState([]);
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSizes(await fetchProductSizes({ force: true }));
      setError('');
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Could not load sizes. Apply the product sizes migration first.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape' && !saving && !removingId) onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, removingId, saving]);

  const add = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await createProductSize(value);
      setValue('');
      await load();
      onChanged?.();
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Could not add this size.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (size) => {
    setRemovingId(size.id);
    setError('');
    try {
      await deleteProductSize(size.id, size.name);
      await load();
      onChanged?.();
    } catch (removeError) {
      setError(getErrorMessage(removeError, 'Could not delete this size.'));
    } finally {
      setRemovingId('');
    }
  };

  return createPortal(
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !removingId) onClose(); }}>
      <section className="modal-card max-h-[85vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="size-manager-title">
        <div className="flex items-start justify-between gap-4 p-6 pb-0">
          <div><span className="eyebrow">PRODUCT CATALOGUE</span><h2 id="size-manager-title" className="mt-1 font-display text-[26px] font-semibold text-[var(--ink)]">Manage sizes</h2></div>
          <button type="button" className="btn btn-ghost btn-icon -mr-1 -mt-1" onClick={onClose} aria-label="Close size manager"><X size={17}/></button>
        </div>
        <div className="space-y-4 p-6">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={add}>
            <input className="input min-w-0 flex-1" value={value} onChange={(event) => setValue(event.target.value)} placeholder="e.g. 20 ml" aria-label="New product size" />
            <button className="btn btn-primary" type="submit" disabled={saving || !value.trim()}>{saving ? <Spinner size={14}/> : <Plus size={14}/>} Add size</button>
          </form>
          {error && <p className="field-error" role="alert">{error}</p>}
          {loading ? <div className="flex justify-center py-8"><Spinner size={18}/></div> : sizes.length ? <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
            {sizes.map((size) => <li key={size.id} className="flex items-center justify-between gap-3 px-3 py-2.5"><span className="text-[13px] font-medium text-[var(--ink)]">{size.name}</span><button className="btn btn-ghost btn-icon text-[var(--danger)]" type="button" onClick={() => remove(size)} disabled={Boolean(removingId)} aria-label={`Delete ${size.name}`}>{removingId === size.id ? <Spinner size={14}/> : <Trash2 size={14}/>}</button></li>)}
          </ul> : <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-[12px] text-[var(--muted)]">No sizes yet. Add the first product size above.</p>}
          <button type="button" className="btn btn-outline w-full" onClick={load} disabled={loading}><RefreshCw size={14}/> Refresh sizes</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
