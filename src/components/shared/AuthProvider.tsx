import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/store/auth";
import { watchShopper } from "@/store/shopper";

export function AuthProvider() {
  const init = useAuth((s) => s.init);
  const client = useQueryClient();
  useEffect(() => {
    const stopWatching = watchShopper(client);
    const unsubscribe = init();
    return () => {
      unsubscribe();
      stopWatching();
    };
  }, [init, client]);

  return null;
}
