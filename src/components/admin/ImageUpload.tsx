import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { errorMessage, uploadImage } from "@/lib/api";

/**
 * Upload an image (logo, favicon, hero, QR, menu photo) or paste a link.
 * The file goes to the image storage bucket; `onChange` receives its link.
 */
export function ImageUpload({
  value,
  onChange,
  folder,
  label,
  hint,
  accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/x-icon,image/vnd.microsoft.icon",
  previewClassName,
  disabled = false,
}: {
  value: string;
  onChange: (url: string) => void;
  folder: "brand" | "menu" | "payments";
  label: string;
  hint?: string;
  accept?: string;
  previewClassName?: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadImage(file, folder);
      onChange(url);
      toast.success(`${label} uploaded — remember to save`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't upload that image. Please try again."));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-surface",
            previewClassName,
          )}
        >
          {value ? (
            <img src={value} alt={`${label} preview`} className="size-full object-contain" />
          ) : (
            <ImagePlus className="size-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || busy}
            onClick={() => input.current?.click()}
            className="gap-1.5"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          </Button>
          {value && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled || busy}
              onClick={() => onChange("")}
              className="gap-1.5 text-muted-foreground"
            >
              <X className="size-4" /> Remove
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={accept}
          className="hidden"
          aria-label={`Upload ${label}`}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
      <Input
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="…or paste an https:// image link"
        aria-label={`${label} link`}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
