// Opt in with RUN_SUPABASE_SMOKE=1. This only reads public storefront data.
import { expect, it } from "vitest";
import {
  fetchAddOns,
  fetchApprovedReviews,
  fetchCategories,
  fetchOffers,
  fetchProducts,
  fetchSiteSettings,
} from "@/lib/api";
import { isBackendConfigured } from "@/lib/supabaseClient";
import { googleSignInEnabled } from "@/lib/auth-api";

it.runIf(process.env["RUN_SUPABASE_SMOKE"] === "1")(
  "loads the public menu and published settings through the application API",
  async () => {
    expect(isBackendConfigured).toBe(true);
    expect(typeof (await googleSignInEnabled())).toBe("boolean");
    const [settings, ...collections] = await Promise.all([
      fetchSiteSettings(),
      fetchCategories(),
      fetchProducts(),
      fetchAddOns(),
      fetchOffers(),
      fetchApprovedReviews(),
    ]);
    for (const rows of [...collections, settings.branches]) expect(rows).toBeInstanceOf(Array);
  },
  30_000,
);
