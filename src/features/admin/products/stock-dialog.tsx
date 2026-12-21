"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { adjustStock, getStockHistory } from "@/features/admin/catalog-ops/actions";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { available, stockState, STOCK_TONE, type RowProduct, type RowVariant } from "./stock";
import { EMPTY_FILTER, filterVariants, isFiltered, VariantFilter, type VariantFilterValue } from "./variant-filter";

export type StockMode = "restock" | "correction";

/**
 * Why stock left without a sale. Free text was the alternative, but «эвдэрсэн» /
 * «гэмтсэн» typed on two days are two different rows when someone reads them
 * back (vonscent `stock-adjust-dialog`).
 */
const CORRECTION_REASONS = [
  "Өөр сувгаар зарагдсан",
  "Гэмтсэн / эвдэрсэн",
  "Дээж, сурталчилгаанд өгсөн",
  "Дахин тоолсон — зөрүү",
  "Бусад",
] as const;

const RESTOCK_NOTE = "Нөөц нөхсөн";

/**
 * Stock for one product, from its row on /admin/products.
 *
 * Two directions, never one signed field (vonscent): adding and writing off are
 * different acts, so each gets its own copy and a recorded reason. A product
 * with several variants opens on the list of all of them with their stock and
 * a filter; picking one opens the form. A single variant goes straight to it.
 */
export function StockDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: RowProduct;
}) {
  const single = product.variants.length === 1;
  // Adding is the common case; «Залруулах» is one tap away in the form.
  const [mode, setMode] = React.useState<StockMode>("restock");
  const [selectedId, setSelectedId] = React.useState<string | null>(single ? product.variants[0].id : null);
  const [filter, setFilter] = React.useState<VariantFilterValue>(EMPTY_FILTER);
  const [busy, setBusy] = React.useState(false);

  // The row re-renders with fresh numbers after a save; read the variant from it.
  const selected = product.variants.find((v) => v.id === selectedId) ?? null;

  return (
    <Sheet open={open} onOpenChange={busy ? () => {} : onOpenChange}>
      <SheetContent side="responsive" title="Үлдэгдэл засах">
        <div className="flex flex-col gap-4 p-5">
          {selected ? (
            <StockForm
              key={`${selected.id}:${mode}`}
              product={product}
              variant={selected}
              mode={mode}
              onModeChange={setMode}
              onBack={single ? undefined : () => setSelectedId(null)}
              busy={busy}
              setBusy={setBusy}
              onDone={() => (single ? onOpenChange(false) : setSelectedId(null))}
            />
          ) : (
            <VariantList
              product={product}
              filter={filter}
              onFilter={setFilter}
              onPick={(id) => {
                // Nothing to write off: open on «Нөөц нөхөх» rather than a disabled mode.
                const v = product.variants.find((x) => x.id === id);
                if (v && available(v) <= 0) setMode("restock");
                setSelectedId(id);
              }}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function VariantList({
  product,
  filter,
  onFilter,
  onPick,
}: {
  product: RowProduct;
  filter: VariantFilterValue;
  onFilter: (f: VariantFilterValue) => void;
  onPick: (id: string) => void;
}) {
  const rows = filterVariants(product.variants, filter);
  const totals = product.variants.reduce(
    (t, v) => ({ stock: t.stock + v.stock, reserved: t.reserved + v.reserved }),
    { stock: 0, reserved: 0 },
  );

  return (
    <>
      <div>
        <p className="font-semibold">{product.name}</p>
        <p className="text-sm text-muted-foreground">
          {product.variants.length} variant · Засах variant-аа сонгоно уу.
        </p>
      </div>

      <StockStats available={totals.stock - totals.reserved} reserved={totals.reserved} onHand={totals.stock} label="Нийт" />

      <VariantFilter variants={product.variants} optionNames={product.optionNames} value={filter} onChange={onFilter} />

      <ul className="flex flex-col gap-1.5" aria-label="Variant-ууд">
        {rows.map((v) => {
          const avail = available(v);
          return (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onPick(v.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-lg bg-muted/60 px-3 py-2 text-left text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{v.label}</span>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {v.sku}
                    {!v.isActive ? " · идэвхгүй" : ""}
                  </span>
                </span>
                <span className="text-right text-xs text-muted-foreground tabular-nums">
                  {v.stock} нөөц
                  {v.reserved ? <span className="block">{v.reserved} түгжигдсэн</span> : null}
                </span>
                <Badge tone={STOCK_TONE[stockState(avail)]} className="min-w-10 justify-center tabular-nums">
                  {avail}
                </Badge>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {!rows.length ? (
        <p className="rounded-lg bg-muted/40 p-4 text-center text-sm text-muted-foreground">
          Тохирох variant алга.{" "}
          {isFiltered(filter) ? (
            <button type="button" className="underline" onClick={() => onFilter(EMPTY_FILTER)}>
              Шүүлтүүр цэвэрлэх
            </button>
          ) : null}
        </p>
      ) : null}
    </>
  );
}

function StockForm({
  product,
  variant,
  mode,
  onModeChange,
  onBack,
  busy,
  setBusy,
  onDone,
}: {
  product: RowProduct;
  variant: RowVariant;
  mode: StockMode;
  onModeChange: (m: StockMode) => void;
  onBack?: () => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState<string>(CORRECTION_REASONS[0]);
  const [note, setNote] = React.useState("");
  const amountId = React.useId();
  const reasonId = React.useId();
  const noteId = React.useId();

  const isRestock = mode === "restock";
  // Reserved units belong to orders already placed; the RPC refuses to go below
  // them, so the limit is shown up front instead of arriving as a surprise.
  const removable = Math.max(0, available(variant));
  const qty = Math.max(0, Math.floor(Number(amount) || 0));
  const tooMany = !isRestock && qty > removable;
  const nextStock = isRestock ? variant.stock + qty : variant.stock - qty;
  const needsNote = !isRestock && reason === "Бусад";
  const canSubmit = qty > 0 && !tooMany && !(needsNote && !note.trim()) && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const detail = note.trim();
      const r = await adjustStock({
        variantId: variant.id,
        mode: "delta",
        value: isRestock ? qty : -qty,
        note: isRestock ? [RESTOCK_NOTE, detail].filter(Boolean).join(": ") : [reason, detail].filter(Boolean).join(": "),
      });
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(
        isRestock
          ? `${variant.label}: ${qty} нэмэгдэж, нөөц ${nextStock} боллоо.`
          : `${variant.label}: ${qty} хасагдаж, нөөц ${nextStock} боллоо.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["stock-history", variant.id] });
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-4"
    >
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="-ml-1 flex min-h-9 w-fit items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Бүх variant
        </button>
      ) : null}

      <div>
        <p className="font-semibold">{product.name}</p>
        <p className="text-sm text-muted-foreground">
          {variant.label !== "—" ? `${variant.label} · ` : ""}
          <span className="font-mono text-xs">{variant.sku}</span>
        </p>
      </div>

      {/* Same dialog, either direction: a wrong menu pick costs one tap, not a reopen. */}
      <div role="radiogroup" aria-label="Үйлдэл" className="grid grid-cols-2 gap-1.5">
        {(["restock", "correction"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            disabled={busy || (m === "correction" && removable <= 0)}
            onClick={() => onModeChange(m)}
            className={cn(
              "flex min-h-10 items-center justify-center gap-1.5 rounded-md border text-sm font-medium disabled:opacity-40",
              mode === m ? "border-transparent bg-foreground text-background" : "bg-background hover:bg-muted",
            )}
          >
            {m === "restock" ? <Plus className="size-4" /> : <Minus className="size-4" />}
            {m === "restock" ? "Нөөц нөхөх" : "Залруулах"}
          </button>
        ))}
      </div>

      <StockStats available={removable} reserved={variant.reserved} onHand={variant.stock} />

      <Field
        label={isRestock ? "Нэмэх тоо (ш)" : "Хасах тоо (ш)"}
        htmlFor={amountId}
        error={tooMany ? `Хамгийн ихдээ ${removable} хасах боломжтой — ${variant.reserved} нь захиалгад түгжигдсэн.` : undefined}
      >
        <Input
          id={amountId}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          aria-invalid={tooMany || undefined}
        />
      </Field>

      {!isRestock ? (
        <Field label="Шалтгаан" htmlFor={reasonId}>
          <Select id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)}>
            {CORRECTION_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Field label={needsNote ? "Тайлбар" : "Тайлбар (сонголтоор)"} htmlFor={noteId}>
        <Input
          id={noteId}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isRestock ? "Жишээ: нийлүүлэгчээс 12.20-нд ирсэн" : "Жишээ: тээвэрлэлтэд нугарсан"}
          maxLength={200}
        />
      </Field>

      {/* The consequence, spelled out before the click. */}
      <p className={cn("rounded-md px-3 py-2 text-sm", qty > 0 && !tooMany ? "bg-muted" : "bg-muted/40 text-muted-foreground")}>
        {qty <= 0 ? (
          isRestock ? "Хэдэн ширхэг ирснийг бичнэ үү." : "Хэдэн ширхэг хасахаа бичнэ үү."
        ) : (
          <>
            Нөөц <span className="tabular-nums">{variant.stock}</span> →{" "}
            <span className="font-medium tabular-nums">{nextStock}</span>
            {isRestock ? "." : ". Борлуулалт биш тул орлогод тооцогдохгүй, үлдэгдлийн түүхэнд бүртгэгдэнэ."}
          </>
        )}
      </p>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" disabled={busy} onClick={onBack ?? onDone}>
          Болих
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {isRestock ? <Plus /> : <Minus />}
          {busy ? "Хадгалж байна…" : isRestock ? "Нөөц нэмэх" : "Үлдэгдэл хасах"}
        </Button>
      </div>

      <StockHistory variantId={variant.id} />
    </form>
  );
}

function StockStats({ available, reserved, onHand, label = "Нөөц" }: { available: number; reserved: number; onHand: number; label?: string }) {
  return (
    <dl className="grid grid-cols-3 items-end gap-2 rounded-lg bg-muted/40 px-4 py-3">
      <div>
        <dt className="text-xs text-muted-foreground">Боломжит</dt>
        <dd
          className={cn(
            "text-2xl font-semibold tabular-nums",
            available <= 0 ? "text-danger" : stockState(available) === "low" && "text-warning",
          )}
        >
          {available}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Захиалгад түгжигдсэн</dt>
        <dd className="text-sm tabular-nums">{reserved}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm tabular-nums">{onHand}</dd>
      </div>
    </dl>
  );
}

/** What used to be the history table on the removed /admin/inventory page, per variant. */
function StockHistory({ variantId }: { variantId: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["stock-history", variantId],
    queryFn: async () => {
      const r = await getStockHistory(variantId);
      if ("error" in r) throw new Error(r.error);
      return r.rows;
    },
  });

  return (
    <section className="flex flex-col gap-2 border-t pt-4" aria-label="Үлдэгдлийн түүх">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Сүүлийн өөрчлөлтүүд</h3>
      {isPending ? (
        <p className="text-sm text-muted-foreground">Ачаалж байна…</p>
      ) : !data?.length ? (
        <p className="text-sm text-muted-foreground">Өөрчлөлт бүртгэгдээгүй.</p>
      ) : (
        <ul className="flex flex-col divide-y text-sm">
          {data.map((h) => (
            <li key={h.id} className="flex items-start gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block">{h.note}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatDateTime(h.createdAt)}
                  {h.staff ? ` · ${h.staff}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className={cn("block font-medium", h.delta > 0 ? "text-success" : "text-danger")}>
                  {h.delta > 0 ? `+${h.delta}` : h.delta}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {h.stockBefore} → {h.stockAfter}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
