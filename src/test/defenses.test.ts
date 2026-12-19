import { describe, expect, it } from "vitest";
import { allModules, defaultRoleModules, hasModuleAccess } from "@/lib/modules";
import { documentHeaders } from "@/lib/security-headers";
import { spreadsheetCell } from "@/components/admin/spreadsheet-cell";
import { safeImageUrl } from "@/lib/site-settings";

describe("document and export safeguards", () => {
  it("requires a per-response nonce for inline scripts and permits the configured API and realtime origin", () => {
    const headers = documentHeaders("testnonce", "https://example.supabase.co/");
    const csp = headers["Content-Security-Policy"];
    expect(csp).toContain("script-src 'self' 'nonce-testnonce';");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain(
      "connect-src 'self' https://example.supabase.co wss://example.supabase.co",
    );
    expect(headers["Cache-Control"]).toContain("no-store");
    expect(documentHeaders("other", "")["Content-Security-Policy"]).not.toContain("testnonce");
  });
  it("accepts published images but rejects ambiguous paths", () => {
    expect(safeImageUrl("/logo.svg")).toBe("/logo.svg");
    expect(safeImageUrl("//example.com/image")).toBe("");
    expect(safeImageUrl("/\\example.com/image")).toBe("");
  });
  it("exports text cells literally and preserves numeric values", () => {
    expect(spreadsheetCell("=1+1")).toBe('"\'=1+1"');
    expect(spreadsheetCell("  +12")).toBe('"\'  +12"');
    expect(spreadsheetCell(-12)).toBe('"-12"');
    expect(spreadsheetCell('A "B"')).toBe('"A ""B"""');
  });
});

it("keeps device sidebar choices inside the assigned staff role", () => {
  expect(
    hasModuleAccess("manager", "developer", { ...defaultRoleModules, manager: ["developer"] }),
  ).toBe(false);
  expect(hasModuleAccess("admin", "developer")).toBe(false);
  expect(hasModuleAccess("admin", "staff")).toBe(true);
  expect(hasModuleAccess("manager", "settings")).toBe(false);
  expect(hasModuleAccess("manager", "orders")).toBe(true);
  for (const m of allModules) expect(hasModuleAccess("developer", m.id)).toBe(true);
});
