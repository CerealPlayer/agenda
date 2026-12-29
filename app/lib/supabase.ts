import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

export function getMissingSupabaseEnvVars(
  env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string } = {
    VITE_SUPABASE_URL: supabaseUrl,
    VITE_SUPABASE_ANON_KEY: supabaseAnonKey,
  },
): string[] {
  const missing: string[] = [];
  if (!(env.VITE_SUPABASE_URL ?? "").trim()) {
    missing.push("VITE_SUPABASE_URL");
  }
  if (!(env.VITE_SUPABASE_ANON_KEY ?? "").trim()) {
    missing.push("VITE_SUPABASE_ANON_KEY");
  }
  return missing;
}

export const missingSupabaseEnvVars = getMissingSupabaseEnvVars();
export const isSupabaseConfigured = missingSupabaseEnvVars.length === 0;

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      `Supabase is not configured. Missing: ${missingSupabaseEnvVars.join(", ")}`,
    );
  }
  return supabase;
}
