"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { PhoneVerify } from "@/features/auth/phone-verify";
import { cartTotals, useCart } from "@/features/cart/store";
import { useCartPriceSync } from "@/features/cart/use-price-sync";
import { useHydrated } from "@/features/cart/use-hydrated";
import { formatMNT } from "@/lib/format";
import { phoneSchema } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { DeliveryMethod } from "@/types/domain";
import type { SavedAddress } from "./queries";
import { PROVINCES } from "./schema";

const formSchema = z
  .object({
    customerName: z.string().trim().min(2, "Нэрээ оруулна уу").max(80),
    phone: phoneSchema,
    email: z.union([z.literal(""), z.email("Имэйл буруу байна")]),
    deliveryMethod: z.string().min(1, "Хүргэлтийн арга сонгоно уу"),
    province: z.string(),
    district: z.string(),
    detail: z.string(),
    addressNote: z.string().max(300),
    usePoints: z.boolean(),
    note: z.string().max(500),
    acceptTerms: z.boolean().refine((v) => v, "Нөхцөлийг зөвшөөрнө үү"),
  })
  .superRefine((v, ctx) => {
    if (v.deliveryMethod === "pickup") return;
    if (!v.province) ctx.addIssue({ code: "custom", path: ["province"], message: "Аймаг / дүүрэг сонгоно уу" });
    if (!v.district.trim()) ctx.addIssue({ code: "custom", path: ["district"], message: "Сум / хороо оруулна уу" });
    if (v.detail.trim().length < 3) ctx.addIssue({ code: "custom", path: ["detail"], message: "Дэлгэрэнгүй хаягаа оруулна уу" });
  });

type FormValues = z.input<typeof formSchema>;

const STEPS = ["Мэдээлэл", "Хүргэлт", "Төлбөр"] as const;

export function CheckoutForm({
  methods,
  addresses,
  profile,
}: {
  methods: DeliveryMethod[];
  addresses: SavedAddress[];
  profile: { name: string; phone: string; points: number } | null;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  // Refresh display prices (live sales) before the customer confirms; create_order() is authoritative.
  useCartPriceSync();
  const [guestChosen, setGuestChosen] = useState(false);
  const [step, setStep] = useState(0);
  const [phoneToken, setPhoneToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onTouched",
    defaultValues: {
      customerName: profile?.name ?? "",
      phone: profile?.phone ?? "",
      email: "",
      deliveryMethod: methods[0]?.code ?? "",
      province: defaultAddress?.province ?? "",
      district: defaultAddress?.district ?? "",
      detail: defaultAddress?.detail ?? "",
      addressNote: defaultAddress?.note ?? "",
      usePoints: false,
      note: "",
      acceptTerms: false,
    },
  });
  const { register, formState, setValue, trigger, control } = form;
  const errors = formState.errors;
  const [method, usePoints, phone] = useWatch({ control, name: ["deliveryMethod", "usePoints", "phone"] });

  if (!hydrated) return <Skeleton className="h-96" />;
  if (!items.length) {
    return (
      <EmptyState
        title="Сагс хоосон байна"
        action={
          <Button asChild>
            <Link href="/products">Бүтээгдэхүүн үзэх</Link>
          </Button>
        }
      />
    );
  }

  const { subtotal } = cartTotals(items);
  const fee = methods.find((m) => m.code === method)?.fee ?? 0;
  const points = profile && usePoints ? Math.min(profile.points, subtotal) : 0;
  const total = subtotal + fee - points;

  if (!profile && !guestChosen) {
    return (
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded border-2 border-foreground p-6">
          <h2 className="text-xl font-semibold">Утсаар нэвтрэх</h2>
          <p className="text-[15px] text-muted-foreground">Энэ захиалгаар {Math.floor(subtotal * 0.01)} оноо цуглуулж, захиалгаа хялбар хянана.</p>
          <Button asChild className="mt-auto">
            <Link href="/login?next=/checkout">Нэвтрэх</Link>
          </Button>
        </div>
        <div className="flex flex-col gap-3 rounded border p-6">
          <h2 className="text-xl font-semibold">Бүртгэлгүй үргэлжлүүлэх</h2>
          <p className="text-[15px] text-muted-foreground">Утасны дугаараа SMS кодоор баталгаажуулаад шууд захиална.</p>
          <Button variant="outline" className="mt-auto" onClick={() => setGuestChosen(true)}>
            Үргэлжлүүлэх
          </Button>
        </div>
      </div>
    );
  }

  async function next() {
    if (step === 0) {
      const ok = await trigger(["customerName", "phone", "email"]);
      if (!ok) return;
      if (!profile && !phoneToken) return toast.error("Утасны дугаараа баталгаажуулна уу");
    }
    if (step === 1 && !(await trigger(["deliveryMethod", "province", "district", "detail"]))) return;
    setStep((s) => Math.min(s + 1, 2));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(v: FormValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: v.customerName,
          phone: v.phone,
          email: v.email,
          phoneToken: phoneToken ?? undefined,
          deliveryMethod: v.deliveryMethod,
          address:
            v.deliveryMethod === "pickup"
              ? undefined
              : { province: v.province, district: v.district, detail: v.detail, note: v.addressNote || undefined },
          pointsToUse: points,
          note: v.note || undefined,
          acceptTerms: v.acceptTerms,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, customization: i.customization })),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Алдаа гарлаа");
      // The cart stays until payment succeeds, so a failed/expired payment can be retried.
      router.push(`/order/${body.orderId}/pay?t=${body.accessToken}`);
    } catch (e) {
      toast.error((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="grid gap-10 lg:grid-cols-[1fr_380px]" noValidate>
      <div className="flex flex-col gap-8">
        <ol className="flex items-center gap-2 text-sm" aria-label="Алхам">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              {i > 0 ? <span className="h-px w-6 bg-border-strong" aria-hidden /> : null}
              <button
                type="button"
                disabled={i > step}
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn("flex min-h-11 items-center gap-2 font-medium", i > step && "text-muted-foreground")}
              >
                <span className={cn("flex size-7 items-center justify-center rounded-full border text-xs", i <= step && "border-foreground bg-foreground text-background")}>
                  {i + 1}
                </span>
                {label}
              </button>
            </li>
          ))}
        </ol>

        {step === 0 ? (
          <section className="flex max-w-xl flex-col gap-5">
            <h2 className="text-2xl font-semibold">Холбоо барих мэдээлэл</h2>
            <Field label="Нэр" htmlFor="customerName" error={errors.customerName?.message}>
              <Input id="customerName" autoComplete="name" {...register("customerName")} aria-invalid={!!errors.customerName} />
            </Field>
            {profile ? (
              <Field label="Утасны дугаар" htmlFor="phone" error={errors.phone?.message}>
                <Input id="phone" type="tel" {...register("phone")} readOnly className="bg-muted" />
              </Field>
            ) : (
              <PhoneVerify
                purpose="guest_checkout"
                phone={phone}
                onPhoneChange={(p) => {
                  setValue("phone", p);
                  setPhoneToken(null);
                }}
                token={phoneToken}
                onVerified={(p, t) => {
                  setValue("phone", p, { shouldValidate: true });
                  setPhoneToken(t);
                }}
              />
            )}
            <Field label="Имэйл (заавал биш)" htmlFor="email" hint="Баримт имэйлээр авах бол" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" {...register("email")} />
            </Field>
          </section>
        ) : null}

        {step === 1 ? (
          <section className="flex max-w-xl flex-col gap-5">
            <h2 className="text-2xl font-semibold">Хүргэлт</h2>
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2 text-sm font-semibold">Хүргэлтийн арга</legend>
              {methods.map((m) => (
                <label key={m.code} className={cn("flex min-h-14 cursor-pointer items-center gap-3 rounded border px-4 py-3", method === m.code ? "border-foreground" : "border-border-strong")}>
                  <input type="radio" value={m.code} {...register("deliveryMethod")} className="size-5 accent-foreground" />
                  <span className="flex flex-1 flex-col">
                    <span className="font-medium">{m.label}</span>
                    <span className="text-[13px] text-muted-foreground">{m.eta}</span>
                  </span>
                  <span className="font-semibold">{m.fee ? formatMNT(m.fee) : "Үнэгүй"}</span>
                </label>
              ))}
            </fieldset>

            {method !== "pickup" ? (
              <>
                {addresses.length ? (
                  <Field label="Хадгалсан хаяг" htmlFor="saved">
                    <Select
                      id="saved"
                      defaultValue={defaultAddress?.id}
                      onChange={(e) => {
                        const a = addresses.find((x) => x.id === e.target.value);
                        if (!a) return;
                        setValue("province", a.province);
                        setValue("district", a.district);
                        setValue("detail", a.detail);
                        setValue("addressNote", a.note ?? "");
                      }}
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label ?? `${a.province}, ${a.district}`}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : null}
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Аймаг / дүүрэг" htmlFor="province" error={errors.province?.message}>
                    <Select id="province" {...register("province")} aria-invalid={!!errors.province}>
                      <option value="">Сонгох</option>
                      {PROVINCES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Сум / хороо" htmlFor="district" error={errors.district?.message}>
                    <Input id="district" {...register("district")} aria-invalid={!!errors.district} />
                  </Field>
                </div>
                <Field label="Дэлгэрэнгүй хаяг" htmlFor="detail" hint="Байр, орц, давхар, тоот" error={errors.detail?.message}>
                  <Input id="detail" autoComplete="street-address" {...register("detail")} aria-invalid={!!errors.detail} />
                </Field>
                <Field label="Нэмэлт тайлбар (заавал биш)" htmlFor="addressNote">
                  <Input id="addressNote" {...register("addressNote")} />
                </Field>
              </>
            ) : (
              <p className="rounded bg-muted p-4 text-[15px]">Захиалга бэлэн болмогц SMS-ээр мэдэгдэнэ. Үйлдвэрийн хаяг, ажлын цагийг “Холбоо барих” хэсгээс харна уу.</p>
            )}
          </section>
        ) : null}

        {step === 2 ? (
          <section className="flex max-w-xl flex-col gap-5">
            <h2 className="text-2xl font-semibold">Төлбөр</h2>
            {profile && profile.points > 0 ? (
              <label className="flex cursor-pointer items-center gap-3 rounded border border-border-strong p-4">
                <input type="checkbox" {...register("usePoints")} className="size-5 accent-foreground" />
                <span className="flex-1">
                  <span className="font-medium">Оноо ашиглах</span>
                  <span className="block text-[13px] text-muted-foreground">Үлдэгдэл {profile.points} оноо = {formatMNT(profile.points)}</span>
                </span>
                {usePoints ? <span className="font-semibold">−{formatMNT(points)}</span> : null}
              </label>
            ) : null}
            <Field label="Захиалгын тэмдэглэл (заавал биш)" htmlFor="note">
              <Textarea id="note" rows={3} {...register("note")} />
            </Field>
            <div className="flex items-center gap-3 rounded border border-border-strong p-4">
              <span className="rounded bg-foreground px-2 py-1 text-xs font-bold text-background">QPay</span>
              <span className="text-[15px]">QPay болон банкны апп-аар төлнө</span>
            </div>
            <label className="flex gap-3 text-sm">
              <input type="checkbox" {...register("acceptTerms")} className="mt-0.5 size-5 accent-foreground" aria-invalid={!!errors.acceptTerms} />
              <span>
                <Link href="/terms" target="_blank" className="underline">Үйлчилгээний нөхцөл</Link>, хүргэлт ба{" "}
                <Link href="/help#returns" target="_blank" className="underline">буцаалтын нөхцөлийг</Link> зөвшөөрч байна
              </span>
            </label>
            {errors.acceptTerms ? <p className="text-sm text-danger">{errors.acceptTerms.message}</p> : null}
          </section>
        ) : null}

        <div className="flex max-w-xl gap-3">
          {step > 0 ? (
            <Button type="button" variant="outline" size="lg" onClick={() => setStep((s) => s - 1)}>
              Буцах
            </Button>
          ) : null}
          {step < 2 ? (
            <Button type="button" size="lg" className="flex-1" onClick={next}>
              Үргэлжлүүлэх
            </Button>
          ) : (
            <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
              {submitting ? "Түр хүлээнэ үү…" : `QPay-ээр төлөх · ${formatMNT(total)}`}
            </Button>
          )}
        </div>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded bg-muted p-6 lg:sticky lg:top-24">
        <h2 className="text-xl font-semibold">Захиалгын хураангуй</h2>
        <ul className="flex flex-col gap-3 text-sm">
          {items.map((i) => (
            <li key={i.key} className="flex justify-between gap-3">
              <span>
                {i.name} × {i.quantity}
                <span className="block text-muted-foreground">{i.variantLabel}</span>
                {i.customization ? <span className="block text-muted-foreground">“{i.customization.mainText}”</span> : null}
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={i.originalUnitPrice ? "font-medium text-danger" : "font-medium"}>{formatMNT(i.unitPrice * i.quantity)}</span>
                {i.originalUnitPrice && i.originalUnitPrice > i.unitPrice ? (
                  <s className="text-[12px] text-muted-foreground">{formatMNT(i.originalUnitPrice * i.quantity)}</s>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-2 border-t border-border-strong pt-4 text-[15px]">
          <div className="flex justify-between">
            <dt>Дэд дүн</dt>
            <dd>{formatMNT(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Хүргэлт</dt>
            <dd>{fee ? formatMNT(fee) : "Үнэгүй"}</dd>
          </div>
          {points ? (
            <div className="flex justify-between">
              <dt>Оноо</dt>
              <dd>−{formatMNT(points)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-lg font-bold">
            <dt>Нийт</dt>
            <dd>{formatMNT(total)}</dd>
          </div>
        </dl>
        <p className="text-[13px] text-muted-foreground">Эцсийн үнийг захиалга үүсэх үед дахин шалгана.</p>
      </aside>
    </form>
  );
}
