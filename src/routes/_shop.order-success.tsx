import { useHydrated } from "@/hooks/use-hydrated";
import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";
import { CheckCircle2, MapPin, Truck, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStoreInfo } from "@/lib/site-settings";

declare module "@tanstack/react-router" {
  interface HistoryState {
    placedOrderNumber?: string;
  }
}

type OrderSuccessSearch = { orderId: string | undefined };

export const Route = createFileRoute("/_shop/order-success")({
  validateSearch: (search: Record<string, unknown>): OrderSuccessSearch => ({
    orderId: typeof search["orderId"] === "string" ? search["orderId"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Order Details — PINDI CRUST" },
      {
        name: "description",
        content: "View your PINDI CRUST order details.",
      },
      { property: "og:title", content: "Order Details — PINDI CRUST" },
      { property: "og:description", content: "Track a PINDI CRUST order." },
    ],
  }),
  component: OrderSuccessPage,
});

function OrderSuccessPage() {
  const storeInfo = useStoreInfo();
  const { orderId } = Route.useSearch();

  const placed = useLocation({ select: (location) => location.state.placedOrderNumber });
  const hydrated = useHydrated();
  if (!hydrated)
    return (
      <p role="status" className="p-8">
        Loading order details…
      </p>
    );

  // A copied URL alone cannot establish that checkout succeeded in this tab.
  if (!orderId || placed !== orderId) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center sm:py-24">
        <span className="grid size-20 place-items-center rounded-full bg-surface-container text-muted-foreground">
          <UtensilsCrossed className="size-9" strokeWidth={1.5} />
        </span>
        <h1 className="font-display mt-6 text-2xl font-bold">Check your order</h1>
        <p className="mt-2 text-sm text-muted-foreground text-pretty">
          Use order tracking to check whether the store received your order.
        </p>
        <Button asChild size="lg" variant="hero" className="mt-6">
          <Link to="/track" search={{ orderId }}>
            Track an order
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center sm:py-24">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 14 }}
        className="bg-primary-soft grid size-24 place-items-center rounded-full text-primary"
      >
        <CheckCircle2 className="size-12" strokeWidth={1.5} />
      </motion.div>

      <h1 className="font-display mt-6 text-3xl leading-tight font-bold text-balance sm:text-4xl">
        Order Placed Successfully!
      </h1>
      <p className="mt-2 text-sm text-muted-foreground text-pretty">
        Thank you! We received your order. You can track its status below.
      </p>

      <div className="mt-8 w-full rounded-2xl border border-border/70 bg-card p-5 text-left shadow-soft">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Order ID</p>
            <p className="font-display truncate text-lg font-bold">{orderId}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
          <MapPin className="size-4 shrink-0 text-primary" />
          <span className="truncate">
            {storeInfo.address
              ? `Delivering from ${storeInfo.address}`
              : "Delivery details will be confirmed by the store."}
          </span>
        </div>
      </div>

      <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
        <Button asChild size="lg" variant="hero">
          <Link to="/track" search={{ orderId }}>
            <Truck /> Track Order
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/menu" search={{ category: undefined, sort: "popularity" as const }}>
            <UtensilsCrossed /> Back to Menu
          </Link>
        </Button>
      </div>
    </div>
  );
}
