import { afterEach, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn(() => ({ auth: {} })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

afterEach(() => {
  createClient.mockClear();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ["", "legacy", "legacy"],
  [" publishable ", "legacy", "publishable"],
  ["publishable", "", "publishable"],
  [" ", "", ""],
])("initializes the shared client with publishable=%s and anon=%s", async (key, anon, expected) => {
  vi.stubEnv("VITE_SUPABASE_URL", " https://example.supabase.co ");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", key);
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", anon);
  const { db, isBackendConfigured, BackendNotConfiguredError } =
    await import("@/lib/supabaseClient");
  expect(isBackendConfigured).toBe(Boolean(expected));
  if (!expected) expect(db).toThrow(BackendNotConfiguredError);
  else {
    expect(db().auth).toBeDefined();
    expect(createClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      expected,
      expect.any(Object),
    );
  }
});
