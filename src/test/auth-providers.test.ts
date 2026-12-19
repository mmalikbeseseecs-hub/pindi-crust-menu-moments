import { afterEach, expect, it, vi } from "vitest";
import { googleSignInEnabled } from "@/lib/auth-api";

const settings = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabaseClient", () => ({
  isBackendConfigured: true,
  db: () => ({ publicAuthSettings: settings }),
}));

afterEach(() => settings.mockReset());

it.each([
  [true, true],
  [false, false],
  ["false", false],
  [undefined, false],
])("offers Google sign-in only when the server enables it (%s)", async (google, expected) => {
  settings.mockResolvedValue({ ok: true, json: async () => ({ external: { google } }) });
  expect(await googleSignInEnabled()).toBe(expected);
});

it("hides Google if settings cannot be read", async () => {
  settings.mockResolvedValue({ ok: false });
  expect(await googleSignInEnabled()).toBe(false);
});
