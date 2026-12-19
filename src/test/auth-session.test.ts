import { afterEach, expect, it, vi } from "vitest";
import { useAuth } from "@/store/auth";
import type { Profile } from "@/lib/auth-api";

const auth = vi.hoisted(() => ({
  fetch: vi.fn<() => Promise<Profile | null>>(),
  listen: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock("@/lib/auth-api", () => ({ fetchMyProfile: auth.fetch }));
vi.mock("@/lib/supabaseClient", () => ({
  isBackendConfigured: true,
  db: () => ({ auth: { onAuthStateChange: auth.listen } }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
  useAuth.setState(useAuth.getInitialState());
});

it.each(["sign-out", "unmount", "switch"])(
  "ignores late profile responses after %s",
  async (action) => {
    vi.useFakeTimers();
    auth.listen.mockReturnValue({ data: { subscription: { unsubscribe: auth.unsubscribe } } });
    const admin: Profile = {
      id: "a",
      role: "admin",
      name: "A",
      email: "a@example.com",
      phone: null,
    };
    let resolve!: (value: Profile) => void;
    auth.fetch.mockReturnValueOnce(
      new Promise<Profile>((done) => {
        resolve = done;
      }),
    );
    const cleanup = useAuth.getState().init();
    const emit = auth.listen.mock.calls[0]![0];
    if (action === "unmount") cleanup();
    if (action === "sign-out") emit("SIGNED_OUT", null);
    if (action === "switch") {
      auth.fetch.mockResolvedValueOnce({ ...admin, id: "b", role: "customer" });
      emit("SIGNED_IN", { user: { id: "b" } });
      await vi.runAllTimersAsync();
    }
    resolve(admin);
    await vi.runAllTimersAsync();
    expect(useAuth.getState().userId).toBe(action === "switch" ? "b" : null);
    expect(useAuth.getState().role).toBe(action === "switch" ? "customer" : "guest");
    if (action !== "unmount") cleanup();
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  },
);
