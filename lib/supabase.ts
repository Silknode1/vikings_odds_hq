import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function supabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || "";
}

export function supabaseConfigured() {
  return Boolean(supabaseUrl() && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY));
}

export function serviceConfigured() {
  return Boolean(supabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function client(key: string, schema?: string) {
  return createClient(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: schema ? { schema } : undefined,
  }) as SupabaseClient;
}

/** Reads `vikings_app`. Prefers the anon key. */
export function appReader(): SupabaseClient | null {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl() || !key) return null;
  return client(key, "vikings_app");
}

/** Writes `vikings_app`. Service role only. */
export function appWriter(): SupabaseClient | null {
  if (!serviceConfigured()) return null;
  return client(process.env.SUPABASE_SERVICE_ROLE_KEY!, "vikings_app");
}

/** Reads the existing `public` fantasy tables. Service role only. Never used to write. */
export function publicReader(): SupabaseClient | null {
  if (!serviceConfigured()) return null;
  return client(process.env.SUPABASE_SERVICE_ROLE_KEY!);
}
