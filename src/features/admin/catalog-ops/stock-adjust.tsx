"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { adjustStock } from "./actions";

export function StockAdjust({ variantId, sku, stock, reserved }: { variantId: string; sku: string; stock: number; reserved: number }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"delta" | "set">("delta");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");

  const n = Number(value);
  const valid = value.trim() !== "" && Number.isInteger(n);
  const next = valid ? (mode === "set" ? n : stock + n) : null;
  const invalidNext = next !== null && (next < reserved || next === stock);

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Үлдэгдэл засах
      </Button>
    );
  }

  return (
    <form
      className="flex w-72 flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await adjustStock({ variantId, mode, value: n, note, expectedStock: stock });
          if ("error" in r) toast.error(r.error);
          else {
            toast.success(`${sku}: ${r.message ?? "Хадгаллаа"}`);
            setOpen(false);
            setValue("");
            setNote("");
          }
        });
      }}
    >
      <div className="flex gap-2">
        <Select aria-label="Төрөл" value={mode} onChange={(e) => setMode(e.target.value as "delta" | "set")} className="h-9 w-32 text-sm">
          <option value="delta">+ / − тоо</option>
          <option value="set">Шинэ үлдэгдэл</option>
        </Select>
        <Input
          aria-label={mode === "set" ? "Шинэ үлдэгдэл" : "Өөрчлөлт"}
          type="number"
          inputMode="numeric"
          step={1}
          min={mode === "set" ? reserved : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={mode === "set" ? String(stock) : "+5 / -2"}
          className="h-9 text-sm"
          required
          autoFocus
        />
      </div>
      <Input aria-label="Тайлбар" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Тайлбар (заавал): тооллого, гэмтэл, татан авалт…" maxLength={500} className="h-9 text-sm" required />
      <p className={`text-xs ${invalidNext ? "text-danger" : "text-muted-foreground"}`}>
        {next === null
          ? `Одоо ${stock}, түгжигдсэн ${reserved}`
          : next < reserved
            ? `Түгжигдсэн ${reserved}-аас бага болох боломжгүй`
            : next === stock
              ? "Өөрчлөлт алга"
              : `${stock} → ${next} (боломжит ${next - reserved})`}
      </p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending || !valid || invalidNext || !note.trim()}>
          Хадгалах
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
          Болих
        </Button>
      </div>
    </form>
  );
}
