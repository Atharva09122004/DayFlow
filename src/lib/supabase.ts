import { createClient } from '@supabase/supabase-js';

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL  as string;
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// In demo mode (no env vars set) we skip real Supabase — the app uses the
// mock data layer defined in src/lib/mockData.ts instead.
export const isDemo =
  !supabaseUrl ||
  supabaseUrl === 'https://your-project-ref.supabase.co' ||
  !supabaseAnon ||
  supabaseAnon === 'your-anon-key-here';

export const supabase = isDemo
  ? createClient('https://placeholder.supabase.co', 'placeholder-key')
  : createClient(supabaseUrl, supabaseAnon, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });

export default supabase;
