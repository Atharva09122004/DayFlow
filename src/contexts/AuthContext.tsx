import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Profile, Company } from '@/types/database';
import { isDemo } from '@/lib/supabase';
import mockDb from '@/lib/mockData';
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
  // Demo-only: switch current user role for testing
  demoSwitchUser: (loginId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // ---- Restore session on mount ----
  useEffect(() => {
    if (isDemo) {
      // Restore from sessionStorage if present
      const saved = sessionStorage.getItem('dayflow_demo_session');
      if (saved) {
        try { setSession(JSON.parse(saved)); } catch {}
      }
      setIsLoading(false);
      return;
    }

    // Real Supabase: restore session
    supabase.auth.getSession().then(async ({ data: { session: sbSession } }) => {
      if (sbSession?.user) {
        await hydrateSessionFromSupabase(sbSession.user.id);
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, sbSession) => {
      if (event === 'SIGNED_IN' && sbSession?.user) {
        await hydrateSessionFromSupabase(sbSession.user.id);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function hydrateSessionFromSupabase(userId: string) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!profile) return;

    const { data: company } = await supabase
      .from('companies')
      .select('*')
      .eq('id', profile.company_id)
      .single();

    if (company) {
      setSession({ profile, company });
    }
  }

  const signIn = useCallback(async (loginId: string, password: string): Promise<{ error?: string }> => {
    setIsLoading(true);
    try {
      if (isDemo) {
        const result = await mockDb.signIn(loginId, password);
        if (!result) { setIsLoading(false); return { error: 'Invalid login ID or password.' }; }
        const s: AuthSession = { profile: result.profile, company: result.company };
        setSession(s);
        sessionStorage.setItem('dayflow_demo_session', JSON.stringify(s));
        return {};
      }

      // Real Supabase: resolve login_id → email first
      let email = loginId;
      if (!loginId.includes('@')) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('email')
          .eq('login_id', loginId.toUpperCase())
          .single();
        if (!profileRow) { setIsLoading(false); return { error: 'Login ID not found.' }; }
        email = profileRow.email;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return {};
    } finally {
      setIsLoading(false);
    }
  }, []);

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
    try {
      if (isDemo) {
        const result = await mockDb.signUp(params);
        const s: AuthSession = { profile: result.profile, company: result.company };
        setSession(s);
        sessionStorage.setItem('dayflow_demo_session', JSON.stringify(s));
        return {};
      }

      // Real Supabase sign-up flow
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: { data: { full_name: params.adminName } },
      });
      if (authError || !authData.user) return { error: authError?.message ?? 'Sign-up failed.' };

      // 2. Create company row
      const { data: company, error: companyError } = await supabase
        .from('companies')
        .insert({ name: params.companyName, login_id_prefix: params.prefix, logo_url: params.logoUrl ?? null })
        .select()
        .single();
      if (companyError || !company) return { error: companyError?.message ?? 'Failed to create company.' };

      // 3. Generate login_id via RPC
      const { data: loginId } = await supabase.rpc('generate_login_id', { p_company_id: company.id });

      // 4. Insert profile
      const { error: profileError } = await supabase.from('profiles').insert({
        id: authData.user.id,
        company_id: company.id,
        login_id: loginId,
        full_name: params.adminName,
        email: params.email,
        role: 'admin',
        phone: params.phone,
        avatar_url: `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(params.adminName)}&backgroundColor=4f46e5,7c3aed`,
      });
      if (profileError) return { error: profileError.message };
      return {};
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(() => {
    if (isDemo) {
      sessionStorage.removeItem('dayflow_demo_session');
      setSession(null);
      return;
    }
    supabase.auth.signOut();
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    if (isDemo) {
      const updated = mockDb.getProfile(session.profile.id);
      if (updated) setSession(prev => prev ? { ...prev, profile: updated } : prev);
      return;
    }
    await hydrateSessionFromSupabase(session.profile.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.profile.id]);

  const demoSwitchUser = useCallback((loginId: string) => {
    if (!isDemo) return;
    const profile = mockDb.getProfiles().find(p => p.login_id === loginId);
    if (!profile) return;
    const s: AuthSession = { profile, company: mockDb['company' as keyof typeof mockDb] as unknown as Company };
    // Grab company from mock
    const company = { ...mockDb } as unknown as Record<string, unknown>;
    void company;
    const comp = (mockDb as unknown as { company: Company }).company ?? session?.company;
    if (!comp) return;
    const newSession: AuthSession = { profile, company: comp };
    setSession(newSession);
    sessionStorage.setItem('dayflow_demo_session', JSON.stringify(newSession));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider value={{ session, isLoading, signIn, signUp, signOut, refreshProfile, demoSwitchUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
