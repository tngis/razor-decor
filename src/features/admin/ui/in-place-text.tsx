"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Text written right where it stands in a preview. The words themselves give
 * the place its size, and the field lies over them, so a line breaks where the
 * shop breaks it. Enter ends a one-paragraph text, Esc takes back what was typed.
 *
 * Below `md` it is plain text: the words are too small to tap there. Give them
 * a field of their own under the preview.
 */
export function InPlaceText({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  paragraphs = false,
  nowrap = false,
  invalid,
  onEditing,
  onLines,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** «+ Тайлбар нэмэх»: stands faintly in the place of an empty text. */
  placeholder: string;
  maxLength: number;
  /** Line breaks are kept. */
  paragraphs?: boolean;
  /** One line however long, like the words on a button. */
  nowrap?: boolean;
  invalid?: boolean;
  onEditing?: (editing: boolean) => void;
  /** How many lines the text takes. Pass a function that does not change. */
  onLines?: (lines: number) => void;
}) {
  const words = useRef<HTMLSpanElement>(null);
  const before = useRef(value);

  useEffect(() => {
    const el = words.current;
    if (!el || !onLines) return;
    const watch = new ResizeObserver(() => onLines(Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight))));
    watch.observe(el);
    return () => watch.disconnect();
  }, [onLines]);

  const wrap = nowrap ? "whitespace-pre" : "whitespace-pre-wrap text-wrap wrap-break-word";
  return (
    <span className="relative block">
      <span ref={words} aria-hidden className={cn("block md:invisible", wrap, !value && "opacity-55")}>
        {value || placeholder}
        {/* An empty last line is a line too. */}
        {"\u200b"}
      </span>
      <textarea
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        spellCheck={false}
        rows={1}
        onFocus={() => {
          before.current = value;
          onEditing?.(true);
        }}
        onBlur={() => onEditing?.(false)}
        onChange={(e) => onChange(paragraphs ? e.target.value : e.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") onChange(before.current);
          else if (e.key !== "Enter" || paragraphs) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        className={cn(
          "absolute inset-0 size-full resize-none overflow-hidden rounded-[2px] bg-transparent p-0 text-inherit outline-offset-4 [font:inherit] [letter-spacing:inherit] placeholder:text-inherit placeholder:opacity-55 max-md:hidden",
          "hover:outline-1 hover:outline-foreground focus:outline-2 focus:outline-foreground aria-invalid:not-focus:outline-2 aria-invalid:not-focus:outline-danger",
          wrap,
        )}
      />
    </span>
  );
}
