"use client";

import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { variantSale } from "@/features/sale-events/types";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/domain";
import { isValueAvailable, type Selection } from "../variants";

/** Whether a variant compatible with the other picks and this value is on a live sale. */
function isValueOnSale(product: Product, selection: Selection, optionName: string, value: string) {
  return product.variants.some(
    (v) =>
      variantSale(v) &&
      v.options[optionName] === value &&
      product.options.every((o) => o.name === optionName || !selection[o.name] || v.options[o.name] === selection[o.name]),
  );
}

export function VariantPicker({
  product,
  selection,
  onChange,
  highlightMissing,
}: {
  product: Product;
  selection: Selection;
  onChange: (name: string, value: string) => void;
  highlightMissing?: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      {product.options.map((opt) => {
        const current = selection[opt.name];
        const missing = highlightMissing && !current;
        return (
          <fieldset key={opt.name} className="flex flex-col gap-3" aria-describedby={missing ? `${opt.name}-missing` : undefined}>
            <legend className="mb-3 flex w-full flex-wrap items-baseline justify-between gap-2 text-[15px]">
              <span>
                <span className="font-semibold">{opt.name}</span>
                {current ? <span className="text-muted-foreground">: {current}</span> : null}
              </span>
              {opt.helpText ? (
                <details className="text-sm">
                  <summary className="cursor-pointer underline underline-offset-4">Хэмжээгээ хэрхэн мэдэх вэ?</summary>
                  <p className="mt-2 max-w-sm text-muted-foreground">{opt.helpText}</p>
                </details>
              ) : null}
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {opt.values.map((v) => {
                const on = current === v.value;
                const available = isValueAvailable(product, selection, opt.name, v.value);
                const onSale = isValueOnSale(product, selection, opt.name, v.value);
                if (opt.type === "color") {
                  return (
                    <button
                      key={v.value}
                      type="button"
                      onClick={() => onChange(opt.name, v.value)}
                      aria-pressed={on}
                      aria-label={`${v.value}${available ? "" : " (дууссан)"}`}
                      title={v.value}
                      className={cn(
                        "relative flex size-11 items-center justify-center rounded-full border-2",
                        on ? "border-foreground" : "border-transparent hover:border-border-strong",
                      )}
                    >
                      <span
                        className={cn("size-8 rounded-full border border-border-strong", !available && "opacity-35")}
                        style={{ background: v.swatch ?? undefined }}
                      />
                      {!available ? <span className="absolute h-0.5 w-9 rotate-45 bg-muted-foreground" aria-hidden /> : null}
                      {onSale ? (
                        <span className="absolute -right-0.5 -top-0.5 rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white" aria-hidden>
                          %
                        </span>
                      ) : null}
                    </button>
                  );
                }
                return (
                  <button
                    key={v.value}
                    type="button"
                    onClick={() => onChange(opt.name, v.value)}
                    aria-pressed={on}
                    aria-label={onSale ? `${v.value} (хямдралтай)` : undefined}
                    className={cn(
                      "relative isolate min-h-11 min-w-14 rounded border px-4 text-[15px] font-medium transition-colors",
                      on
                        ? "border-transparent btn-silver"
                        : "border-border-strong hover:border-foreground",
                      !available && !on && "text-muted-foreground line-through decoration-1",
                    )}
                  >
                    {on ? <LiquidMetal /> : null}
                    {v.value}
                    {onSale ? (
                      <span className="absolute -right-1.5 -top-1.5 rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white" aria-hidden>
                        %
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {missing ? (
              <p id={`${opt.name}-missing`} className="text-sm font-medium text-danger">
                {opt.name}-аа сонгоно уу
              </p>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}
