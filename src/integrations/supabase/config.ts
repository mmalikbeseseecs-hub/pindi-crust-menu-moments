const env = import.meta.env;
export const publicUrl = env["VITE_SUPABASE_URL"]?.trim() || "";
export const publicKey =
  env["VITE_SUPABASE_PUBLISHABLE_KEY"]?.trim() || env["VITE_SUPABASE_ANON_KEY"]?.trim() || "";
