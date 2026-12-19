import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { errorMessage, saveMaintenanceSettings } from "@/lib/api";
import { DraftNotice, QueryErrorState } from "@/components/shared/BackendNotice";
import { AlertTriangle, Clock, Power, Save, Wrench } from "lucide-react";
import { AdminPage } from "@/components/admin/AdminShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { siteSettingsQuery } from "@/lib/site-settings";
import { isBackendConfigured } from "@/lib/supabaseClient";
import type { MaintenanceSettings } from "@/lib/api";
import { useAuth } from "@/store/auth";

export const Route = createFileRoute("/admin/maintenance")({
  head: () => ({
    meta: [
      { title: "Maintenance Mode — PINDI CRUST Admin" },
      {
        name: "description",
        content: "Temporarily pause online ordering and show a maintenance notice to customers.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Maintenance Mode — PINDI CRUST Admin" },
      { property: "og:description", content: "Pause ordering and display a customer notice." },
    ],
  }),
  component: MaintenancePage,
});

function MaintenancePage() {
  const settings = useQuery(siteSettingsQuery);
  const client = useQueryClient();
  const isManager = useAuth((s) => s.role) === "manager";
  const [draft, setDraft] = useState<Partial<MaintenanceSettings>>({});
  const [saving, setSaving] = useState(false);
  if (settings.isPending || settings.isError) {
    return (
      <AdminPage title="Maintenance Mode">
        {settings.isPending ? (
          "Loading settings…"
        ) : (
          <QueryErrorState
            error={settings.error}
            label="maintenance settings"
            onRetry={() => void settings.refetch()}
          />
        )}
      </AdminPage>
    );
  }
  const published = settings.data.maintenance;
  const maintenance = draft.enabled ?? published?.enabled ?? false;
  const eta = draft.eta ?? published?.eta ?? "";
  const message = draft.message ?? published?.message ?? "";
  const save = async () => {
    if (maintenance && message.trim().length < 10) {
      toast.error("Write a customer notice of at least 10 characters");
      return;
    }
    setSaving(true);
    try {
      await saveMaintenanceSettings({
        enabled: maintenance,
        message: message.trim(),
        eta: eta.trim(),
      });
      await client.invalidateQueries({ queryKey: siteSettingsQuery.queryKey });
      setDraft({});
      toast.success("Maintenance settings saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title="Maintenance Mode"
      subtitle="Pause the storefront gracefully without taking the site down."
      action={
        <Button
          variant="hero"
          className="gap-1.5"
          disabled={isManager || saving || !isBackendConfigured}
          onClick={save}
        >
          <Save className="size-4" /> Save
        </Button>
      }
    >
      <DraftNotice />
      <section
        className={`rounded-2xl border p-5 shadow-soft ${maintenance ? "border-destructive/40 bg-destructive/10" : "border-success/30 bg-success/10"}`}
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-foreground shadow-soft">
            <Power className={`size-5 ${maintenance ? "text-destructive" : "text-success"}`} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display truncate text-lg font-bold">
              Maintenance mode {maintenance ? "ON" : "OFF"}
              {Object.keys(draft).length > 0 && " (draft)"}
            </h2>
            <p className="text-xs text-muted-foreground text-pretty">
              {maintenance
                ? "Once saved, customers see the maintenance notice instead of the ordering flow."
                : "Once saved, customers can browse, order and track normally."}
            </p>
          </div>
          <Switch
            checked={maintenance}
            disabled={isManager || saving}
            aria-label="Toggle maintenance mode"
            onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
          />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2.5">
            <span className="bg-primary-soft grid size-9 place-items-center rounded-xl text-primary">
              <Wrench className="size-4.5" />
            </span>
            <h2 className="font-display text-base font-bold">Scope</h2>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Maintenance pauses online ordering for customers. Staff can still use the point of sale.
          </p>
          <div className="mt-4 space-y-1.5">
            <Label htmlFor="eta" className="flex items-center gap-1.5">
              <Clock className="size-3.5" /> Expected return time
            </Label>
            <Input
              id="eta"
              placeholder="e.g. 11:00 AM"
              value={eta}
              onChange={(e) => setDraft({ ...draft, eta: e.target.value })}
              disabled={isManager || saving}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2.5">
            <span className="bg-primary-soft grid size-9 place-items-center rounded-xl text-primary">
              <AlertTriangle className="size-4.5" />
            </span>
            <h2 className="font-display text-base font-bold">Customer notice</h2>
          </div>
          <Textarea
            className="mt-4"
            rows={4}
            value={message}
            onChange={(e) => setDraft({ ...draft, message: e.target.value })}
            disabled={isManager || saving}
            placeholder="e.g. We're briefly offline — online ordering returns shortly."
            aria-label="Maintenance notice message"
          />
          <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface p-5 text-center">
            <Badge variant="secondary" className="mb-3">
              Preview
            </Badge>
            <p className="font-display text-lg font-bold">We'll be right back</p>
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">
              {message || "Your notice will appear here."}
            </p>
            {eta && <p className="mt-3 text-xs font-semibold text-primary">Back at {eta}</p>}
          </div>
        </section>
      </div>

      {isManager && (
        <p className="mt-4 rounded-xl bg-warning/10 px-4 py-3 text-xs font-semibold text-warning">
          Manager access — maintenance mode is a protected setting and can only be changed by an
          administrator.
        </p>
      )}
    </AdminPage>
  );
}
