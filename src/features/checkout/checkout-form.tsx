"use client";

import { Check, MapPin, Plus, Store, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { PhoneVerify } from "@/features/auth/phone-verify";
import { cartTotals, useCart, useCheckoutItems } from "@/features/cart/store";
import { QuantityInput } from "@/components/ui/quantity";
import { refreshCartPrices, useCartPriceSync } from "@/features/cart/use-price-sync";
import { useHydrated } from "@/features/cart/use-hydrated";
import { DELIVERY_BLACKOUT_LABEL, deliveryDayOptions, formatDeliveryDay } from "@/lib/delivery";
import { formatMNT } from "@/lib/format";
import { quoteShipping } from "@/lib/geo/zone";
import { MN_PHONE_RE, normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { addressTitle, type ShipAddress } from "./address";
import { AddressDialog } from "./components/address-dialog";
import { AddressFields, EMPTY_ADDRESS, validateAddress, type AddressErrors } from "./components/address-fields";
import { readCheckoutDraft, saveCheckoutDraft } from "./draft";
import type { DeliveryConfig, SavedAddress } from "./queries";

type Profile = { name: string; phone: string; points: number } | null;
type Errors = Partial<Record<"address" | "deliverOn" | "note" | "customerName" | "phone" | "email", string>> & { addr?: AddressErrors };

const toShip = (a: SavedAddress): ShipAddress => ({ city: a.city, district: a.district, khoroo: a.khoroo, detail: a.detail });

type Props = {
  config: DeliveryConfig;
  addresses: SavedAddress[];
  profile: Profile;
  storePhone: string;
};

/** The cart and the draft live in the browser, so the form itself is never rendered on the server. */
export function CheckoutForm(props: Props) {
  return useHydrated() ? <Form {...props} /> : <CheckoutSkeleton />;
}

function Form({ config, addresses, profile, storePhone }: Props) {
  const router = useRouter();
  // Back from the payment page, from signing in, or after a reload (see draft.ts).
  const [restored] = useState(readCheckoutDraft);
  // Buy-now line alone when active, otherwise the checked cart lines (Vonscent).
  const { items, buyNow } = useCheckoutItems();
  const markOrdered = useCart((s) => s.markOrdered);
  const setBuyNowQuantity = useCart((s) => s.setBuyNowQuantity);
  useCartPriceSync();

  const { shipping, blackout } = config;
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [method, setMethod] = useState<"delivery" | "pickup">(restored?.method === "pickup" && shipping.pickup.enabled ? "pickup" : "delivery");
  // Saved address id, or "new" (typed in the form / the dialog).
  const [choice, setChoice] = useState<string>(() => {
    if (restored && addresses.some((a) => a.id === restored.choice)) return restored.choice;
    if (restored?.address.district) return "new";
    return defaultAddress?.id ?? "new";
  });
  const [draft, setDraft] = useState<ShipAddress>(restored?.address ?? EMPTY_ADDRESS);
  const [dialog, setDialog] = useState(false);
  const [deliverOn, setDeliverOn] = useState(restored?.deliverOn ?? "");
  const [note, setNote] = useState(restored?.note ?? "");
  const [customerName, setCustomerName] = useState(restored?.customerName || (profile?.name ?? defaultAddress?.recipientName ?? ""));
  const [phone, setPhone] = useState(restored?.phone || (profile?.phone ?? defaultAddress?.phone ?? ""));
  const [email, setEmail] = useState(restored?.email ?? "");
  const [editContact, setEditContact] = useState(!(profile?.name && profile.phone));
  const [phoneToken, setPhoneToken] = useState<string | null>(restored?.phoneToken ?? null);
  const [usePoints, setUsePoints] = useState(false);
  const [saveAddress, setSaveAddress] = useState(restored?.saveAddress ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  // Server said the total moved: remember it with the total we showed, so any later change drops it.
  const [changed, setChanged] = useState<{ server: number; base: number } | null>(null);
  // One id per checkout attempt: a retried submit can never create a second order.
  const requestId = useRef<string>(crypto.randomUUID());
  // State updates land a render later; a fast second press must not get through.
  const sending = useRef(false);

  useEffect(() => {
    saveCheckoutDraft({ method, choice, address: draft, deliverOn, note, customerName, phone, phoneToken, email, saveAddress });
  }, [method, choice, draft, deliverOn, note, customerName, phone, phoneToken, email, saveAddress]);

  const saved = addresses.find((a) => a.id === choice);
  const address: ShipAddress | null = method === "pickup" ? null : saved ? toShip(saved) : draft;
  const quote = address ? quoteShipping(shipping, address) : null;
  const remote = !!quote?.ok && quote.remote;
  const undeliverable = !!quote && !quote.ok && quote.reason === "undeliverable";
  const fee = method === "delivery" && quote?.ok ? quote.fee : 0;

  const leadDays = Math.max(0, ...items.map((i) => i.leadDays ?? 0));
  const days = useMemo(() => deliveryDayOptions(leadDays), [leadDays]);
  const blocked = useMemo(() => new Set(blackout), [blackout]);
  const allBlocked = days.every((d) => blocked.has(d));
  // A day that left the window (lead time grew, admin blocked it) is dropped.
  const day = deliverOn && days.includes(deliverOn) && !blocked.has(deliverOn) ? deliverOn : "";

  if (!items.length) {
    return (
      <EmptyState
        title="Захиалах бараа алга"
        description="Сагснаасаа захиалах бараагаа сонгоно уу."
        action={
          <Button asChild>
            <Link href="/cart">Сагс руу буцах</Link>
          </Button>
        }
      />
    );
  }

  const { subtotal, count } = cartTotals(items);
  const points = profile && usePoints ? Math.min(profile.points, subtotal) : 0;
  const addressKnown = method === "pickup" || !!quote?.ok;
  const total = subtotal + fee - points;
  const newTotal = changed && changed.base === total ? changed.server : null;

  function validate(): Errors {
    const e: Errors = {};
    if (method === "delivery") {
      if (!address) e.address = "Хүргэлтийн хаягаа оруулна уу";
      else {
        const addr = validateAddress(address, remote);
        if (Object.keys(addr).length) {
          e.addr = addr;
          e.address = "Хаягаа бүрэн оруулна уу";
        }
      }
      if (!day) e.deliverOn = "Хүргүүлэх өдөр сонгоно уу.";
      if (remote && !note.trim()) e.note = "Ачаа очих унаа, буудлын нэрийг бичнэ үү.";
    }
    if (customerName.trim().length < 2) e.customerName = "Нэрээ оруулна уу";
    if (!MN_PHONE_RE.test(normalizePhone(phone))) e.phone = "8 оронтой утасны дугаар оруулна уу";
    if (email && !/^\S+@\S+\.\S+$/.test(email)) e.email = "Имэйл хаяг буруу байна";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (undeliverable || sending.current) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      if (e.customerName || e.phone || e.email) setEditContact(true);
      showSection(e.address || e.deliverOn || e.note ? "address" : "contact");
      return;
    }
    if (!profile && !phoneToken) {
      setErrors({ phone: "Утасны дугаараа SMS кодоор баталгаажуулна уу" });
      showSection("contact");
      return;
    }
    sending.current = true;
    setSubmitting(true);
    const payload = {
      customerName: customerName.trim(),
      phone,
      email,
      phoneToken: phoneToken ?? undefined,
      deliveryMethod: method,
      address: address ?? undefined,
      deliverOn: method === "delivery" ? day : undefined,
      pointsToUse: points,
      note: note.trim() || undefined,
      saveAddress: !!profile && !saved && saveAddress,
      expectedTotal: newTotal ?? total,
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, customization: i.customization })),
    };
    // Nothing changed since the order waiting for payment: same request id -> same order.
    const signature = JSON.stringify({ ...payload, phoneToken: undefined, saveAddress: undefined });
    const pending = useCart.getState().pending;
    const reuse = pending?.requestId && pending.signature === signature ? pending.requestId : null;
    const send = (id: string) =>
      fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, requestId: id }) });
    try {
      let id = reuse ?? requestId.current;
      let res = await send(id);
      let body = await res.json().catch(() => ({}));
      if (!res.ok && body.code === "REQUEST_USED") {
        // The earlier order expired or was paid: this is a new order.
        id = crypto.randomUUID();
        res = await send(id);
        body = await res.json().catch(() => ({}));
      }
      if (!res.ok) {
        handleError(body);
        sending.current = false;
        setSubmitting(false);
        return;
      }
      markOrdered({ orderId: body.orderId, keys: items.map((i) => i.key), buyNow: buyNow || undefined, requestId: id, signature, accessToken: body.accessToken });
      requestId.current = crypto.randomUUID();
      router.push(`/order/${body.orderId}/pay?t=${body.accessToken}`);
    } catch {
      toast.error("Сүлжээнд холбогдож чадсангүй. Захиалга үүссэн эсэхийг «Захиалга шалгах» хэсгээс харна уу.");
      sending.current = false;
      setSubmitting(false);
    }
  }

  function handleError(body: { code?: string; error?: string; total?: number }) {
    switch (body.code) {
      case "TOTAL_CHANGED":
        if (body.total != null) setChanged({ server: body.total, base: total });
        // Pull fresh prices into the cart so the lines match the new total.
        void refreshCartPrices();
        break;
      case "PHONE_UNVERIFIED":
        // The SMS proof ran out while the form was open: show the field again.
        setPhoneToken(null);
        setErrors((e) => ({ ...e, phone: body.error }));
        showSection("contact");
        break;
      case "DELIVERY_DAY_INVALID":
      case "DELIVERY_DAY_BLOCKED":
      case "DELIVERY_DAY_REQUIRED":
        setDeliverOn("");
        setErrors((e) => ({ ...e, deliverOn: body.error }));
        break;
      case "TRANSPORT_REQUIRED":
        setErrors((e) => ({ ...e, note: body.error }));
        break;
      case "DETAIL_REQUIRED":
      case "KHOROO_REQUIRED":
      case "ADDRESS_INCOMPLETE":
        setErrors((e) => ({ ...e, address: body.error }));
        break;
      case "OUT_OF_STOCK":
      case "VARIANT_UNAVAILABLE":
        // Vonscent fixes the lines itself: stock refresh lowers quantities and unchecks unsellable lines.
        void refreshCartPrices();
        break;
    }
    toast.error(body.error ?? "Алдаа гарлаа");
  }

  const submitLabel = undeliverable
    ? "Энэ хаяг руу хүргэлт хийхгүй"
    : newTotal != null
      ? `Шинэ дүнгээр захиалах · ${formatMNT(newTotal)}`
      : "Төлбөр төлөх";

  return (
    <form onSubmit={submit} className="grid gap-8 pb-24 lg:grid-cols-[1fr_400px] lg:gap-10 lg:pb-0" noValidate>
      <div className="flex min-w-0 flex-col gap-6">
        {!profile ? (
          <p className="rounded border border-border-strong p-4 text-sm">
            <Link href="/login?next=/checkout" className="font-semibold underline">
              Нэвтэрч
            </Link>{" "}
            захиалбал {Math.floor(subtotal * 0.01)} оноо цуглуулж, хаягаа хадгална. Зочноор захиалбал оноо хуримтлагдахгүй.
          </p>
        ) : null}

        {/* 1. Delivery address */}
        <Section n={1} title="Хүргэлтийн хаяг" data-section="address">
          {shipping.pickup.enabled ? (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Хүлээн авах хэлбэр">
              <MethodCard active={method === "delivery"} onClick={() => setMethod("delivery")} icon={<Truck className="size-5" />} label="Хүргүүлэх" />
              <MethodCard active={method === "pickup"} onClick={() => setMethod("pickup")} icon={<Store className="size-5" />} label={shipping.pickup.label} />
            </div>
          ) : null}

          {method === "pickup" ? (
            <p className="rounded bg-muted p-4 text-[15px]">
              {shipping.pickup.note || "Захиалга бэлэн болмогц SMS-ээр мэдэгдэнэ."} Хаяг, ажлын цагийг{" "}
              <Link href="/contact" className="underline">
                Холбоо барих
              </Link>{" "}
              хэсгээс харна уу.
            </p>
          ) : (
            <>
              {addresses.length ? (
                <div className="flex flex-col gap-2" role="radiogroup" aria-label="Хадгалсан хаяг">
                  {addresses.map((a) => (
                    <AddressCard
                      key={a.id}
                      active={choice === a.id}
                      onClick={() => {
                        setChoice(a.id);
                        // Recipient follows the address unless the customer typed their own.
                        if (!customerName || customerName === saved?.recipientName) setCustomerName(a.recipientName);
                        if (!phone || phone === saved?.phone) setPhone(a.phone);
                      }}
                      title={addressTitle(toShip(a))}
                      detail={a.detail}
                      isDefault={a.isDefault}
                    />
                  ))}
                  {choice === "new" && validateAddressOk(draft) ? (
                    <AddressCard active onClick={() => setDialog(true)} title={addressTitle(draft)} detail={draft.detail} badge="Шинэ хаяг" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDialog(true)}
                    className="flex min-h-12 items-center gap-2 rounded border border-dashed border-border-strong px-4 text-sm font-medium hover:bg-muted"
                  >
                    <Plus className="size-4" aria-hidden /> Шинэ хаяг
                  </button>
                  <AddressDialog
                    open={dialog}
                    onOpenChange={setDialog}
                    title="Шинэ хаяг"
                    submitLabel="Хаяг хэрэглэх"
                    initial={choice === "new" ? draft : null}
                    shipping={shipping}
                    onSubmit={(a) => {
                      setDraft(a);
                      setChoice("new");
                      setDialog(false);
                    }}
                  />
                </div>
              ) : (
                <AddressFields value={draft} onChange={setDraft} errors={errors.addr} remote={remote} />
              )}
              {errors.address && !errors.addr ? <p className="text-sm text-danger">{errors.address}</p> : null}

              {profile && choice === "new" ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-foreground" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                  Энэ хаягийг хаягийн дэвтэртээ хадгалах
                </label>
              ) : null}

              {undeliverable ? (
                <div className="flex flex-col gap-3 rounded bg-danger/10 p-4 text-sm">
                  <p className="font-medium text-danger">Уучлаарай, энэ хаяг руу хүргэлт хийдэггүй.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => (addresses.length ? setDialog(true) : setDraft(EMPTY_ADDRESS))}>
                      Өөр хаяг оруулах
                    </Button>
                    {storePhone ? (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={`tel:${storePhone}`}>{storePhone} руу залгах</a>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded bg-muted px-4 py-3 text-[15px]">
                  <span className="flex items-center gap-2">
                    <MapPin className="size-4" aria-hidden /> Хүргэлт{quote?.ok ? <span className="text-muted-foreground">· {quote.zone.name}</span> : null}
                  </span>
                  <span className="font-semibold">{quote?.ok ? (fee ? formatMNT(fee) : "Үнэгүй") : "Хаягаас хамаарна"}</span>
                </div>
              )}

              <Field label="Хүргүүлэх өдөр" htmlFor="deliverOn" error={errors.deliverOn}>
                <Select id="deliverOn" value={day} onChange={(e) => setDeliverOn(e.target.value)} aria-invalid={!!errors.deliverOn} disabled={allBlocked}>
                  <option value="">Өдөр сонгох</option>
                  {days.map((d) => (
                    <option key={d} value={d} disabled={blocked.has(d)}>
                      {formatDeliveryDay(d)}
                      {blocked.has(d) ? ` · ${DELIVERY_BLACKOUT_LABEL}` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              {allBlocked ? (
                <p className="text-sm text-danger">Ойрын {days.length} хоногт дотоод ажилтай тул хүргэлт хийх боломжгүй. Утсаар холбогдоно уу.</p>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  {leadDays
                    ? `Захиалгаар хийгдэх бараатай тул хамгийн эртдээ ${leadDays + 1} хоногийн дараа хүргэгдэнэ.`
                    : "Хамгийн эртдээ захиалга хийсэн өдрийн маргааш хүргэгдэнэ."}
                  {storePhone ? ` Лавлах утас: ${storePhone}.` : ""}
                </p>
              )}

              <Field
                label={remote ? "Унаа явах газар" : "Нэмэлт мэдээлэл (заавал биш)"}
                htmlFor="note"
                hint={remote ? "Бид ачааг таны заасан унаанд тавьж өгнө." : "Хүргэлтийн ачаалал, түгжрэлээс шалтгаалж заасан цагт хүргэгдэхгүй байх боломжтой."}
                error={errors.note}
              >
                <Textarea
                  id="note"
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={remote ? "Драгон төв, Дархан явах унаанд тавих, орой 18:00 хүртэл…" : "Нэмэлт утас, оройн цагаар хүргэх гэх мэт"}
                  aria-invalid={!!errors.note}
                />
              </Field>
            </>
          )}
        </Section>

        {/* 2. Recipient */}
        <Section n={2} title="Хүлээн авагчийн мэдээлэл" data-section="contact">
          {!editContact && profile ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted px-4 py-3 text-[15px]">
              <span>
                {customerName} · {phone}
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditContact(true)}>
                Өөр хүн хүлээн авах
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <Field label="Нэр" htmlFor="customerName" error={errors.customerName}>
                <Input id="customerName" autoComplete="shipping name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} aria-invalid={!!errors.customerName} />
              </Field>
              {profile ? (
                <Field label="Утас" htmlFor="phone" error={errors.phone}>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={8}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                    aria-invalid={!!errors.phone}
                  />
                </Field>
              ) : (
                <PhoneVerify
                  purpose="guest_checkout"
                  phone={phone}
                  onPhoneChange={(p) => {
                    setPhone(p);
                    setPhoneToken(null);
                  }}
                  token={phoneToken}
                  error={errors.phone}
                  onVerified={(p, t) => {
                    setPhone(p);
                    setPhoneToken(t);
                    setErrors((e) => ({ ...e, phone: undefined }));
                  }}
                />
              )}
            </div>
          )}
          <Field label="Имэйл (заавал биш)" htmlFor="email" hint="Захиалгын баримт имэйлээр авах бол" error={errors.email}>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </Section>
      </div>

      {/* Summary */}
      <aside className="flex h-fit flex-col gap-4 rounded bg-muted p-6 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:transition-[top] lg:duration-300 lg:max-h-[calc(100vh-var(--header-offset)-3rem)] lg:overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Захиалгын дэлгэрэнгүй</h2>
          {buyNow ? (
            <Link href={`/products/${items[0]?.slug ?? ""}`} className="text-sm underline">
              Засах
            </Link>
          ) : (
            <Link href="/cart" className="text-sm underline">
              Засах
            </Link>
          )}
        </div>
        <ul className="flex flex-col gap-3 text-sm">
          {items.map((i) => (
            <li key={i.key} className="flex gap-3">
              {i.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.imageUrl} alt="" className="size-14 shrink-0 rounded bg-photo object-cover" />
              ) : null}
              <span className="flex-1">
                {i.name} × {i.quantity}
                <span className="block text-muted-foreground">{i.variantLabel}</span>
                {i.customization ? <span className="block text-muted-foreground">“{i.customization.mainText}”</span> : null}
                {buyNow ? (
                  <QuantityInput value={i.quantity} onChange={setBuyNowQuantity} max={i.maxQuantity} className="mt-2" />
                ) : null}
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={i.originalUnitPrice ? "font-medium text-danger" : "font-medium"}>{formatMNT(i.unitPrice * i.quantity)}</span>
                {i.originalUnitPrice && i.originalUnitPrice > i.unitPrice ? <s className="text-[12px] text-muted-foreground">{formatMNT(i.originalUnitPrice * i.quantity)}</s> : null}
              </span>
            </li>
          ))}
        </ul>

        {profile && profile.points > 0 ? (
          <label className="flex cursor-pointer items-center gap-3 rounded border border-border-strong bg-background p-3 text-sm">
            <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="size-5 accent-foreground" />
            <span className="flex-1">
              <span className="font-medium">Оноо ашиглах</span>
              <span className="block text-[13px] text-muted-foreground">Үлдэгдэл {profile.points} оноо = {formatMNT(profile.points)}</span>
            </span>
          </label>
        ) : null}

        <dl className="flex flex-col gap-2 border-t border-border-strong pt-4 text-[15px]">
          <div className="flex justify-between">
            <dt>Барааны дүн ({count} ш)</dt>
            <dd>{formatMNT(subtotal)}</dd>
          </div>
          {points ? (
            <div className="flex justify-between">
              <dt>Оноо</dt>
              <dd>−{formatMNT(points)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Хүргэлт</dt>
            <dd>{method === "pickup" ? "Очиж авна" : undeliverable ? "хүргэлтгүй" : quote?.ok ? (fee ? `+${formatMNT(fee)}` : "Үнэгүй") : "Хаягаас хамаарна"}</dd>
          </div>
          <div className="flex justify-between text-lg font-bold">
            <dt>{addressKnown ? "Нийт төлөх дүн" : "Хүргэлтгүй дүн"}</dt>
            <dd>{formatMNT(total)}</dd>
          </div>
        </dl>
        {!addressKnown ? <p className="text-[13px] text-muted-foreground">Хаягаа оруулмагц хүргэлтийн төлбөр нэмэгдэж, эцсийн дүн гарна.</p> : null}
        {newTotal != null ? (
          <div className="rounded border border-warning bg-background p-3 text-sm">
            <p className="font-semibold">Шинэ дүн: {formatMNT(newTotal)}</p>
            <p className="text-muted-foreground">Үнэ өөрчлөгдсөн тул нийт дүн шинэчлэгдлээ. Зөвшөөрвөл доорх товчийг дарна уу.</p>
          </div>
        ) : null}

        <Button type="submit" size="lg" block disabled={undeliverable} loading={submitting} className="hidden lg:flex">
          {submitLabel}
        </Button>
        <p className="text-center text-[12px] text-muted-foreground">
          Захиалснаар{" "}
          <Link href="/terms" target="_blank" className="underline">
            үйлчилгээний нөхцөл
          </Link>
          ,{" "}
          <Link href="/help#returns" target="_blank" className="underline">
            буцаалтын нөхцөлийг
          </Link>{" "}
          зөвшөөрнө · Аюулгүй төлбөр · QPay
        </p>
      </aside>

      {/* Mobile pay pill */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex in-data-keyboard:hidden items-center gap-3 border-t bg-background p-3 lg:hidden">
        <div className="flex flex-1 flex-col">
          <span className="text-xs text-muted-foreground">{addressKnown ? "Нийт төлөх дүн" : "Хүргэлтгүй дүн"}</span>
          <span className="font-bold">{formatMNT(newTotal ?? total)}</span>
        </div>
        <Button type="submit" size="lg" disabled={undeliverable} loading={submitting}>
          {undeliverable ? "Хүргэлтгүй" : "Төлбөр төлөх"}
        </Button>
      </div>
    </form>
  );
}

/** Bring a section with a mistake into view, with the cursor in its first bad field. */
function showSection(name: "address" | "contact") {
  // After the render that marks the fields.
  requestAnimationFrame(() => {
    const section = document.querySelector<HTMLElement>(`[data-section="${name}"]`);
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
    // The default focus scroll would cut the smooth one short.
    section?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus({ preventScroll: true });
  });
}

/** Same boxes as the form, so nothing jumps when it arrives. */
export function CheckoutSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-10" role="status" aria-label="Ачаалж байна">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-96" />
        <Skeleton className="h-64" />
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

function validateAddressOk(a: ShipAddress) {
  return !!a.city && !!a.district;
}

function Section({ n, title, children, ...rest }: { n: number; title: string; children: React.ReactNode; "data-section": string }) {
  return (
    <section className="flex scroll-mt-24 flex-col gap-4 rounded border p-5" {...rest}>
      <h2 className="flex items-center gap-3 text-xl font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-foreground text-sm text-background">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function MethodCard({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn("flex min-h-14 items-center gap-3 rounded border px-4 text-left text-[15px] font-medium", active ? "border-foreground ring-1 ring-foreground" : "border-border-strong")}
    >
      {icon}
      {label}
    </button>
  );
}

function AddressCard({
  active,
  onClick,
  title,
  detail,
  isDefault,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  detail: string;
  isDefault?: boolean;
  badge?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn("flex items-start gap-3 rounded border p-4 text-left", active ? "border-foreground ring-1 ring-foreground" : "border-border-strong")}
    >
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border", active ? "border-foreground bg-foreground text-background" : "border-border-strong")}>
        {active ? <Check className="size-3" aria-hidden /> : null}
      </span>
      <span className="flex flex-col text-[15px]">
        <span className="font-medium">
          {title}
          {isDefault ? <span className="ml-2 rounded bg-foreground px-1.5 py-0.5 text-[11px] text-background">Үндсэн</span> : null}
          {badge ? <span className="ml-2 rounded border px-1.5 py-0.5 text-[11px]">{badge}</span> : null}
        </span>
        {detail ? <span className="text-sm text-muted-foreground">{detail}</span> : null}
      </span>
    </button>
  );
}
