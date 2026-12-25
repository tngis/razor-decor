"use client";

import { CalendarDays, X } from "lucide-react";
import { useState } from "react";
import { ubToday } from "@/lib/delivery";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Dialog, DialogContent, DialogTrigger } from "./dialog";
import { inputClass } from "./input";

/** A field that holds one day (yyyy-MM-dd) and opens a calendar. */
export function DatePicker({
  value,
  onChange,
  placeholder = "Огноо сонгох",
  clearable = false,
  min,
  max,
  disabled,
  className,
  ...props
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  clearable?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const today = ubToday();
  const pick = (day: string) => {
    onChange(day);
    setOpen(false);
  };
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          type="button"
          disabled={disabled}
          // The label alone would hide the day from a screen reader.
          aria-labelledby={props.id && !props["aria-label"] ? `${props.id}-label ${props.id}` : undefined}
          className={cn(inputClass, "flex flex-1 items-center gap-2 text-left", !value && "text-muted-foreground")}
          {...props}
        >
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate tabular-nums">{value.replaceAll("-", ".") || placeholder}</span>
        </DialogTrigger>
        {open ? (
          <DialogContent
            title="Огноо сонгох"
            className="sm:max-w-sm"
            footer={
              // Not shown at all when today cannot be chosen: a dead button would not say why.
              (!min || today >= min) && (!max || today <= max) ? (
                <Button type="button" variant="secondary" onClick={() => pick(today)}>
                  Өнөөдөр
                </Button>
              ) : undefined
            }
          >
            <Calendar start={value} today={today} min={min} max={max} onPick={pick} />
          </DialogContent>
        ) : null}
      </Dialog>
      {clearable && value ? (
        <Button type="button" variant="ghost" size="icon" aria-label="Огноо цэвэрлэх" disabled={disabled} onClick={() => onChange("")}>
          <X />
        </Button>
      ) : null}
    </div>
  );
}
