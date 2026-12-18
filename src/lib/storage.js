import { requireSupabase } from './supabase';
import { safeFileName } from '../utils/format';

export const MEDIA_BUCKET = 'aurvans-media';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

export async function uploadMedia(file, folder = 'products') {
  if (!file) throw new Error('Please choose an image file first.');
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Unsupported image type. Use JPG, PNG, WEBP, AVIF or GIF.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image is too large. Maximum size is 5 MB.');
  }

  const client = requireSupabase();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeFileName(file.name)}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '31536000',
    upsert: false,
    contentType: file.type,
  });

  if (error) {
    const message = String(error.message || '');
    if (/bucket not found/i.test(message)) {
      throw new Error('Image storage is not available yet. Please contact your website administrator to finish setting up image uploads.');
    }
    if (/row-level security|not authorized|permission/i.test(message)) {
      throw new Error('Your account is not allowed to upload images right now. Please contact your website administrator.');
    }
    throw error;
  }

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
