import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { formatPercent, getLoyaltyInfo } from "@/lib/settings";
import { formatDate, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Урамшууллын оноо", robots: { index: false } };

const REASON: Record<string, string> = {
  order_earned: "Захиалгаас цуглуулсан",
  order_redeemed: "Захиалгад ашигласан",
  order_refund: "Цуцлагдсан захиалгаас буцсан",
  review_bonus: "Үнэлгээний урамшуулал",
  adjustment: "Залруулга",
};

export default async function PointsPage() {
  const profile = await requireProfile("/account/points");
  const [supabase, loyalty] = await Promise.all([createClient(), getLoyaltyInfo()]);
  const { data: ledger } = await supabase
    .from("loyalty_ledger")
    .select("id, delta, reason, note, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-[34px] font-bold">Урамшууллын оноо</h1>
      <div className="flex flex-col gap-1 rounded bg-inverse p-6 text-inverse-foreground">
        <span className="text-sm text-inverse-muted">Үлдэгдэл</span>
        <span className="font-display text-5xl font-bold">{profile.pointsBalance.toLocaleString("mn-MN")}</span>
        <span className="text-sm text-inverse-muted">= {formatMNT(profile.pointsBalance)}</span>
      </div>
      <section className="rounded bg-muted p-5 text-[15px] leading-relaxed">
        <h2 className="mb-2 text-xl font-semibold">Оноо хэрхэн цуглуулах вэ</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Төлөгдсөн захиалгын барааны дүнгийн {formatPercent(loyalty.earnRate)}%-ийг оноогоор авна.</li>
          <li>1 оноо = 1₮. Дараагийн захиалгын checkout дээр дүнгээс хасуулна.</li>
          <li>Захиалга цуцлагдвал ашигласан оноо тань буцаж орно.</li>
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Түүх</h2>
        {ledger?.length ? (
          <ul className="divide-y rounded border">
            {ledger.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-4 p-4 text-[15px]">
                <div className="flex flex-col">
                  <span>{REASON[l.reason] ?? l.reason}</span>
                  <span className="text-[13px] text-muted-foreground">{formatDate(l.created_at)}{l.note ? ` · ${l.note}` : ""}</span>
                </div>
                <span className={l.delta > 0 ? "font-semibold text-success" : "font-semibold"}>{l.delta > 0 ? `+${l.delta}` : l.delta}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Одоогоор түүх алга.</p>
        )}
      </section>
    </div>
  );
}
