import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`font-display text-lg font-bold leading-tight tracking-[0.06em] min-[400px]:text-[22px] sm:text-2xl ${className}`}>
      RAZOR DECOR
    </Link>
  );
}
