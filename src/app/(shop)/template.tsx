"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** False once the first page of this document has mounted; never flips on the server. */
let firstPage = true;

/**
 * Soft entrance on shop navigations (a template remounts per route). The first
 * page of a visit does not animate, so its content paints without waiting for
 * JS. Opacity only: a transform here would unpin the `fixed` buy bars inside.
 */
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  const [animate] = useState(() => !firstPage);
  useEffect(() => {
    firstPage = false;
  }, []);
  return <div className={cn("flex flex-1 flex-col", animate && "animate-page-in")}>{children}</div>;
}
