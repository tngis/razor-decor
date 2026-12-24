import Link from "next/link";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { cn } from "@/lib/utils";

/** The name in liquid steel. Real text underneath: it is read out, can be selected, and shows until the metal is ready. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("relative isolate inline-block transition-colors duration-500 has-[>.liquid[data-live]]:text-transparent", className)}>
      RAZOR DECOR
      <LiquidMetal kind="text" />
    </span>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`whitespace-nowrap font-display text-base font-bold leading-tight tracking-[0.02em] min-[360px]:text-lg min-[360px]:tracking-[0.06em] min-[400px]:text-[22px] sm:text-2xl ${className}`}>
      <Wordmark />
    </Link>
  );
}
