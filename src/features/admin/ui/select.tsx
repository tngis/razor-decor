"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as S } from "radix-ui";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { inputClass } from "./input";

export type SelectOption = { value: string; label: string; disabled?: boolean };

// Radix keeps "" for "nothing chosen", but «Ангилалгүй» is a choice here.
const NONE = "__none";
const inner = (v: string) => (v === "" ? NONE : v);
const outer = (v: string) => (v === NONE ? "" : v);

/**
 * A list to choose one from, drawn in the admin's own look rather than the
 * browser's grey one. An option may have the value "".
 */
export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  icon,
  className,
  align = "start",
  nextField,
  ...props
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Before the chosen text. */
  icon?: React.ReactNode;
  className?: string;
  align?: "start" | "end";
  /** The id of a field that only some choice brings («Шинэ бүлэг»): the cursor goes into it once that is chosen. */
  nextField?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const chosen = useRef(false);
  return (
    <S.Root
      value={options.some((o) => o.value === value) ? inner(value) : ""}
      onValueChange={(v) => {
        chosen.current = true;
        onValueChange(outer(v));
      }}
      disabled={disabled}
    >
      <S.Trigger
        className={cn(inputClass, "flex cursor-pointer items-center gap-2 text-left data-placeholder:text-muted-foreground", className)}
        {...props}
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">
          <S.Value placeholder={placeholder ?? "Сонгох"} />
        </span>
        <S.Icon asChild>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          align={align}
          sideOffset={4}
          onCloseAutoFocus={(e) => {
            const field = chosen.current && nextField ? document.getElementById(nextField) : null;
            chosen.current = false;
            if (!field) return;
            e.preventDefault();
            field.focus();
          }}
          className="z-50 max-h-[min(24rem,var(--radix-select-content-available-height))] min-w-(--radix-select-trigger-width) max-w-[calc(100vw-2rem)] overflow-hidden rounded-md bg-popover text-foreground shadow-lift data-[state=open]:animate-overlay-in"
        >
          <S.Viewport className="p-1">
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={inner(o.value)}
                disabled={o.disabled}
                className="relative flex w-full cursor-pointer select-none items-center rounded-sm py-2.5 pl-2.5 pr-8 text-sm outline-none focus:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 md:py-1.5"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                  <Check className="size-4" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
