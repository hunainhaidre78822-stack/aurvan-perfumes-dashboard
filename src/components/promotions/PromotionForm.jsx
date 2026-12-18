import { useState } from 'react';
import { ArrowRight, CalendarClock, ImageIcon, Save, X } from 'lucide-react';
import ImageUploader from '../common/ImageUploader';
import { Spinner } from '../common/StateBlocks';
import { useToast } from '../common/ToastProvider';
import {
  PROMOTION_PLACEMENTS,
  createPromotion,
  updatePromotion,
  validatePromotionForm,
} from '../../lib/promotions';
import { getErrorMessage } from '../../lib/supabase';
import { fromDateTimeInput, resolveMediaUrl, toDateTimeInput } from '../../utils/format';

export function promotionToForm(promotion) {
  if (!promotion) {
    return {
      title: '',
      subtitle: '',
      image_url: '',
      mobile_image_url: '',
      cta_label: '',
      cta_url: '',
      placement: 'mid_page',
      sort_order: '0',
      is_active: true,
      starts_at: '',
      ends_at: '',
    };
  }
  return {
    title: promotion.title || '',
    subtitle: promotion.subtitle || '',
    image_url: promotion.image_url || '',
    mobile_image_url: promotion.mobile_image_url || '',
    cta_label: promotion.cta_label || '',
    cta_url: promotion.cta_url || '',
    placement: promotion.placement || 'mid_page',
    sort_order: String(promotion.sort_order ?? 0),
    is_active: Boolean(promotion.is_active),
    starts_at: toDateTimeInput(promotion.starts_at),
    ends_at: toDateTimeInput(promotion.ends_at),
  };
}

function FormError({ children }) {
  if (!children) return null;
  return <span className="field-error">{children}</span>;
}

function BannerPreview({ form }) {
  const title = form.title || 'Your campaign title';
  const subtitle = form.subtitle || 'Add a short supporting line to set the mood.';
  const hasButton = Boolean(form.cta_label && form.cta_url);
  const imageSrc = resolveMediaUrl(form.image_url);

  if (form.placement === 'popup') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[#12110f] p-5">
        <div className="relative overflow-hidden rounded-xl bg-[#1c1a17]">
          {imageSrc ? (
            <img src={imageSrc} alt="" className="aspect-[16/9] w-full object-cover opacity-90" />
          ) : (
            <div className="aspect-[16/9] w-full bg-gradient-to-br from-[#2a261f] to-[#12110f]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
          <button type="button" tabIndex={-1} className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-white/15 text-white" aria-hidden="true">
            <X size={12} />
          </button>
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="eyebrow !text-[var(--gold)]">POPUP PREVIEW</p>
            <p className="mt-1.5 font-display text-[24px] font-semibold leading-[1.05] text-white">{title}</p>
            {form.subtitle && <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/65">{subtitle}</p>}
            {hasButton && (
              <span className="btn btn-gold btn-sm mt-3 !min-h-[28px] !text-[10.5px]">
                {form.cta_label} <ArrowRight size={11} />
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (form.placement === 'mid_page') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[#f3efe6]">
        <div className="grid min-h-[148px] grid-cols-[1.15fr_0.85fr]">
          <div className="flex flex-col justify-center p-4">
            <p className="eyebrow">MID-PAGE PREVIEW</p>
            <p className="mt-1.5 font-display text-[23px] font-semibold leading-[1.05] text-[var(--ink)]">{title}</p>
            {form.subtitle && <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-relaxed text-[var(--ink-soft)]/75">{subtitle}</p>}
            {hasButton && (
              <span className="mt-3 inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--gold-dark)]">
                {form.cta_label} <ArrowRight size={12} />
              </span>
            )}
          </div>
          <div className="relative min-h-[148px] bg-[#e6e0d4]">
            {imageSrc ? (
              <img src={imageSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-[#b7ae9d]"><ImageIcon size={26} /></div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[#12110f]">
      {imageSrc ? (
        <img src={imageSrc} alt="" className="aspect-[16/9] w-full object-cover opacity-85" />
      ) : (
        <div className="aspect-[16/9] w-full bg-gradient-to-br from-[#2b2620] to-[#12110f]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="eyebrow !text-[var(--gold)]">HERO PREVIEW</p>
        <p className="mt-1.5 max-w-[85%] font-display text-[27px] font-semibold leading-[1.02] text-white">{title}</p>
        {form.subtitle && <p className="mt-1.5 line-clamp-2 max-w-[80%] text-[11px] leading-relaxed text-white/65">{subtitle}</p>}
        {hasButton && (
          <span className="btn btn-gold btn-sm mt-3 !min-h-[30px] !text-[11px]">
            {form.cta_label} <ArrowRight size={12} />
          </span>
        )}
      </div>
    </div>
  );
}

export default function PromotionForm({ promotion = null, onSaved, onCancel }) {
  const toast = useToast();
  const isEdit = Boolean(promotion?.id);
  const [form, setForm] = useState(() => promotionToForm(promotion));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
    setFormError('');
  };

  const placementInfo = PROMOTION_PLACEMENTS.find((item) => item.value === form.placement);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const nextErrors = validatePromotionForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        sort_order: Number(form.sort_order || 0),
        starts_at: fromDateTimeInput(form.starts_at),
        ends_at: fromDateTimeInput(form.ends_at),
      };
      const saved = isEdit ? await updatePromotion(promotion.id, payload) : await createPromotion(payload);
      toast.success(isEdit ? 'Promotion updated.' : 'Promotion created.');
      onSaved?.(saved);
    } catch (saveError) {
      setFormError(getErrorMessage(saveError, 'Could not save the promotion.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      {formError && (
        <div className="rounded-xl border border-[#f3cbc7] bg-[var(--danger-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--danger)]" role="alert">
          {formError}
        </div>
      )}

      <div>
        <p className="label mb-2 block">Live preview</p>
        <BannerPreview form={form} />
      </div>

      <div className="field">
        <label className="label" htmlFor="promo-title">Title <span className="req">*</span></label>
        <input
          id="promo-title"
          type="text"
          className={`input ${errors.title ? 'has-error' : ''}`}
          placeholder="e.g. The Winter Collection"
          value={form.title}
          onChange={(event) => setField('title', event.target.value)}
          aria-invalid={Boolean(errors.title)}
        />
        <FormError>{errors.title}</FormError>
      </div>

      <div className="field">
        <label className="label" htmlFor="promo-subtitle">Subtitle</label>
        <textarea
          id="promo-subtitle"
          className="textarea !min-h-[78px]"
          placeholder="A short supporting line shown beneath the title"
          value={form.subtitle}
          onChange={(event) => setField('subtitle', event.target.value)}
        />
      </div>

      <div className="field">
        <label className="label" htmlFor="promo-placement">Placement <span className="req">*</span></label>
        <select
          id="promo-placement"
          className={`select ${errors.placement ? 'has-error' : ''}`}
          value={form.placement}
          onChange={(event) => setField('placement', event.target.value)}
        >
          {PROMOTION_PLACEMENTS.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
        {placementInfo && <span className="hint">{placementInfo.description}</span>}
        <FormError>{errors.placement}</FormError>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field">
          <label className="label" htmlFor="promo-cta-label">Button text</label>
          <input
            id="promo-cta-label"
            type="text"
            className={`input ${errors.cta_label ? 'has-error' : ''}`}
            placeholder="Shop now"
            value={form.cta_label}
            onChange={(event) => setField('cta_label', event.target.value)}
            aria-invalid={Boolean(errors.cta_label)}
          />
          <FormError>{errors.cta_label}</FormError>
        </div>
        <div className="field">
          <label className="label" htmlFor="promo-cta-url">Button link</label>
          <input
            id="promo-cta-url"
            type="text"
            className={`input ${errors.cta_url ? 'has-error' : ''}`}
            placeholder="/collections or https://…"
            value={form.cta_url}
            onChange={(event) => setField('cta_url', event.target.value)}
            aria-invalid={Boolean(errors.cta_url)}
          />
          <FormError>{errors.cta_url}</FormError>
        </div>
      </div>
      <p className="-mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
        Button text and link must be provided together. Use a page path such as <code className="rounded bg-[var(--ivory)] px-1 py-0.5 text-[10.5px]">/collections</code> or a full https:// address.
      </p>

      <ImageUploader
        label="Desktop image"
        value={form.image_url}
        onChange={(value) => setField('image_url', value)}
        folder="promotions"
        previewClassName="aspect-[16/7] w-full object-cover"
        helperText="Recommended wide banner image (JPG, PNG or WEBP, max 5 MB)."
      />

      <ImageUploader
        label="Mobile image (optional)"
        value={form.mobile_image_url}
        onChange={(value) => setField('mobile_image_url', value)}
        folder="promotions"
        previewClassName="aspect-[16/9] w-full object-cover"
        helperText="Used on small screens when provided; otherwise the desktop image is shown."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field">
          <label className="label" htmlFor="promo-starts">
            <CalendarClock size={12} className="mr-1 inline" /> Starts at
          </label>
          <input
            id="promo-starts"
            type="datetime-local"
            className={`input ${errors.starts_at ? 'has-error' : ''}`}
            value={form.starts_at}
            onChange={(event) => setField('starts_at', event.target.value)}
            aria-invalid={Boolean(errors.starts_at)}
          />
          {errors.starts_at ? <FormError>{errors.starts_at}</FormError> : <span className="hint">Leave empty to start immediately.</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="promo-ends">
            <CalendarClock size={12} className="mr-1 inline" /> Ends at
          </label>
          <input
            id="promo-ends"
            type="datetime-local"
            className={`input ${errors.ends_at ? 'has-error' : ''}`}
            value={form.ends_at}
            min={form.starts_at || undefined}
            onChange={(event) => setField('ends_at', event.target.value)}
            aria-invalid={Boolean(errors.ends_at)}
          />
          {errors.ends_at ? <FormError>{errors.ends_at}</FormError> : <span className="hint">Leave empty to run indefinitely.</span>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_140px] sm:items-start">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) => setField('is_active', event.target.checked)}
          />
          <span>
            <strong>Active</strong>
            <small>Live on the storefront while inside the start/end window.</small>
          </span>
        </label>
        <div className="field">
          <label className="label" htmlFor="promo-sort">Sort order</label>
          <input
            id="promo-sort"
            type="number"
            step="1"
            inputMode="numeric"
            className={`input ${errors.sort_order ? 'has-error' : ''}`}
            value={form.sort_order}
            onChange={(event) => setField('sort_order', event.target.value)}
            aria-invalid={Boolean(errors.sort_order)}
          />
          <FormError>{errors.sort_order}</FormError>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2.5 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? <Spinner size={14} /> : <Save size={14} />}
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create promotion'}
        </button>
      </div>
    </form>
  );
}
