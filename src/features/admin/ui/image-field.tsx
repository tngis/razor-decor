"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { IMAGE_TYPES } from "@/features/admin/upload-image";
import { cn } from "@/lib/utils";
import { FieldError } from "./input";

const ON_IMAGE = "on-image pointer-events-auto flex h-10 items-center gap-1.5 rounded-md px-3 text-xs font-medium disabled:opacity-60 md:h-8";

/**
 * One picture of a form, dropped on its frame or picked by a click. The frame
 * has the shape the shop shows the picture in, so what is cut off is seen here.
 */
export function ImageField({
  id,
  label,
  value,
  onChange,
  upload,
  onBusyChange,
  hint,
  disabled,
  className,
}: {
  id?: string;
  /** What the picture is, for a screen reader: «Баннер зураг». */
  label: string;
  value: string;
  onChange: (url: string) => void;
  /** Throws a sentence to show when the file cannot be used. */
  upload: (file: File) => Promise<string>;
  /** The form cannot be saved while a picture is on its way. */
  onBusyChange?: (busy: boolean) => void;
  hint?: React.ReactNode;
  disabled?: boolean;
  /** The shape: `aspect-[3/1]`. */
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function take(picked: File | undefined) {
    if (!picked || busy) return;
    setError(null);
    setBusy(true);
    onBusyChange?.(true);
    try {
      onChange(await upload(picked));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Зураг хуулахад алдаа гарлаа");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      if (file.current) file.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={cn("relative w-full overflow-hidden rounded-lg bg-secondary", over && "outline-2 -outline-offset-2 outline-ring", className)}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="" className={cn("absolute inset-0 size-full object-cover", busy && "opacity-50")} />
            {disabled ? null : (
              <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
                <button type="button" id={id} disabled={busy} onClick={() => file.current?.click()} className={ON_IMAGE}>
                  <ImagePlus className="size-3.5" aria-hidden />
                  Солих<span className="sr-only">: {label}</span>
                </button>
                <button type="button" disabled={busy} onClick={() => onChange("")} aria-label={`Хасах: ${label}`} className={cn(ON_IMAGE, "px-2.5 hover:text-danger")}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            id={id}
            disabled={disabled || busy}
            onClick={() => file.current?.click()}
            className="field-edge absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg px-4 text-center text-muted-foreground -outline-offset-2 transition-colors enabled:hover:bg-accent/60 enabled:hover:text-foreground disabled:opacity-60"
          >
            <ImagePlus className="size-5" aria-hidden />
            <span className="text-sm font-medium">
              Зураг оруулах<span className="sr-only">: {label}</span>
            </span>
            {hint ? <span className="text-xs max-sm:hidden">{hint}</span> : null}
          </button>
        )}
        {busy ? (
          <span role="status" className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="size-6 animate-spin" aria-hidden />
            <span className="sr-only">Зураг хуулж байна</span>
          </span>
        ) : null}
      </div>
      {/* Outside the frame's button: a click on a child would come back to its onClick. */}
      <input ref={file} type="file" accept={IMAGE_TYPES.join(",")} hidden onChange={(e) => void take(e.target.files?.[0])} />
      {hint ? <p className={cn("text-xs text-muted-foreground", !value && "sm:hidden")}>{hint}</p> : null}
      <FieldError>{error}</FieldError>
    </div>
  );
}
