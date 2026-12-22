import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Container } from "@/components/ui/misc";
import { canAccessOrder } from "@/features/orders/access";
import { getOrderView } from "@/features/orders/queries";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { formatMNT } from "@/lib/format";

export const metadata: Metadata = { title: "Захиалга баталгаажлаа", robots: { index: false } };

export default async function SuccessPage({ params, searchParams }: PageProps<"/order/[id]/success">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!isSupabaseConfigured || !(await canAccessOrder(id, t))) notFound();
  const [order, user] = await Promise.all([getOrderView(id), getCurrentUser()]);
  if (!order) notFound();
  const paid = order.status !== "pending_payment" && order.status !== "cancelled";

  return (
    <Container className="flex max-w-xl flex-col items-center gap-6 py-14 text-center">
      <CheckCircle2 className="size-16" strokeWidth={1.5} aria-hidden />
      <h1 className="text-[34px] font-bold">{paid ? "Захиалга баталгаажлаа" : "Захиалга үүслээ"}</h1>
      <p className="text-muted-foreground">
        Захиалгын дугаар <strong className="text-foreground">{order.number}</strong> <CopyButton value={order.number} label="Захиалгын дугаар" className="ml-1" />. {paid ? "Бэлтгэж эхлэхэд SMS-ээр мэдэгдэнэ." : "Төлбөр төлөгдсөний дараа бэлтгэж эхэлнэ."}
      </p>
      <dl className="w-full rounded bg-muted p-5 text-left text-[15px]">
        <div className="flex justify-between"><dt>Нийт</dt><dd className="font-semibold">{formatMNT(order.total)}</dd></div>
        <div className="flex justify-between"><dt>Бараа</dt><dd>{order.items.reduce((s, i) => s + i.quantity, 0)} ширхэг</dd></div>
        {order.pointsEarned ? <div className="flex justify-between"><dt>Цуглуулсан оноо</dt><dd>+{order.pointsEarned}</dd></div> : null}
      </dl>
      {!user ? (
        <div className="w-full rounded border-2 border-foreground p-5 text-left">
          <p className="font-semibold">Бүртгүүлж {Math.floor(order.subtotal * 0.01)} оноогоо аваарай</p>
          <p className="mt-1 text-sm text-muted-foreground">Ижил утасны дугаараар бүртгүүлбэл энэ захиалга таны бүртгэлд холбогдоно.</p>
          <Button asChild className="mt-4">
            <Link href="/register?next=/account">Бүртгүүлэх</Link>
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="lg" asChild>
          <Link href={user ? `/account/orders/${order.id}` : `/track/${order.id}?t=${t}`}>Захиалга хянах</Link>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link href="/products">Худалдаа үргэлжлүүлэх</Link>
        </Button>
      </div>
    </Container>
  );
}
