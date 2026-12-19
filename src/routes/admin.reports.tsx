import { spreadsheetCell } from "@/components/admin/spreadsheet-cell";
import { BackendNotice, QueryErrorState } from "@/components/shared/BackendNotice";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  ClipboardList,
  Percent,
  Receipt,
  ShoppingBag,
  Users,
} from "lucide-react";
import { AdminPage } from "@/components/admin/AdminShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DbRow } from "@/lib/supabaseClient";
import { useAuth } from "@/store/auth";
import {
  daysForReportRange,
  errorMessage,
  fetchReportHistory,
  createReportRow,
  markReportReady,
  fetchReportOrders,
  fetchReportItems,
  fetchReportPayments,
  fetchReportTaxes,
  fetchRevenueTrend,
  fetchCustomers,
} from "@/lib/api";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({
    meta: [
      { title: "Reports — PINDI CRUST Admin" },
      {
        name: "description",
        content:
          "Generate sales, orders, items, customer, payment and tax reports for PINDI CRUST.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Reports — PINDI CRUST Admin" },
      {
        property: "og:description",
        content: "Exportable business reports for the PINDI CRUST team.",
      },
    ],
  }),
  component: ReportsPage,
});

const reportTypes = [
  { id: "sales", label: "Sales", icon: Receipt },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "items", label: "Items", icon: ShoppingBag },
  { id: "customers", label: "Customers", icon: Users },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "taxes", label: "Taxes", icon: Percent },
] as const;

const formats = [
  { id: "pdf", label: "Print / Save PDF", icon: FileText },
  { id: "csv", label: "CSV", icon: FileSpreadsheet },
  { id: "tsv", label: "TSV", icon: FileSpreadsheet },
] as const;

const ranges = ["7 Days", "30 Days", "This Quarter", "Custom"];

type ReportType = (typeof reportTypes)[number]["id"];
type ReportFormat = (typeof formats)[number]["id"];

function printWindow() {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error("PC: Allow pop-ups to print or save this report.");
  popup.document.body.textContent = "Preparing report…";
  return popup;
}

function exportReport(
  popup: Window | null,
  format: ReportFormat,
  id: string,
  title: string,
  headers: string[],
  rows: (string | number)[][],
) {
  if (format === "pdf") {
    if (!popup || popup.closed) throw new Error("PC: The print window was closed.");
    const doc = popup.document;
    doc.title = title;
    const heading = doc.createElement("h2");
    heading.textContent = title;
    const table = doc.createElement("table");
    table.style.cssText = "width:100%;border-collapse:collapse;text-align:left";
    for (const values of [headers, ...rows]) {
      const row = table.insertRow();
      for (const value of values) {
        const cell = doc.createElement(values === headers ? "th" : "td");
        cell.style.cssText = "padding:6px;border-bottom:1px solid #ddd";
        cell.textContent = String(value ?? "");
        row.append(cell);
      }
    }
    doc.body.replaceChildren(heading, table);
    popup.print();
    return;
  }

  const delimiter = format === "csv" ? "," : "\t";
  const mime = format === "csv" ? "text/csv" : "text/tab-separated-values";
  const content = [headers, ...rows]
    .map((row) => row.map(spreadsheetCell).join(delimiter))
    .join("\r\n");
  const blob = new Blob(["\uFEFF", content], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = id + "." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function buildReportData(
  type: ReportType,
  days: number,
): Promise<{ headers: string[]; rows: (string | number)[][] }> {
  switch (type) {
    case "sales": {
      const rows = await fetchRevenueTrend(days);
      return {
        headers: ["Day", "Revenue", "Orders"],
        rows: rows.map((r) => [r.day, r.revenue, r.orders]),
      };
    }
    case "orders": {
      const rows = await fetchReportOrders(days);
      return {
        headers: ["Order ID", "Date", "Status", "Total", "Payment"],
        rows: rows.map((r: DbRow) => [
          r.order_id,
          new Date(r.created_at).toLocaleString(),
          r.status,
          r.total,
          r.payment_method,
        ]),
      };
    }
    case "items": {
      const rows = await fetchReportItems(days);
      return {
        headers: ["Product", "Qty Sold", "Revenue"],
        rows: rows.map((r: DbRow) => [r.product_name, r.quantity_sold, r.revenue]),
      };
    }
    case "customers": {
      const rows = await fetchCustomers();
      return {
        headers: ["Name", "Email", "Orders", "Spend", "Tier"],
        rows: rows.map((r: DbRow) => [r.name, r.email, r.orders, r.spent, r.tier]),
      };
    }
    case "payments": {
      const rows = await fetchReportPayments(days);
      return {
        headers: ["Method", "Orders", "Total"],
        rows: rows.map((r: DbRow) => [r.payment_method, r.orders, r.total]),
      };
    }
    case "taxes": {
      const rows = await fetchReportTaxes(days);
      return {
        headers: ["Day", "Tax Collected", "Taxable Revenue"],
        rows: rows.map((r: DbRow) => [r.day, r.tax_collected, r.taxable_revenue]),
      };
    }
  }
}

function ReportsPage() {
  const [generating, setGenerating] = useState(false);
  const [type, setType] = useState<ReportType>("sales");
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [range, setRange] = useState<string>(ranges[0] ?? "7 Days");
  const [customFrom, setCustomFrom] = useState("");
  const todayIso = new Date().toISOString().slice(0, 10);

  /** Resolves the selected range to a day window ending today, or null if Custom is incomplete. */
  const resolveRange = (): { days: number; label: string } | null => {
    if (type === "customers") return { days: 0, label: "All customers" };
    if (range !== "Custom")
      return {
        days: daysForReportRange(range),
        label: range === "This Quarter" ? "90 Days" : range,
      };
    if (!customFrom || customFrom > todayIso) return null;
    const days = Math.max(
      1,
      Math.ceil((Date.now() - new Date(`${customFrom}T00:00:00`).getTime()) / 86_400_000),
    );
    return { days, label: `${customFrom} → today` };
  };
  const resolved = resolveRange();
  const queryClient = useQueryClient();
  const { name, email } = useAuth();

  const {
    data: reports = [],
    isError,
    error,
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["reports-history"],
    queryFn: fetchReportHistory,
  });

  const generate = async () => {
    if (!resolved) {
      toast.error("Pick a start date on or before today for a custom range");
      return;
    }
    const { days, label: rangeLabel } = resolved;

    const label = reportTypes.find((r) => r.id === type)?.label ?? "Sales";
    let popup: Window | null = null;
    setGenerating(true);
    try {
      const id = "RPT-" + crypto.randomUUID();
      if (format === "pdf") popup = printWindow();
      const { headers, rows } = await buildReportData(type, days);
      if (popup?.closed) throw new Error("PC: The print window was closed.");
      await createReportRow({
        id,
        type: label,
        format: format.toUpperCase(),
        range: rangeLabel,
        created_by_name: name ?? email ?? "Staff",
      });
      exportReport(popup, format, id, label + " Report — " + rangeLabel, headers, rows);
      popup = null;
      await markReportReady(id);
      queryClient.invalidateQueries({ queryKey: ["reports-history"] });
      toast.success(label + " report generated");
    } catch (err) {
      popup?.close();
      toast.error(errorMessage(err, "Could not generate report"));
    } finally {
      setGenerating(false);
    }
  };

  const redownload = async (r: (typeof reports)[number]) => {
    const reportType = reportTypes.find((t) => t.label === r.type)?.id ?? "sales";
    const custom = /^(\d{4}-\d{2}-\d{2}) →/.exec(r.range);
    const days = custom
      ? Math.max(
          1,
          Math.ceil((Date.now() - new Date(`${custom[1]}T00:00:00`).getTime()) / 86_400_000),
        )
      : r.range === "90 Days"
        ? 90
        : daysForReportRange(r.range);

    let popup: Window | null = null;
    try {
      // Legacy "XLSX" reports were tab-separated data, never Excel workbooks.
      const format = r.format === "PDF" ? "pdf" : r.format === "CSV" ? "csv" : "tsv";
      if (format === "pdf") popup = printWindow();
      const { headers, rows } = await buildReportData(reportType, days);
      exportReport(popup, format, r.id, r.type + " Report — " + r.range, headers, rows);
    } catch (err) {
      popup?.close();
      toast.error(errorMessage(err, "Could not rebuild report data"));
    }
  };

  return (
    <AdminPage title="Reports" subtitle="Generate and export business reports on demand.">
      <BackendNotice
        when="unconfigured"
        compact
        className="mb-4"
        title="No live data"
        description="Figures below stay empty until the backend is connected. Zeros here are not real results."
      />
      <div className="rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
        <h2 className="font-display text-lg font-bold">Report type</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {reportTypes.map((r) => (
            <button
              key={r.id}
              onClick={() => setType(r.id)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-colors",
                type === r.id
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <r.icon className="size-5" />
              <span className="truncate text-xs font-bold">{r.label}</span>
            </button>
          ))}
        </div>

        {type === "customers" ? (
          <p className="mt-4 text-sm">Includes all customers and lifetime totals.</p>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground uppercase">Range</span>
            {ranges.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  range === r
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                {r === "This Quarter" ? "90 Days" : r}
              </button>
            ))}
            {range === "Custom" && (
              <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                From
                <input
                  type="date"
                  max={todayIso}
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  aria-label="Custom range start date"
                  className="rounded-lg border border-border bg-card px-2 py-1 text-foreground"
                />
                <span>to today</span>
              </label>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">Format</span>
          {formats.map((f) => (
            <button
              key={f.id}
              onClick={() => setFormat(f.id)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                format === f.id
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              <f.icon className="size-3.5" />
              {f.label}
            </button>
          ))}
        </div>

        <Button
          variant="hero"
          className="mt-4 w-full sm:w-auto"
          onClick={generate}
          disabled={generating}
        >
          {generating ? "Generating…" : "Generate report"}
        </Button>
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
        <h2 className="font-display text-lg font-bold">Generated reports</h2>
        <p className="text-sm text-muted-foreground">
          Rebuild uses current data for the selected range. Legacy XLSX reports export as TSV.
        </p>
        {isError && (
          <QueryErrorState error={error} label="report history" onRetry={() => void refetch()} />
        )}
        {isLoading && <p>Loading reports…</p>}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-xs font-bold text-muted-foreground uppercase">
                <th className="pb-2 pr-3">Report</th>
                <th className="pb-2 pr-3">Range</th>
                <th className="pb-2 pr-3">Format</th>
                <th className="pb-2 pr-3">Status</th>
                <th className="pb-2 pr-3">Created</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {!isError && !isLoading && reports.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-muted-foreground">
                    No reports generated yet.
                  </td>
                </tr>
              )}
              {reports.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="py-2.5 pr-3 font-semibold">
                    {r.id} · {r.type}
                  </td>
                  <td className="py-2.5 pr-3 text-muted-foreground">{r.range}</td>
                  <td className="py-2.5 pr-3 text-muted-foreground">{r.format}</td>
                  <td className="py-2.5 pr-3">
                    <Badge
                      variant={r.status === "ready" ? "secondary" : "outline"}
                      className={r.status === "ready" ? "text-success" : "text-warning"}
                    >
                      {r.status === "ready"
                        ? "Ready"
                        : r.status === "failed"
                          ? "Failed"
                          : "Processing"}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={r.status !== "ready"}
                      onClick={() => redownload(r)}
                    >
                      <Download className="size-3.5" /> Rebuild
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {resolved?.days ? <DailyFigures days={resolved.days} /> : null}
    </AdminPage>
  );
}

function DailyFigures({ days }: { days: number }) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["reports-daily-figures", days],
    queryFn: () => fetchRevenueTrend(days),
  });

  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
      <h2 className="font-display text-lg font-bold">Daily figures</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead>
            <tr className="text-xs font-bold text-muted-foreground uppercase">
              <th className="pb-2 pr-3">Day</th>
              <th className="pb-2 pr-3">Revenue</th>
              <th className="pb-2">Orders</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={3} className="py-4 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {rows.map((d) => (
              <tr key={d.day} className="border-t border-border">
                <td className="py-2.5 pr-3 font-semibold">{d.day}</td>
                <td className="py-2.5 pr-3">PKR {d.revenue.toLocaleString()}</td>
                <td className="py-2.5">{d.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
