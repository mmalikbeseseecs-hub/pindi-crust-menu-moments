import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Banknote, CreditCard, Save, Smartphone } from "lucide-react";
import { AdminPage } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, savePaymentSettings, type PaymentSettings } from "@/lib/api";
import { DraftNotice, QueryErrorState } from "@/components/shared/BackendNotice";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { siteSettingsQuery } from "@/lib/site-settings";
import { ImageUpload } from "@/components/admin/ImageUpload";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({
    meta: [
      { title: "Payment Settings — PINDI CRUST Admin" },
      {
        name: "description",
        content:
          "Configure Cash on Delivery, EasyPaisa and JazzCash merchant numbers and QR codes.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Payment Settings — PINDI CRUST Admin" },
      {
        property: "og:description",
        content: "Manage accepted payment methods and merchant details.",
      },
    ],
  }),
  component: PaymentsPage,
});

const defaults: PaymentSettings = {
  codEnabled: true,
  easypaisaEnabled: false,
  easypaisaNumber: "",
  easypaisaAccountTitle: "",
  easypaisaQrUrl: "",
  jazzcashEnabled: false,
  jazzcashNumber: "",
  jazzcashAccountTitle: "",
  jazzcashQrUrl: "",
  cardEnabled: false,
  instructions: "",
};
const wallets = [
  ["EasyPaisa", "easypaisaEnabled", "easypaisaNumber", "easypaisaAccountTitle", "easypaisaQrUrl"],
  ["JazzCash", "jazzcashEnabled", "jazzcashNumber", "jazzcashAccountTitle", "jazzcashQrUrl"],
] as const;

function PaymentsPage() {
  const client = useQueryClient();
  const query = useQuery(siteSettingsQuery);
  const [edits, setEdits] = useState<Partial<PaymentSettings>>({});
  const [saving, setSaving] = useState(false);
  const form = { ...(query.data?.payments ?? defaults), ...edits };
  const change = (patch: Partial<PaymentSettings>) => setEdits((prev) => ({ ...prev, ...patch }));

  async function save() {
    if (!query.isSuccess || saving) return;
    for (const [name, enabled, number, , qr] of wallets) {
      if (form[enabled] && !/^03\d{2}-?\d{7}$/.test(form[number].trim())) {
        toast.error("Enter a valid " + name + " number, e.g. 03XX-XXXXXXX");
        return;
      }
      if (form[qr] && !/^https:\/\//i.test(form[qr])) {
        toast.error("Use an HTTPS link for the " + name + " QR code");
        return;
      }
    }
    setSaving(true);
    try {
      await savePaymentSettings({
        ...form,
        easypaisaNumber: form.easypaisaNumber.trim(),
        jazzcashNumber: form.jazzcashNumber.trim(),
        easypaisaAccountTitle: form.easypaisaAccountTitle.trim(),
        jazzcashAccountTitle: form.jazzcashAccountTitle.trim(),
        instructions: form.instructions.trim(),
      });
      await client.invalidateQueries({ queryKey: siteSettingsQuery.queryKey });
      setEdits({});
      toast.success("Payment settings saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }
  return (
    <AdminPage
      title="Payment Settings"
      subtitle="Control which payment methods customers see at checkout."
      action={
        <Button variant="hero" disabled={saving || !query.isSuccess} onClick={save}>
          <Save className="size-4" /> Save changes
        </Button>
      }
    >
      <DraftNotice />
      {query.isError ? (
        <QueryErrorState
          error={query.error}
          label="payment settings"
          onRetry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <p>Loading payment settings…</p>
      ) : (
        <fieldset disabled={saving} className="grid min-w-0 gap-4 lg:grid-cols-2">
          <section className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
            <Banknote className="size-5 text-primary" />
            <Label className="flex-1 font-bold" htmlFor="cod">
              Cash on Delivery
            </Label>
            <Switch
              id="cod"
              checked={form.codEnabled}
              onCheckedChange={(codEnabled) => change({ codEnabled })}
            />
          </section>
          {wallets.map(([name, enabled, number, title, qr]) => (
            <section
              key={name}
              className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft"
            >
              <div className="flex items-center gap-3">
                <Smartphone className="size-5 text-primary" />
                <Label className="flex-1 font-bold" htmlFor={enabled}>
                  {name}
                </Label>
                <Switch
                  id={enabled}
                  checked={form[enabled]}
                  onCheckedChange={(v) => change({ [enabled]: v })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={number}>Merchant number</Label>
                <Input
                  id={number}
                  inputMode="tel"
                  placeholder="03XX-XXXXXXX"
                  value={form[number]}
                  onChange={(e) => change({ [number]: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={title}>Account title</Label>
                <Input
                  id={title}
                  value={form[title]}
                  onChange={(e) => change({ [title]: e.target.value })}
                />
              </div>
              <ImageUpload
                folder="payments"
                label={name + " QR code"}
                value={form[qr]}
                onChange={(v) => change({ [qr]: v })}
                disabled={saving}
              />
            </section>
          ))}
          <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
            <Label className="flex items-center gap-3 font-bold" htmlFor="instructions">
              <CreditCard className="size-5 text-primary" /> Checkout instructions
            </Label>
            <Textarea
              id="instructions"
              rows={3}
              value={form.instructions}
              onChange={(e) => change({ instructions: e.target.value })}
            />
          </section>
        </fieldset>
      )}
    </AdminPage>
  );
}
