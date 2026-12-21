"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { quoteShipping, type ShippingSettings } from "@/lib/geo/zone";
import type { ShipAddress } from "../address";
import { AddressFields, EMPTY_ADDRESS, validateAddress, type AddressErrors } from "./address-fields";

/** Add / edit an address (checkout and the address book share it). */
export function AddressDialog({
  open,
  onOpenChange,
  initial,
  title,
  submitLabel = "Хадгалах",
  shipping,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: ShipAddress | null;
  title: string;
  submitLabel?: string;
  shipping?: ShippingSettings;
  onSubmit: (address: ShipAddress) => void | Promise<void>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {open ? (
        <SheetContent side="center" title={title}>
          <DialogBody initial={initial ?? EMPTY_ADDRESS} submitLabel={submitLabel} shipping={shipping} onCancel={() => onOpenChange(false)} onSubmit={onSubmit} />
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

function DialogBody({
  initial,
  submitLabel,
  shipping,
  onCancel,
  onSubmit,
}: {
  initial: ShipAddress;
  submitLabel: string;
  shipping?: ShippingSettings;
  onCancel: () => void;
  onSubmit: (address: ShipAddress) => void | Promise<void>;
}) {
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [busy, setBusy] = useState(false);
  const quote = shipping ? quoteShipping(shipping, value) : null;
  const remote = !!quote?.ok && quote.remote;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // The sheet is portalled, but React still bubbles the submit to the checkout <form> around it.
    e.stopPropagation();
    const errs = validateAddress(value, remote);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await onSubmit({ ...value, detail: remote ? "" : value.detail.trim() });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 overflow-y-auto p-5" noValidate>
      <AddressFields value={value} onChange={setValue} errors={errors} remote={remote} idPrefix="dlg" />
      {remote ? <p className="rounded bg-muted p-3 text-sm">Орон нутгийн хаяг: ачааг таны заасан унаанд тавьж өгнө. Унаа явах газраа захиалга дээр бичнэ.</p> : null}
      {quote && !quote.ok && quote.reason === "undeliverable" ? (
        <p className="rounded bg-danger/10 p-3 text-sm text-danger">Уучлаарай, энэ хаяг руу хүргэлт хийдэггүй.</p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Болих
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Түр хүлээнэ үү…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
