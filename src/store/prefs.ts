import { shoppingKey } from "./shopping-key";
import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type PrefState = {
  favorites: string[];
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
};

export const usePrefs = create<PrefState>()(
  persist(
    (set, get) => ({
      favorites: [],
      toggleFavorite: (id) =>
        set({
          favorites: get().favorites.includes(id)
            ? get().favorites.filter((f) => f !== id)
            : [...get().favorites, id],
        }),
      isFavorite: (id) => get().favorites.includes(id),
    }),
    {
      name: shoppingKey("prefs", null),
      merge: (saved, current) => {
        const ids = (saved as Partial<PrefState> | undefined)?.favorites;
        const uuid = z.string().uuid();
        return {
          ...current,
          favorites: Array.isArray(ids) ? ids.filter((id) => uuid.safeParse(id).success) : [],
        };
      },
    },
  ),
);
