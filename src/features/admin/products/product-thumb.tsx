import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A product's first picture, or an empty frame of the same size. Decorative: its name is always next to it. */
export function ProductThumb({ url, className }: { url: string | null; className?: string }) {
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <ImageIcon className="size-4" aria-hidden />
      )}
    </span>
  );
}
