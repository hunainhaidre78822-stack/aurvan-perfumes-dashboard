import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, requireSupabase } from './supabase';
import { invalidateCache } from './cache';

const AuthContext = createContext(null);

function isAdminUser(user) {
  return user?.app_metadata?.role === 'admin';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return undefined;
    }
    const client = requireSupabase();
    let active = true;

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = client.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT' || !nextSession) invalidateCache();
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const value = useMemo(() => {
    const user = session?.user ?? null;
    return {
      session,
      user,
      loading,
      isAdmin: isAdminUser(user),
      async signIn(email, password) {
        const client = requireSupabase();
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
        if (!isAdminUser(data.user)) {
          await client.auth.signOut();
          invalidateCache();
          throw new Error(
            'This account does not have admin access. Please sign in with an administrator account, or ask the site owner to grant access.'
          );
        }
        invalidateCache();
        setSession(data.session ?? null);
        return data.user;
      },
      async signOut() {
        const client = requireSupabase();
        const { error } = await client.auth.signOut();
        if (error) throw error;
        invalidateCache();
        setSession(null);
      },
    };
  }, [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
