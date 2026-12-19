"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteHeroSlide, moveHeroSlide, setHeroSlideActive } from "./actions";

export function HeroRowActions({ id, isActive, isFirst, isLast }: { id: string; isActive: boolean; isFirst: boolean; isLast: boolean }) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true } | { error: string }>, done?: string) =>
    start(async () => {
      const r = await fn();
      if ("error" in r) toast.error(r.error);
      else if (done) toast.success(done);
    });

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" aria-label="Дээш" disabled={pending || isFirst} onClick={() => run(() => moveHeroSlide(id, "up"))}>
        <ArrowUp />
      </Button>
      <Button variant="ghost" size="sm" aria-label="Доош" disabled={pending || isLast} onClick={() => run(() => moveHeroSlide(id, "down"))}>
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={isActive ? "Нуух" : "Идэвхжүүлэх"}
        title={isActive ? "Нуух" : "Идэвхжүүлэх"}
        disabled={pending}
        onClick={() => run(() => setHeroSlideActive(id, !isActive))}
      >
        {isActive ? <EyeOff /> : <Eye />}
      </Button>
      <Button variant="ghost" size="sm" aria-label="Засах" asChild>
        <Link href={`/admin/hero/${id}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label="Устгах"
        disabled={pending}
        onClick={() => {
          if (confirm("Энэ слайдыг устгах уу?")) run(() => deleteHeroSlide(id), "Устгалаа");
        }}
      >
        <Trash2 className="text-danger" />
      </Button>
    </div>
  );
}
