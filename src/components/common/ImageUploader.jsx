import { useRef, useState } from 'react';
import { ImagePlus, Link2, UploadCloud, X } from 'lucide-react';
import { uploadMedia } from '../../lib/storage';
import { getErrorMessage } from '../../lib/supabase';
import { resolveMediaUrl } from '../../utils/format';
import { Spinner } from './StateBlocks';

/**
 * Image field with a link input + upload to the media library.
 */
export default function ImageUploader({
  label = 'Image',
  value = '',
  onChange,
  folder = 'products',
  helperText = 'Paste an image link or upload a JPG, PNG or WEBP (max 5 MB).',
  previewClassName = 'aspect-[4/3] w-full object-cover',
  allowClear = true,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadMedia(file, folder);
      onChange?.(url);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, 'Image upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="overflow-hidden rounded-xl border border-[var(--line-strong)] bg-white">
        {value ? (
          <div className="relative bg-[#f2efe8]">
            <img src={resolveMediaUrl(value)} alt="Preview" className={previewClassName} />
            {allowClear && (
              <button type="button" className="btn btn-icon absolute right-2.5 top-2.5 border-0 bg-black/60 text-white hover:bg-black/80" onClick={() => onChange?.('')} aria-label="Remove image">
                <X size={15} />
              </button>
            )}
          </div>
        ) : (
          <div className="flex min-h-[128px] flex-col items-center justify-center gap-2 px-4 py-6 text-center text-[var(--muted)]">
            <ImagePlus size={24} strokeWidth={1.5} className="text-[var(--gold-dark)]" />
            <span className="text-xs">No image selected yet</span>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            inputMode="url"
            className="input pl-8"
            placeholder="https://… or /images/product.jpeg"
            value={value}
            onChange={(event) => { setError(''); onChange?.(event.target.value); }}
          />
        </div>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" className="hidden" onChange={handleFile} />
        <button type="button" className="btn btn-outline shrink-0" onClick={() => inputRef.current?.click()} disabled={uploading}>
          {uploading ? <Spinner size={14} /> : <UploadCloud size={15} />}
          {uploading ? 'Uploading…' : 'Upload image'}
        </button>
      </div>
      {error ? <span className="field-error">{error}</span> : <span className="hint">{helperText}</span>}
    </div>
  );
}
