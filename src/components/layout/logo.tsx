import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`whitespace-nowrap font-display text-base font-bold leading-tight tracking-[0.02em] min-[360px]:text-lg min-[360px]:tracking-[0.06em] min-[400px]:text-[22px] sm:text-2xl ${className}`}>
      RAZOR DECOR
    </Link>
  );
}
