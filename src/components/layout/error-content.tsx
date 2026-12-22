"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const RELOAD_KEY = "rd-chunk-reload";

/** A page opened before a deploy asks for script files that no longer exist. */
const isStaleBuild = (e: Error) => e.name === "ChunkLoadError" || /loading (css )?chunk|failed to load chunk|dynamically imported module|importing a module script failed/i.test(e.message);

export function ErrorContent({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    if (!isStaleBuild(error)) return;
    // A reload fetches the new version. Once a minute at most, so a real outage cannot loop.
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) ?? 0) < 60_000) return;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <h1 className="text-3xl font-semibold">Алдаа гарлаа</h1>
      <p className="max-w-md text-muted-foreground">Түр зуурын алдаа гарлаа. Дахин оролдоно уу.</p>
      <div className="flex gap-3">
        <Button onClick={retry}>Дахин оролдох</Button>
        <Button variant="outline" asChild>
          <Link href="/">Нүүр хуудас</Link>
        </Button>
      </div>
      {error.digest ? <p className="text-xs text-muted-foreground">Код: {error.digest}</p> : null}
    </div>
  );
}
