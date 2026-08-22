import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import type { Profile, Company } from '@/types/database';
import { supabase } from '@/lib/supabase';

// ---- Context Shape ----
export interface AuthSession {
  profile: Profile;
  company: Company;
}

interface AuthContextValue {
  session: AuthSession | null;
  isLoading: boolean;
  signIn: (loginId: string, password: string) => Promise<{ error?: string }>;
  signUp: (params: {
    companyName: string;
    prefix: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
    logoUrl?: string;
  }) => Promise<{ error?: string }>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Flag: suppress the onAuthStateChange listener during sign-up
  // (prevents hydrateSession running before company/profile rows are created)
  const isSigningUp = useRef(false);

  // ---- Hydrate session from DB ----
  async function hydrateSession(userId: string): Promise<boolean> {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();   // maybeSingle() → returns null instead of 406 when no row found

    if (error || !profile) return false;

    const { data: company } = await supabase
      .from('companies')
      .select('*')
      .eq('id', profile.company_id)
      .maybeSingle();

    if (company) {
      setSession({ profile, company });
      return true;
    }
    return false;
  }

  // ---- Restore session on mount ----
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: sbSession } }) => {
      if (sbSession?.user) {
        await hydrateSession(sbSession.user.id);
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, sbSession) => {
      // Skip during sign-up to avoid the race condition
      if (isSigningUp.current) return;

      if (event === 'SIGNED_IN' && sbSession?.user) {
        await hydrateSession(sbSession.user.id);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // ---- Sign In ----
  const signIn = useCallback(async (loginId: string, password: string): Promise<{ error?: string }> => {
    setIsLoading(true);
    try {
      let email = loginId.trim();

      // If user provided a Login ID (e.g. AC0002) instead of an email address
      if (!email.includes('@')) {
        const { data: resolvedEmail, error: rpcError } = await supabase.rpc('get_email_by_login_id', {
          p_login_id: email.toUpperCase(),
        });

        if (resolvedEmail) {
          email = resolvedEmail;
        } else {
          // Fallback query in case RPC is not yet created
          const { data: profileRow } = await supabase
            .from('profiles')
            .select('email')
            .eq('login_id', email.toUpperCase())
            .maybeSingle();

          if (!profileRow?.email) {
            return { error: 'Login ID not found. Check your credentials.' };
          }
          email = profileRow.email;
        }
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return {};
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ---- Sign Up ----
  const signUp = useCallback(async (params: {
    companyName: string;
    prefix: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
    logoUrl?: string;
  }): Promise<{ error?: string }> => {
    setIsLoading(true);
    isSigningUp.current = true;

    try {
      // 1. Create auth user (session may be null if email confirmation is ON)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: { data: { full_name: params.adminName } },
      });
      if (authError || !authData.user) {
        return { error: authError?.message ?? 'Sign-up failed.' };
      }

      const avatarUrl = `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(params.adminName)}&backgroundColor=4f46e5,7c3aed`;

      // 2. Use a single SECURITY DEFINER RPC to create company + profile atomically.
      //    This bypasses RLS entirely — works even when there is no active session
      //    (i.e. when email confirmation is enabled in Supabase).
      const { data: result, error: setupError } = await supabase.rpc('setup_new_company', {
        p_user_id:      authData.user.id,
        p_company_name: params.companyName,
        p_prefix:       params.prefix,
        p_admin_name:   params.adminName,
        p_email:        params.email,
        p_phone:        params.phone ?? '',
        p_avatar_url:   avatarUrl,
      });
      if (setupError) {
        return { error: setupError.message };
      }

      // 3. If we got a live session (email confirmation disabled), hydrate now.
      //    If not (email confirmation enabled), the user will log in separately
      //    after confirming their email.
      if (authData.session) {
        await hydrateSession(authData.user.id);
      }

      return {};
    } finally {
      isSigningUp.current = false;
      setIsLoading(false);
    }
  }, []);

  // ---- Sign Out ----
  const signOut = useCallback(() => {
    supabase.auth.signOut();
    setSession(null);
  }, []);

  // ---- Refresh Profile ----
  const refreshProfile = useCallback(async () => {
    if (!session) return;
    await hydrateSession(session.profile.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.profile.id]);

  return (
    <AuthContext.Provider value={{ session, isLoading, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
