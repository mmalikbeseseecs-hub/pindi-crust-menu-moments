import type { QueryClient } from "@tanstack/react-query";
import { useAuth } from "@/store/auth";
import { useCart } from "@/store/cart";
import { usePrefs } from "@/store/prefs";
import { shoppingKey } from "@/store/shopping-key";

function switchShopper(userId: string | null) {
  const cart = useCart.persist;
  const prefs = usePrefs.persist;
  // Storage may be unavailable in private browsing.
  if (!cart || !prefs) {
    useCart.getState().clear();
    usePrefs.setState({ favorites: [] });
    return;
  }
  const name = shoppingKey("cart", userId);
  if (cart.getOptions().name === name) return;
  const fromGuest = cart.getOptions().name === shoppingKey("cart", null);
  const { lines, promo } = useCart.getState();
  const { favorites } = usePrefs.getState();
  if (fromGuest) {
    useCart.getState().clear();
    usePrefs.setState({ favorites: [] });
  }

  cart.setOptions({ name });
  prefs.setOptions({ name: shoppingKey("prefs", userId) });
  // These stores use synchronous localStorage. Malformed JSON fails hydration.
  void cart.rehydrate();
  void prefs.rehydrate();
  if (!cart.hasHydrated()) useCart.getState().clear();
  if (!prefs.hasHydrated()) usePrefs.setState({ favorites: [] });

  if (fromGuest) {
    // Keep the basket being checked out intact. Never add old items to an order.
    if (lines.length) useCart.setState({ lines, promo });
    if (favorites.length) {
      usePrefs.setState({
        favorites: [...new Set([...usePrefs.getState().favorites, ...favorites])],
      });
    }
  }
}

const publicQueries = new Set(["site-settings", "products", "categories", "add_ons", "offers"]);

export function watchShopper(client: QueryClient) {
  switchShopper(useAuth.getState().userId);
  return useAuth.subscribe((next, previous) => {
    if (next.userId === previous.userId && next.role === previous.role) return;
    if (previous.userId) {
      client.removeQueries({
        predicate: ({ queryKey }) => !publicQueries.has(String(queryKey[0])),
      });
      client.getMutationCache().clear();
    }
    if (next.userId !== previous.userId) switchShopper(next.userId);
  });
}
