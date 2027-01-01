import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabaseClient';

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

const NOT_CONFIGURED_MSG =
  'Konfigurasi Supabase belum aktif pada environment proyek ini (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).';

function mapSupabaseUser(user: User): AppAuthUser {
  const meta = user.user_metadata || {};
  return {
    uid: user.id,
    email: user.email || null,
    displayName: meta.full_name || meta.name || user.email || null,
    photoURL: meta.avatar_url || meta.picture || null
  };
}

let cachedSession: Session | null = null;

export const isAuthConfigured = isSupabaseConfigured;

export const initAuth = (
  onAuthSuccess?: (user: AppAuthUser, token: string) => void,
  onAuthFailure?: () => void
): (() => void) => {
  if (!supabase) {
    cachedSession = null;
    onAuthFailure?.();
    return () => {};
  }

  let active = true;

  supabase.auth
    .getSession()
    .then(({ data, error }) => {
      if (!active) return;
      if (error || !data.session?.user) {
        cachedSession = null;
        onAuthFailure?.();
        return;
      }
      cachedSession = data.session;
      const token = data.session.provider_token || data.session.access_token || '';
      onAuthSuccess?.(mapSupabaseUser(data.session.user), token);
    })
    .catch(() => {
      if (!active) return;
      cachedSession = null;
      onAuthFailure?.();
    });

  const {
    data: { subscription }
  } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!active) return;
    cachedSession = session;
    if (session?.user) {
      const token = session.provider_token || session.access_token || '';
      onAuthSuccess?.(mapSupabaseUser(session.user), token);
    } else {
      onAuthFailure?.();
    }
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
};

export const signInWithEmail = async (
  email: string,
  password: string
): Promise<{ user: AppAuthUser; accessToken: string }> => {
  if (!supabase) {
    throw new Error(NOT_CONFIGURED_MSG);
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Silakan isi email dan kata sandi terlebih dahulu.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error) {
    throw new Error(error.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.');
  }
  if (!data.user || !data.session) {
    throw new Error('Sesi tidak ditemukan. Pastikan email Anda sudah terverifikasi.');
  }

  cachedSession = data.session;
  return {
    user: mapSupabaseUser(data.user),
    accessToken: data.session.provider_token || data.session.access_token
  };
};

export const signUpWithEmail = async (
  email: string,
  password: string,
  fullName?: string
): Promise<{ user: AppAuthUser | null; needsVerification: boolean; accessToken: string | null }> => {
  if (!supabase) {
    throw new Error(NOT_CONFIGURED_MSG);
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Silakan isi email dan kata sandi terlebih dahulu.');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: fullName?.trim() ? { full_name: fullName.trim() } : undefined,
      emailRedirectTo: window.location.origin
    }
  });

  if (error) {
    throw new Error(error.message || 'Gagal mendaftar akun baru.');
  }

  if (data.session && data.user) {
    cachedSession = data.session;
    return {
      user: mapSupabaseUser(data.user),
      needsVerification: false,
      accessToken: data.session.provider_token || data.session.access_token
    };
  }

  return {
    user: data.user ? mapSupabaseUser(data.user) : null,
    needsVerification: true,
    accessToken: null
  };
};

export const googleSignIn = async (): Promise<{ user: AppAuthUser; accessToken: string } | null> => {
  if (!supabase) {
    throw new Error(NOT_CONFIGURED_MSG);
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        prompt: 'select_account'
      }
    }
  });

  if (error) {
    throw new Error(error.message || 'Gagal menghubungkan ke login Google melalui Supabase.');
  }

  // OAuth flow redirects browser away; session resolves via onAuthStateChange on return
  return null;
};

export const getAccessToken = async (): Promise<string | null> => {
  if (cachedSession?.provider_token) return cachedSession.provider_token;
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  cachedSession = data.session;
  return data.session?.provider_token || data.session?.access_token || null;
};

export const logout = async (): Promise<void> => {
  try {
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch {
    // ignore signout errors
  }
  localStorage.removeItem('raport_tahassus_logged_user');
  cachedSession = null;
};
