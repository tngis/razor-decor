"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type DigitCell = { char: string | undefined; index: number; /** The caret is here. */ active: boolean };

/**
 * Fixed-length number field (Vonscent DigitInput): one invisible field carries
 * the value and `children` only draws it. Typing, deleting, pasting and the
 * phone's own suggestions are then the browser's, and the keyboard does not
 * flicker the way it does when focus hops between separate fields.
 */
export function DigitInput({
  length,
  value,
  onChange,
  onComplete,
  clean = (raw) => raw.replace(/\D/g, ""),
  focusWhenEmpty,
  fieldRef,
  className,
  children,
  ...input
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  /** Turns typed or pasted text into digits. */
  clean?: (raw: string) => string;
  /** Take focus on arrival, and again when the value is cleared (a wrong code). */
  focusWhenEmpty?: boolean;
  /** To move focus here from the field before. */
  fieldRef?: React.RefObject<HTMLInputElement | null>;
  children: (cells: DigitCell[], focused: boolean) => React.ReactNode;
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "children" | "ref">) {
  const own = useRef<HTMLInputElement>(null);
  const ref = fieldRef ?? own;
  const [focused, setFocused] = useState(false);
  // Autofill can fire several change events before a render, when `value` is
  // still the old one; without this a code could be submitted twice.
  const previous = useRef(value);
  useEffect(() => {
    previous.current = value;
  }, [value]);

  const { disabled } = input;
  useEffect(() => {
    if (focusWhenEmpty && !disabled && !value) ref.current?.focus();
  }, [focusWhenEmpty, disabled, value, ref]);

  // The digits are drawn from the left, so the caret always belongs at the end.
  const caretToEnd = (el: HTMLInputElement) => {
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
  };

  return (
    <div className={cn("relative", className)}>
      <input
        {...input}
        ref={ref}
        value={value}
        inputMode="numeric"
        onChange={(e) => {
          const next = clean(e.target.value).slice(0, length);
          const before = previous.current;
          previous.current = next;
          onChange(next);
          if (next.length === length && before.length < length) onComplete?.(next);
        }}
        onSelect={(e) => caretToEnd(e.currentTarget)}
        onFocus={(e) => {
          setFocused(true);
          caretToEnd(e.currentTarget);
        }}
        onBlur={() => setFocused(false)}
        // Transparent text as well as opacity: iOS draws its selection handles above the page.
        className="absolute inset-0 z-10 w-full bg-transparent text-transparent caret-transparent opacity-0 [-webkit-touch-callout:none]"
      />
      <div aria-hidden>
        {children(
          Array.from({ length }, (_, index) => ({
            index,
            char: value[index],
            active: focused && !disabled && index === Math.min(value.length, length - 1),
          })),
          focused,
        )}
      </div>
    </div>
  );
}
