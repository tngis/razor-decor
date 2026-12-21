import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`font-display text-[22px] font-bold tracking-[0.06em] sm:text-2xl ${className}`}>
      RAZOR DECOR
    </Link>
  );
}
