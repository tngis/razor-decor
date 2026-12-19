"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <h1 className="text-3xl font-semibold">Алдаа гарлаа</h1>
      <p className="max-w-md text-muted-foreground">Түр зуурын алдаа гарлаа. Дахин оролдоно уу.</p>
      <div className="flex gap-3">
        <Button onClick={reset}>Дахин оролдох</Button>
        <Button variant="outline" asChild>
          <Link href="/">Нүүр хуудас</Link>
        </Button>
      </div>
    </main>
  );
}
