"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteFaqItem, moveFaqCategory, moveFaqItem, setFaqItemActive } from "../actions";

type Run = (fn: () => Promise<{ ok: true } | { error: string }>, done?: string) => void;

function useRun(): [boolean, Run] {
  const [pending, start] = useTransition();
  const run: Run = (fn, done) =>
    start(async () => {
      const r = await fn();
      if ("error" in r) toast.error(r.error);
      else if (done) toast.success(done);
    });
  return [pending, run];
}

export function FaqRowActions({ id, isActive, isFirst, isLast }: { id: string; isActive: boolean; isFirst: boolean; isLast: boolean }) {
  const [pending, run] = useRun();
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" aria-label="Дээш" disabled={pending || isFirst} onClick={() => run(() => moveFaqItem(id, "up"))}>
        <ArrowUp />
      </Button>
      <Button variant="ghost" size="sm" aria-label="Доош" disabled={pending || isLast} onClick={() => run(() => moveFaqItem(id, "down"))}>
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={isActive ? "Нуух" : "Идэвхжүүлэх"}
        title={isActive ? "Нуух" : "Идэвхжүүлэх"}
        disabled={pending}
        onClick={() => run(() => setFaqItemActive(id, !isActive))}
      >
        {isActive ? <EyeOff /> : <Eye />}
      </Button>
      <Button variant="ghost" size="sm" aria-label="Засах" asChild>
        <Link href={`/admin/faq/${id}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label="Устгах"
        disabled={pending}
        onClick={() => {
          if (confirm("Энэ асуултыг устгах уу?")) run(() => deleteFaqItem(id), "Устгалаа");
        }}
      >
        <Trash2 className="text-danger" />
      </Button>
    </div>
  );
}

export function FaqCategoryActions({ category, isFirst, isLast }: { category: string; isFirst: boolean; isLast: boolean }) {
  const [pending, run] = useRun();
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" aria-label="Бүлгийг дээш" title="Бүлгийг дээш" disabled={pending || isFirst} onClick={() => run(() => moveFaqCategory(category, "up"))}>
        <ArrowUp />
      </Button>
      <Button variant="ghost" size="sm" aria-label="Бүлгийг доош" title="Бүлгийг доош" disabled={pending || isLast} onClick={() => run(() => moveFaqCategory(category, "down"))}>
        <ArrowDown />
      </Button>
    </div>
  );
}
