import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'aurvans_admin_session',
      },
    })
  : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error('The dashboard is not connected yet. Please contact your website administrator to finish setup.');
  }
  return supabase;
}

function friendlyMessage(message) {
  const text = String(message || '');
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(text)) {
    return 'We could not reach the service. Please check your internet connection and try again.';
  }
  if (/invalid login credentials/i.test(text)) return 'Incorrect email or password. Please try again.';
  if (/email not confirmed/i.test(text)) return 'Please confirm your email address before signing in.';
  if (/rate limit|too many requests/i.test(text)) return 'Too many attempts. Please wait a moment and try again.';
  if (/row-level security|permission denied|not authorized|jwt|app_metadata/i.test(text)) {
    return 'You do not have permission to do that. Please make sure you are signed in as an administrator.';
  }
  if (/bucket not found/i.test(text)) {
    return 'Image uploads are not available yet. Please contact your website administrator.';
  }
  if (/duplicate key|unique constraint/i.test(text)) return 'A record with these details already exists.';
  if (/violates check constraint|null value in column|invalid input syntax/i.test(text)) {
    return 'Please check the highlighted fields and try again.';
  }
  if (/does not exist|schema cache|could not find the table|could not find the function/i.test(text)) {
    return 'This feature is not available yet. Please contact your website administrator.';
  }
  return text;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return friendlyMessage(error);
  const message = error.message || error.error_description || error.details || error.hint;
  if (message) return friendlyMessage(message);
  if (error.code === '23505') return 'A record with these details already exists.';
  if (error.code === '23503') return 'This action conflicts with related records.';
  return fallback;
}

export function isMissingRelationError(error) {
  const code = error?.code;
  const message = String(error?.message || '');
  return code === '42P01' || code === 'PGRST205' || /does not exist|schema cache/i.test(message);
}
