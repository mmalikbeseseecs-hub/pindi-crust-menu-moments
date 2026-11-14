import { cn } from "@/lib/utils";
import { formatPKR } from "@/lib/format";
import type { ProductSize } from "@/lib/types";

/** Required size choice for menu items that come in sizes. */
export function SizePicker({
  sizes,
  value,
  onChange,
  showError = false,
  className,
}: {
  sizes: ProductSize[];
  value: string | null;
  onChange: (id: string) => void;
  showError?: boolean;
  className?: string;
}) {
  if (sizes.length === 0) return null;
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
        Choose a size
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-primary uppercase">
          Required
        </span>
      </legend>
      <div role="radiogroup" aria-label="Size" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {sizes.map((s) => {
          const active = value === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(s.id)}
              className={cn(
                "flex min-w-0 flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors",
                active
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="w-full truncate text-sm font-bold">{s.name}</span>
              <span className={cn("text-xs font-semibold", !active && "text-muted-foreground")}>
                {formatPKR(s.price)}
              </span>
            </button>
          );
        })}
      </div>
      {showError && !value && (
        <p className="text-xs font-semibold text-destructive">Please choose a size first.</p>
      )}
    </fieldset>
  );
}
