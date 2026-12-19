// Quote separators and neutralize text interpreted as spreadsheet formulas.
export function spreadsheetCell(value: string | number) {
  const text = String(value ?? "");
  const prefix = typeof value === "string" && /^\s*[=+@-]/.test(text) ? "'" : "";
  return `"${prefix}${text.replace(/"/g, '""')}"`;
}
