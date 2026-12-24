import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { LiquidMetalProvider } from "@/components/liquid-metal/liquid-metal";

/** Sign-in and registration: no shop header or cart. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <LiquidMetalProvider>
      <div className="relative isolate flex min-h-svh flex-1 flex-col items-center justify-center bg-muted dark:bg-background dark:bg-[radial-gradient(80%_60%_at_50%_0%,#232321,transparent)] px-4 py-16 sm:py-20 text-foreground in-data-keyboard:justify-start in-data-keyboard:pb-[45svh]">
        <Link
          href="/"
          className="absolute left-4 top-4 z-10 inline-flex h-11 items-center gap-2 rounded-full bg-background dark:bg-muted px-4 text-sm font-medium text-subtle-foreground transition-colors hover:text-foreground sm:left-6 sm:top-6"
        >
          <ArrowLeft className="size-4" aria-hidden /> Дэлгүүр
        </Link>
        <div className="relative mb-7 animate-rise text-center">
          <Logo className="text-[28px]! sm:text-[32px]!" />
        </div>
        <main className="relative w-full max-w-sm animate-rise rounded-2xl bg-background p-6 shadow-[inset_0_0_0_1px_var(--border),0_20px_60px_rgba(0,0,0,0.07)] dark:bg-[#171716] dark:shadow-[inset_0_0_0_1px_var(--border),0_30px_80px_rgba(0,0,0,0.6)] [animation-delay:80ms] sm:p-8">
          {children}
        </main>
      </div>
    </LiquidMetalProvider>
  );
}
