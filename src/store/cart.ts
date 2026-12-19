import { shoppingKey } from "./shopping-key";
import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product, ProductSize } from "@/lib/types";
import type { AppliedPromo } from "@/lib/pricing";

export type CartLine = {
  key: string;
  productId: string;
  name: string;
  image: string;
  /**
   * Price shown in the cart (product + add-ons at the time it was added).
   * Display only: the database re-prices every line when the order is placed.
   */
  unitPrice: number;
  qty: number;
  /** Chosen size, for items that come in sizes. */
  size?: { id: string; name: string } | undefined;
  addOns: { id: string; name: string; price: number }[];
  notes?: string;
};

// Keep these limits aligned with place_order in supabase/schema.sql.
export const MAX_LINE_QTY = 50;
export const MAX_CART_LINES = 100;
export const CART_LIMIT_MESSAGE = `Cart limit reached. Choose up to ${MAX_LINE_QTY} per item and ${MAX_CART_LINES} different items.`;

const price = z.number().finite().nonnegative();
const lineSchema = z.object({
  key: z.string().min(1),
  productId: z.string().uuid(),
  name: z.string(),
  image: z.string(),
  unitPrice: price,
  qty: z.number().int().min(1).max(MAX_LINE_QTY),
  size: z.object({ id: z.string().min(1), name: z.string() }).optional(),
  addOns: z.array(z.object({ id: z.string().uuid(), name: z.string(), price })),
  notes: z.string().optional(),
});

const promoSchema = z.object({
  code: z.string().min(1),
  discountType: z.enum(["percent", "flat"]),
  discountValue: price,
});

type CartState = {
  lines: CartLine[];
  /** A promo that has been validated against the database (see validatePromoCode). */
  promo: AppliedPromo | null;
  /**
   * Adds an item. Items with sizes need a size; without one nothing is added
   * and `false` is returned so the caller can ask the customer to pick.
   */
  add: (p: Product, qty?: number, addOns?: CartLine["addOns"], size?: ProductSize) => boolean;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  setPromo: (promo: AppliedPromo) => void;
  clearPromo: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      promo: null,
      add: (p, qty = 1, addOns = [], size) => {
        if (!p.available || !Number.isInteger(qty) || qty < 1 || qty > MAX_LINE_QTY) return false;
        const chosen = size ? p.sizes.find((s) => s.id === size.id) : undefined;
        if ((p.sizes.length > 0 || size) && !chosen) return false;
        const key = `${p.id}:${chosen?.id ?? ""}:${addOns
          .map((a) => a.id)
          .sort()
          .join(",")}`;
        const { lines } = get();
        const existing = lines.find((line) => line.key === key);
        const combined = (existing?.qty ?? 0) + qty;
        if (combined > MAX_LINE_QTY || (!existing && lines.length >= MAX_CART_LINES)) return false;

        // A repeat add may bring updated menu prices, names or images.
        const line: CartLine = {
          ...existing,
          key,
          productId: p.id,
          name: p.name,
          image: p.image,
          unitPrice: (chosen?.price ?? p.price) + addOns.reduce((s, a) => s + a.price, 0),
          qty: combined,
          size: chosen ? { id: chosen.id, name: chosen.name } : undefined,
          addOns,
        };
        set({ lines: existing ? lines.map((l) => (l.key === key ? line : l)) : [...lines, line] });
        return true;
      },
      remove: (key) => {
        const lines = get().lines.filter((l) => l.key !== key);
        set({ lines, promo: lines.length ? get().promo : null });
      },
      setQty: (key, qty) => {
        if (!Number.isInteger(qty)) return;
        if (qty <= 0) return get().remove(key);
        if (qty > MAX_LINE_QTY) return;
        set({ lines: get().lines.map((l) => (l.key === key ? { ...l, qty } : l)) });
      },
      clear: () => set({ lines: [], promo: null }),
      setPromo: (promo) => set({ promo }),
      clearPromo: () => set({ promo: null }),
    }),
    {
      name: shoppingKey("cart", null),
      merge: (saved, current) => {
        const raw = saved as Partial<CartState> | undefined;
        const lines = (Array.isArray(raw?.lines) ? raw.lines : [])
          .slice(0, MAX_CART_LINES)
          .filter((line) => lineSchema.safeParse(line).success);
        const promo = promoSchema.safeParse(raw?.promo);
        return { ...current, lines, promo: lines.length && promo.success ? promo.data : null };
      },
    },
  ),
);

export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.qty, 0);
