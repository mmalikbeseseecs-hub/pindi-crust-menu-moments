import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { isBackendNotConfigured } from "./lib/supabaseClient";
import { createServerOnlyFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { publicUrl } from "./integrations/supabase/config";
import { documentHeaders } from "./lib/security-headers";

const secureDocument = createServerOnlyFn(() => {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  for (const [name, value] of Object.entries(documentHeaders(nonce, publicUrl))) {
    setResponseHeader(name, value);
  }
  return { nonce };
});

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // A missing backend never fixes itself on retry; fail straight to the not-connected state.
        retry: (count, err) => !isBackendNotConfigured(err) && count < 2,
      },
    },
  });

  const router = createRouter({
    ...(import.meta.env.SSR && import.meta.env.PROD ? { ssr: secureDocument() } : {}),
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
