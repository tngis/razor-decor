"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { setMarketingOptIn } from "./actions";

export function MarketingToggle({ optIn }: { optIn: boolean }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useOptimistic(optIn);

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <h2 className="text-xl font-semibold">Мэдэгдлийн тохиргоо</h2>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span id="marketing-label" className="font-semibold">Урамшуулал, хямдралын SMS</span>
          <p id="marketing-desc" className="text-sm text-muted-foreground">
            Шинэ бүтээгдэхүүн, хямдрал, урамшууллын мэдээг SMS-ээр авах.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value}
          aria-labelledby="marketing-label"
          aria-describedby="marketing-desc marketing-note"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const next = !value;
              setValue(next);
              const r = await setMarketingOptIn({ optIn: next });
              if ("error" in r) toast.error(r.error);
              else toast.success(next ? "Урамшууллын SMS идэвхжлээ" : "Урамшууллын SMS зогслоо");
            })
          }
          className={cn(
            "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-60",
            value ? "bg-foreground" : "bg-border-strong",
          )}
        >
          <span className={cn("inline-block size-5 rounded-full bg-background shadow transition-transform", value ? "translate-x-6" : "translate-x-1")} />
        </button>
      </div>
      <p id="marketing-note" className="rounded bg-muted p-3 text-[13px] text-muted-foreground">
        Анхаар: энэ тохиргоог унтраасан ч нэвтрэх баталгаажуулах код (OTP), захиалгын төлөв, төлбөр, хүргэлтийн
        мэдэгдэл зэрэг үйлчилгээний SMS танд үргэлжлэн ирнэ.
      </p>
    </section>
  );
}
