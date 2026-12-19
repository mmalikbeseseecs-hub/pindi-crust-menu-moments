import { DeliveryPin } from "@/components/shared/DeliveryPin";
import type { DeliveryLocation } from "@/lib/types";
import { useEffect, useRef, useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Banknote, MapPin, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { cartSubtotal, useCart } from "@/store/cart";
import { formatPKR } from "@/lib/format";
import { computeTotals, taxLabel } from "@/lib/pricing";
import { resolveSiteSettings, siteSettingsQuery } from "@/lib/site-settings";
import { isBackendConfigured } from "@/lib/supabaseClient";
import { QueryErrorState } from "@/components/shared/BackendNotice";
import { cartToOrderLines, errorMessage, fetchSavedAddresses, placeOrder } from "@/lib/api";
import { fetchMyProfile } from "@/lib/auth-api";
import { useAuth } from "@/store/auth";

const checkoutSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(80, "That name is too long"),
    phone: z
      .string()
      .trim()
      .min(9, "Enter a valid phone number")
      .max(20, "That phone number is too long")
      .regex(/^[0-9+\-\s()]+$/, "Use digits only, e.g. +92 300 1234567")
      .refine((value) => /^\d{9,15}$/.test(value.replace(/\D/g, "")), "Enter 9 to 15 digits"),
    addressId: z.string().min(1, "Select or add an address"),
    newAddress: z.string().max(300, "Address is too long").optional(),
    notes: z.string().max(300, "Notes are too long").optional(),
    payment: z.enum(["cod", "easypaisa", "jazzcash"]),
    transactionId: z.string().max(40, "Transaction ID is too long").optional(),
    paymentAccountName: z.string().max(100, "Account name is too long").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.addressId === "new" && !data.newAddress?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["newAddress"],
        message: "Enter your delivery address",
      });
    }
    if (data.payment !== "cod" && !data.transactionId?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["transactionId"],
        message: "Transaction ID is required",
      });
    }
    if (data.payment !== "cod" && !data.paymentAccountName?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentAccountName"],
        message: "Online account name or username is required",
      });
    }
  });

type CheckoutForm = z.infer<typeof checkoutSchema>;

export const Route = createFileRoute("/_shop/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — PINDI CRUST" },
      {
        name: "description",
        content: "Confirm delivery details and payment method to complete your PINDI CRUST order.",
      },
      { property: "og:title", content: "Checkout — PINDI CRUST" },
      { property: "og:description", content: "Fast, secure checkout for hearth-baked favourites." },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { userId, isLoading } = useAuth();
  if (isLoading)
    return (
      <p role="status" className="p-8">
        Loading checkout…
      </p>
    );
  return <CheckoutFormPage key={userId ?? "guest"} />;
}

function CheckoutFormPage() {
  const lines = useCart((s) => s.lines);
  const promo = useCart((s) => s.promo);
  const clear = useCart((s) => s.clear);
  const navigate = Route.useNavigate();
  const userId = useAuth((s) => s.userId);
  const accountName = useAuth((s) => s.name);
  const settings = useQuery(siteSettingsQuery);
  const { storeInfo, pricing, payments, brand, acceptingOrders } = resolveSiteSettings(
    settings.data,
  );
  const activePromo = brand.promotionsEnabled ? promo : null;
  // Cash works without a settings row. Wallet transfers need a published destination.
  const methods = useMemo(
    () =>
      [
        { id: "cod", label: "Cash on Delivery", icon: Banknote, on: payments?.codEnabled ?? true },
        {
          id: "easypaisa",
          label: "EasyPaisa",
          icon: Smartphone,
          on: !!storeInfo.merchantEasypaisa,
        },
        {
          id: "jazzcash",
          label: "JazzCash",
          icon: Smartphone,
          on: !!storeInfo.merchantJazzcash,
        },
      ].filter((m) => m.on),
    [payments, storeInfo.merchantEasypaisa, storeInfo.merchantJazzcash],
  );

  // Saved addresses and the phone number belong to a signed-in account. Guests just type them in.
  const { data: addresses = [] } = useQuery({
    queryKey: ["saved-addresses", userId],
    queryFn: fetchSavedAddresses,
    enabled: !!userId,
  });
  const { data: profile } = useQuery({
    queryKey: ["me", userId],
    queryFn: fetchMyProfile,
    enabled: !!userId,
  });

  const form = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: "",
      phone: "",
      addressId: "new",
      newAddress: "",
      notes: "",
      payment: "cod",
      transactionId: "",
      paymentAccountName: "",
    },
  });

  // Fill in what we already know, without overwriting anything the customer has typed.
  const { dirtyFields } = form.formState;
  useEffect(() => {
    if (!userId) return;
    if (!form.getValues("name") && accountName && accountName !== "Guest")
      form.setValue("name", accountName);
    if (!form.getValues("phone") && profile?.phone) form.setValue("phone", profile.phone);
  }, [userId, accountName, profile, form]);

  useEffect(() => {
    const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (
      preferred &&
      form.getValues("addressId") === "new" &&
      !dirtyFields.addressId &&
      !form.getValues("newAddress")
    ) {
      form.setValue("addressId", preferred.id);
    }
  }, [addresses, form, dirtyFields]);

  const payment = form.watch("payment");
  const addressId = form.watch("addressId");
  const [deliveryLocation, setDeliveryLocation] = useState<DeliveryLocation>();
  useEffect(() => setDeliveryLocation(undefined), [addressId, userId]);

  // Preview only. The database recalculates everything when the order is placed.
  const { subtotal, discount, tax, deliveryFee, total } = computeTotals(
    cartSubtotal(lines),
    activePromo,
    "online",
    pricing,
  );

  // If the default (cash) is switched off, start on the first method that is available.
  useEffect(() => {
    const first = methods[0];
    if (first && !methods.some((m) => m.id === form.getValues("payment"))) {
      form.setValue("payment", first.id as CheckoutForm["payment"]);
    }
  }, [methods, form]);
  const wallet =
    payment === "easypaisa"
      ? {
          number: storeInfo.merchantEasypaisa,
          title: payments?.easypaisaAccountTitle ?? "",
          qr: payments?.easypaisaQrUrl ?? "",
        }
      : {
          number: storeInfo.merchantJazzcash,
          title: payments?.jazzcashAccountTitle ?? "",
          qr: payments?.jazzcashQrUrl ?? "",
        };

  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const idempotencyKey = useRef<string | null>(null);
  const blocked = !acceptingOrders
    ? "We’re not accepting online orders right now."
    : pricing.minOrder !== null && subtotal < pricing.minOrder
      ? `The minimum order is ${formatPKR(pricing.minOrder)}.`
      : !methods.length
        ? "No payment methods are available right now."
        : null;
  const canSubmit = !blocked && methods.some((m) => m.id === payment);

  async function onSubmit(values: CheckoutForm) {
    if (inFlight.current || !canSubmit || values.payment !== payment) return;
    const address =
      values.addressId === "new"
        ? (values.newAddress ?? "")
        : (addresses.find((a) => a.id === values.addressId)?.line ?? "");

    if (!address.trim()) {
      form.setValue("addressId", "new");
      form.setError("newAddress", { message: "Enter your delivery address" });
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    try {
      idempotencyKey.current ??= crypto.randomUUID();
      const placed = await placeOrder({
        customerName: values.name,
        phone: values.phone,
        address,
        ...(deliveryLocation ? { deliveryLocation } : {}),
        payment: values.payment,
        source: "online",
        notes: values.notes,
        transactionId: values.payment === "cod" ? undefined : values.transactionId,
        paymentAccountName: values.payment === "cod" ? undefined : values.paymentAccountName,
        idempotencyKey: idempotencyKey.current,
        promoCode: activePromo?.code ?? null,
        lines: cartToOrderLines(lines),
      });
      clear();
      toast.success("Order placed successfully!");
      navigate({
        to: "/order-success",
        search: { orderId: placed.orderNumber },
        state: { placedOrderNumber: placed.orderNumber },
        replace: true,
      });
    } catch (err) {
      inFlight.current = false;
      console.error(err);
      toast.error(errorMessage(err, "Couldn't place your order. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add something delicious before checking out.
        </p>
        <Button asChild variant="hero" className="mt-5">
          <Link to="/menu" search={{ category: undefined, sort: "popularity" as const }}>
            Browse Menu
          </Link>
        </Button>
      </div>
    );
  }

  if (!isBackendConfigured || settings.isError) {
    return (
      <QueryErrorState
        error={settings.error}
        label="checkout settings"
        onRetry={() => void settings.refetch()}
      />
    );
  }
  if (settings.isPending)
    return (
      <p role="status" className="p-8">
        Loading checkout…
      </p>
    );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-display text-2xl leading-tight font-bold sm:text-4xl">Checkout</h1>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]"
        >
          <div className="space-y-6">
            {/* Delivery details */}
            <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold">
                <MapPin className="size-4 text-primary" /> Delivery Details
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+92 300 1234567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="addressId"
                render={({ field }) => (
                  <FormItem className="mt-4">
                    <FormLabel>Delivery Address</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        className="gap-2"
                      >
                        {addresses.map((a) => (
                          <Label
                            key={a.id}
                            htmlFor={a.id}
                            className="flex min-w-0 items-start gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 has-[[data-state=checked]]:border-primary"
                          >
                            <RadioGroupItem value={a.id} id={a.id} className="mt-0.5" />
                            <span className="min-w-0">
                              <span className="block text-sm font-bold">{a.label}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {a.line}
                              </span>
                            </span>
                          </Label>
                        ))}
                        <Label
                          htmlFor="new"
                          className="flex min-w-0 items-start gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 has-[[data-state=checked]]:border-primary"
                        >
                          <RadioGroupItem value="new" id="new" className="mt-0.5" />
                          <span className="text-sm font-bold">Add a new address</span>
                        </Label>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <AnimatePresence>
                {addressId === "new" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <FormField
                      control={form.control}
                      name="newAddress"
                      render={({ field }) => (
                        <FormItem className="mt-4">
                          <FormLabel>New Address</FormLabel>
                          <FormControl>
                            <Textarea placeholder="House, street, area, city" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <DeliveryPin
                key={addressId}
                value={deliveryLocation}
                onChange={setDeliveryLocation}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="mt-4">
                    <FormLabel>Order Notes (optional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Ring the bell, less spicy, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            {/* Payment */}
            <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-5">
              <h2 className="text-sm font-bold">Payment Method</h2>
              <FormField
                control={form.control}
                name="payment"
                render={({ field }) => (
                  <FormItem className="mt-4">
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        className="gap-2"
                      >
                        {methods.map((m) => (
                          <Label
                            key={m.id}
                            htmlFor={m.id}
                            className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 has-[[data-state=checked]]:border-primary"
                          >
                            <RadioGroupItem value={m.id} id={m.id} />
                            <m.icon className="size-4 shrink-0 text-primary" />
                            <span className="text-sm font-semibold">{m.label}</span>
                          </Label>
                        ))}
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )}
              />

              <AnimatePresence>
                {canSubmit && payment !== "cod" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 rounded-2xl bg-primary-soft p-4">
                      <p className="text-sm font-bold text-primary">
                        Send payment to {payment === "easypaisa" ? "EasyPaisa" : "JazzCash"}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold">
                        {wallet.number ?? "Merchant number not configured"}
                      </p>
                      {wallet.title && (
                        <p className="text-xs font-semibold text-foreground/80">
                          Account title: {wallet.title}
                        </p>
                      )}
                      {wallet.qr && (
                        <img
                          src={wallet.qr}
                          alt={`${payment === "easypaisa" ? "EasyPaisa" : "JazzCash"} QR code`}
                          className="mt-3 size-40 rounded-xl border border-border bg-card object-contain p-2"
                        />
                      )}
                      <p className="mt-2 text-[11px] text-pretty text-muted-foreground">
                        {payments?.instructions.trim() ||
                          "Send payment manually, then enter your transaction ID and account name. Payment remains pending until the admin verifies it."}
                      </p>
                    </div>
                    <FormField
                      control={form.control}
                      name="transactionId"
                      render={({ field }) => (
                        <FormItem className="mt-4">
                          <FormLabel>Transaction ID</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. TXN123456789" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="paymentAccountName"
                      render={({ field }) => (
                        <FormItem className="mt-4">
                          <FormLabel>Online account name or username</FormLabel>
                          <FormControl>
                            <Input placeholder="Name on the account used to pay" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>

          {/* Order summary */}
          <aside className="h-fit space-y-4 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
              <h2 className="text-sm font-bold">Order Summary</h2>
              <ul className="mt-3 space-y-2">
                {lines.map((l) => (
                  <li
                    key={l.key}
                    className="flex min-w-0 items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0 truncate text-muted-foreground">
                      {l.qty} × {l.name}
                      {l.size ? ` (${l.size.name})` : ""}
                    </span>
                    <span className="shrink-0 font-semibold">{formatPKR(l.unitPrice * l.qty)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-semibold">{formatPKR(subtotal)}</dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd className="font-semibold text-primary">-{formatPKR(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Delivery Fee</dt>
                  <dd className="font-semibold">
                    {pricing.deliveryFee === null ? "Not configured" : formatPKR(deliveryFee)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{taxLabel(pricing.taxRate)}</dt>
                  <dd className="font-semibold">{formatPKR(tax)}</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-2 font-bold">
                  <dt>Total</dt>
                  <dd className="font-display text-lg text-primary">{formatPKR(total)}</dd>
                </div>
              </dl>
            </div>
            {blocked && (
              <p role="alert" className="text-sm font-semibold">
                {blocked}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              variant="hero"
              className="w-full min-h-12"
              disabled={submitting || !canSubmit}
            >
              {submitting ? "Placing Order…" : "Place Order"}
            </Button>
          </aside>
        </form>
      </Form>
    </div>
  );
}
