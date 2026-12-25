"use client";

import { DatePicker } from "./date-picker";
import { Input } from "./input";

/**
 * A day and the time on it, held as one string (yyyy-MM-ddTHH:mm) or "" for
 * none. Choosing the day fills in `defaultTime`; most of the time that is it.
 */
export function DateTimePicker({
  id,
  label,
  value,
  onChange,
  defaultTime = "00:00",
  min,
  clearable,
  disabled,
  invalid,
}: {
  id: string;
  /** What it is the time of, for a screen reader: «Эхлэх». */
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultTime?: string;
  /** The first day that can be chosen. */
  min?: string;
  clearable?: boolean;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [day = "", time = ""] = value.split("T");
  return (
    <div className="flex items-center gap-1.5">
      <DatePicker
        id={id}
        value={day}
        onChange={(d) => onChange(d ? `${d}T${time || defaultTime}` : "")}
        min={min}
        clearable={clearable}
        disabled={disabled}
        className="flex-1"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
      />
      <Input
        type="time"
        aria-label={`${label}: цаг`}
        value={time}
        disabled={disabled || !day}
        // Empty while one of its parts is being typed anew.
        onChange={(e) => onChange(`${day}T${e.target.value || time || defaultTime}`)}
        className="w-28 shrink-0 tabular-nums"
      />
    </div>
  );
}
