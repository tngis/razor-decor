"use client";

import { ErrorContent } from "@/components/layout/error-content";

/** Inside the shop layout, so the header, search and cart keep working around a broken page. */
export default function ShopError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ErrorContent error={error} retry={unstable_retry} />;
}
