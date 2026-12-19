import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { AdminPage } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { errorMessage, saveStoreSettings, type StoreSettings } from "@/lib/api";
import { siteSettingsQuery } from "@/lib/site-settings";
import { DraftNotice, QueryErrorState } from "@/components/shared/BackendNotice";

export const Route = createFileRoute("/admin/store")({
  head: () => ({
    meta: [{ title: "Store Settings — PINDI CRUST Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: StorePage,
});

const details = [
  ["storeName", "Store name", "text"],
  ["phone", "Phone", "tel"],
  ["whatsapp", "WhatsApp (country code and digits only)", "tel"],
  ["email", "Email", "email"],
  ["address", "Address", "text"],
  ["hours", "Business days and hours", "text"],
  ["mapsUrl", "Google Maps URL (HTTPS)", "url"],
] as const;
const rules = [
  ["deliveryRadiusKm", "Delivery radius (km)"],
  ["deliveryFee", "Delivery fee (Rs)"],
  ["minOrder", "Minimum order (Rs)"],
  ["freeDeliveryAbove", "Free delivery above (Rs)"],
  ["prepTimeMinutes", "Prep time (minutes)"],
  ["taxRate", "Tax (%)"],
] as const;

function storeFields(store?: StoreSettings | null) {
  return {
    storeName: store?.storeName ?? "",
    phone: store?.phone ?? "",
    whatsapp: store?.whatsapp ?? "",
    email: store?.email ?? "",
    address: store?.address ?? "",
    hours: store?.hours ?? "",
    mapsUrl: store?.mapsUrl ?? "",
    acceptingOrders: store?.acceptingOrders ?? true,
    deliveryRadiusKm: String(store?.deliveryRadiusKm ?? ""),
    deliveryFee: String(store?.deliveryFee ?? ""),
    minOrder: String(store?.minOrder ?? ""),
    freeDeliveryAbove: String(store?.freeDeliveryAbove ?? ""),
    prepTimeMinutes: String(store?.prepTimeMinutes ?? ""),
    taxRate: store?.taxRate == null ? "" : String(Math.round(store.taxRate * 10000) / 100),
  };
}

function StorePage() {
  const client = useQueryClient();
  const query = useQuery(siteSettingsQuery);
  const [edits, setEdits] = useState<Partial<ReturnType<typeof storeFields>>>({});
  const [saving, setSaving] = useState(false);
  const form = { ...storeFields(query.data?.store), ...edits };
  const num = (s: string) => (s === "" ? null : Number(s));
  async function save() {
    if (!query.data || query.isError || saving) return;
    setSaving(true);
    try {
      await saveStoreSettings({
        ...form,
        storeName: form.storeName.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        hours: form.hours.trim(),
        mapsUrl: form.mapsUrl.trim(),
        deliveryRadiusKm: num(form.deliveryRadiusKm),
        deliveryFee: num(form.deliveryFee),
        minOrder: num(form.minOrder),
        freeDeliveryAbove: num(form.freeDeliveryAbove),
        prepTimeMinutes: num(form.prepTimeMinutes),
        taxRate: form.taxRate === "" ? null : Number(form.taxRate) / 100,
      });
      await client.invalidateQueries({ queryKey: siteSettingsQuery.queryKey });
      setEdits({});
      toast.success("Store settings saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPage
      title="Store Settings"
      subtitle="Contact details, opening hours and delivery rules."
      action={
        <Button
          type="submit"
          form="store-settings"
          variant="hero"
          disabled={saving || !query.isSuccess}
        >
          <Save className="size-4" /> Save changes
        </Button>
      }
    >
      <DraftNotice />
      {query.isError ? (
        <QueryErrorState
          error={query.error}
          label="store settings"
          onRetry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <p>Loading store settings…</p>
      ) : (
        <form
          id="store-settings"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={saving} className="grid min-w-0 gap-4 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h2 className="font-display text-base font-bold">Store details</h2>
              {details.map(([key, label, type]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={key}>{label}</Label>
                  <Input
                    id={key}
                    type={type}
                    value={form[key]}
                    pattern={
                      key === "mapsUrl" ? "https://.+" : key === "whatsapp" ? "[0-9]+" : undefined
                    }
                    onChange={(e) => setEdits({ ...edits, [key]: e.target.value })}
                  />
                </div>
              ))}
            </section>
            <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h2 className="font-display text-base font-bold">Order settings</h2>
              <div className="flex items-center justify-between">
                <Label htmlFor="accepting">Accept orders</Label>
                <Switch
                  id="accepting"
                  checked={form.acceptingOrders}
                  onCheckedChange={(acceptingOrders) => setEdits({ ...edits, acceptingOrders })}
                />
              </div>
              {rules.map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={key}>{label}</Label>
                  <Input
                    id={key}
                    type="number"
                    min={0}
                    max={key === "taxRate" ? 99.99 : undefined}
                    step={key === "prepTimeMinutes" ? 1 : 0.01}
                    placeholder="Not set"
                    value={form[key]}
                    onChange={(e) => setEdits({ ...edits, [key]: e.target.value })}
                  />
                </div>
              ))}
              <h2 className="font-display text-base font-bold">Active branches</h2>
              {!query.data.branches.length && (
                <p className="text-sm text-muted-foreground">No active branches.</p>
              )}
              {query.data.branches.map((branch) => (
                <div key={branch.id} className="text-sm">
                  <strong>{branch.name}</strong>
                  <p>{branch.address}</p>
                  <p>{branch.hours}</p>
                </div>
              ))}
            </section>
          </fieldset>
        </form>
      )}
    </AdminPage>
  );
}
