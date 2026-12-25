"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/features/admin/ui/button";

export default function AdminError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 rounded-lg bg-card p-8 text-center">
      <TriangleAlert className="size-10 text-danger" aria-hidden />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Энэ хуудсыг ачаалж чадсангүй</h1>
        <p className="max-w-sm text-pretty text-sm text-muted-foreground">
          Өгөгдөл татахад алдаа гарлаа. Дахин оролдоод үзнэ үү. Давтагдвал доорх кодыг хөгжүүлэгчид хамт хэлээрэй.
        </p>
      </div>
      {error.digest ? <p className="font-mono text-xs text-muted-foreground">Алдааны код: {error.digest}</p> : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => unstable_retry()}>Дахин оролдох</Button>
        <Button variant="secondary" asChild>
          <Link href="/admin">Хяналтын самбар руу</Link>
        </Button>
      </div>
    </div>
  );
}
