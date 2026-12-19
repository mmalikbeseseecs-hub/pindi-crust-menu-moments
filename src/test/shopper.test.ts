import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it } from "vitest";
import { watchShopper } from "@/store/shopper";
import { useAuth } from "@/store/auth";
import { useCart } from "@/store/cart";
import { usePrefs } from "@/store/prefs";
import { shoppingKey } from "@/store/shopping-key";

const id = "00000000-0000-4000-8000-000000000001";
const line = {
  key: id + "::",
  productId: id,
  name: "Test",
  image: "",
  unitPrice: 50,
  qty: 1,
  addOns: [],
};
const client = new QueryClient();
let unsubscribe: (() => void) | undefined;

afterEach(() => {
  useAuth.setState({ userId: null, role: "guest" });
  unsubscribe?.();
  client.clear();
  useCart.getState().clear();
  usePrefs.setState({ favorites: [] });
  localStorage.clear();
});

it("transfers a guest checkout only once and clears private queries on logout", () => {
  unsubscribe = watchShopper(client);
  useCart.setState({ lines: [line] });
  usePrefs.getState().toggleFavorite(id);
  useAuth.setState({ userId: "first", role: "customer" });
  expect(useCart.getState().lines).toEqual([line]);
  client.setQueryData(["me", "first"], "private");
  client.setQueryData(["orders"], "staff");
  client.setQueryData(["products"], "public");
  useAuth.setState({ userId: null, role: "guest" });
  expect(client.getQueryData(["me", "first"])).toBeUndefined();
  expect(client.getQueryData(["orders"])).toBeUndefined();
  expect(client.getQueryData(["products"])).toBe("public");
  expect(useCart.getState().lines).toEqual([]);
  useAuth.setState({ userId: "second", role: "customer" });
  expect(usePrefs.getState().favorites).toEqual([]);
  expect(useCart.getState().lines).toEqual([]);
  useAuth.setState({ userId: "first" });
  expect(usePrefs.getState().favorites).toEqual([id]);
  expect(useCart.getState().lines).toEqual([line]);
});

it("ignores unsafe persisted records and never carries a cart into a corrupted account", () => {
  unsubscribe = watchShopper(client);
  const lines = [line, { ...line, productId: "p1" }, null, { ...line, qty: -1 }];
  localStorage.setItem(shoppingKey("cart", "first"), JSON.stringify({ state: { lines } }));
  localStorage.setItem(
    shoppingKey("prefs", "first"),
    JSON.stringify({ state: { favorites: [id, "p1"] } }),
  );
  useAuth.setState({ userId: "first", role: "customer" });
  expect(useCart.getState().lines).toEqual([line]);
  expect(usePrefs.getState().favorites).toEqual([id]);
  localStorage.setItem(shoppingKey("cart", "second"), "{");
  useAuth.setState({ userId: "second" });
  expect(useCart.getState().lines).toEqual([]);
});
