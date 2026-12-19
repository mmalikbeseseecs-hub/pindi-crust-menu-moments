import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

import { publicUrl, publicKey } from "@/integrations/supabase/config";

export const isBackendConfigured = Boolean(publicUrl && publicKey);

export const BACKEND_NOT_CONNECTED_MESSAGE =
  "Backend is not connected. This screen is currently in frontend preview mode. No information is being saved.";

export class BackendNotConfiguredError extends Error {
  readonly code = "BACKEND_NOT_CONFIGURED" as const;
  constructor(message = BACKEND_NOT_CONNECTED_MESSAGE) {
    super(message);
    this.name = "BackendNotConfiguredError";
  }
}

export function isBackendNotConfigured(err: unknown): err is BackendNotConfiguredError {
  return (
    err instanceof BackendNotConfiguredError ||
    (typeof err === "object" &&
      err !== null &&
      (err as { code?: unknown }).code === "BACKEND_NOT_CONFIGURED")
  );
}

/** Returns the Supabase client, or throws BackendNotConfiguredError when no backend is set up. */
export function db(): SupabaseClient & Pick<typeof supabase, "publicAuthSettings"> {
  if (!isBackendConfigured) throw new BackendNotConfiguredError();
  return supabase;
}

/** Fails fast for operations whose backend implementation does not exist yet. */
export function requireBackend(): never | void {
  if (!isBackendConfigured) throw new BackendNotConfiguredError();
}

/**
 * Shape of an untyped database row. The backend schema does not exist yet, so
 * there are no generated Supabase types; mappers in lib/api.ts convert these
 * rows into the typed domain models in lib/types.ts. Replace with generated
 * `Database` types in the backend phase.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped DB rows until generated types exist
export type DbRow = any;
