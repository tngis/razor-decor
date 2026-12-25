"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/features/admin/ui/button";
import { FieldError, Input } from "@/features/admin/ui/input";
import { Select } from "@/features/admin/ui/select";
import type { LinkOption } from "./hero-links";

const CUSTOM = "custom";

/** «Дарахад хаашаа очих вэ?»: a page by its name, or «Өөр хуудас…» with its address. */
export function LinkPicker({
  id,
  text,
  value,
  options,
  error,
  onChange,
  onRemove,
}: {
  id: string;
  /** What is written on the button. */
  text: string;
  value: string;
  options: LinkOption[];
  error?: string;
  onChange: (href: string) => void;
  onRemove: () => void;
}) {
  const known = options.some((o) => o.href === value);
  const [custom, setCustom] = useState(!known);
  const open = custom || !known;
  return (
    <div className="space-y-2 rounded-md bg-secondary/50 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="flex min-w-0 flex-1 basis-40 items-baseline gap-2 text-sm">
          <span className="shrink-0 text-xs text-muted-foreground">Товч</span>
          <span className="truncate font-medium">«{text}»</span>
        </p>
        <div className="flex items-center gap-1 max-sm:w-full">
          <Select
            aria-label="Товч дарахад хаашаа очих вэ?"
            value={open ? CUSTOM : value}
            options={[...options.map((o) => ({ value: o.href, label: o.label })), { value: CUSTOM, label: "Өөр хуудас…" }]}
            onValueChange={(v) => {
              setCustom(v === CUSTOM);
              if (v !== CUSTOM) onChange(v);
            }}
            nextField={id}
            className="sm:w-72"
          />
          <Button type="button" variant="ghost" size="icon" aria-label="Товчийг хасах" title="Товчийг хасах" onClick={onRemove} className="shrink-0 text-muted-foreground">
            <X />
          </Button>
        </div>
      </div>
      {open ? (
        <div className="space-y-1.5">
          <Input
            id={id}
            aria-label="Хуудасны хаяг"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            inputMode="url"
            value={value}
            maxLength={500}
            placeholder="/blog"
            onChange={(e) => onChange(e.target.value)}
          />
          {error ? (
            <FieldError id={`${id}-error`}>{error}</FieldError>
          ) : (
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
              Сайтын доторх хуудас «/»-ээр эхэлнэ, жишээ: /blog. Өөр сайт бол https://-ээр.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
