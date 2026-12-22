"use client";

import { ErrorContent } from "@/components/layout/error-content";

export default function ErrorPage({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col">
      <ErrorContent error={error} retry={unstable_retry} />
    </main>
  );
}
