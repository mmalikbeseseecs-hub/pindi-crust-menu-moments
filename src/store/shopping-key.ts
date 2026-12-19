import { publicUrl } from "@/integrations/supabase/config";

export function shoppingKey(kind: "cart" | "prefs", userId: string | null) {
  // Unscoped legacy data has no trustworthy owner or project. Never import it.
  const project = publicUrl.replace(/\/+$/, "") || "preview";
  return `pindi-${kind}:${project}:${userId ?? "guest"}`;
}
