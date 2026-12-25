"use client";

import { Plus, Send } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { FormDrawer, useDrawer } from "@/features/admin/ui/form-parts";
import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { offline, unsure } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import { formatMNT } from "@/lib/format";
import { previewBroadcast, sendBroadcast } from "./actions";
import { MAX_BROADCAST_RECIPIENTS, SEGMENT_OPTIONS, describeSegment, parsePhoneList, type Segment, type SegmentType } from "./segments";
import { SMS_MAX_PARTS, SMS_PRICE_PER_PART, smsCost, smsInfo } from "./sms";

const SENDER = "Razor Decor: ";

export function NewBroadcastButton() {
  const drawer = useDrawer();
  return (
    <>
      <Button size="sm" onClick={() => drawer.show()}>
        <Plus aria-hidden /> Шинэ SMS
      </Button>
      {drawer.key ? <BroadcastDrawer key={drawer.key} open={drawer.open} onClose={drawer.hide} /> : null}
    </>
  );
}

/**
 * An SMS cannot be taken back and each one costs money, so «Илгээх» first
 * counts who would get it, and the number must be typed before it goes out.
 */
function BroadcastDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  // One per opened form: the server refuses the second of two sends with the same.
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<SegmentType>("recent");
  const [days, setDays] = useState("30");
  const [phonesText, setPhonesText] = useState("");
  const [text, setText] = useState(SENDER);
  const [errors, setErrors] = useState<{ segment?: string; days?: string; phones?: string; text?: string }>({});
  const [counting, startCount] = useTransition();
  const [sending, startSend] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const form = useRef<HTMLFormElement>(null);

  const info = smsInfo(text);
  const list = type === "list" ? parsePhoneList(phonesText) : null;
  const segment: Segment = type === "recent" ? { type, days: Number(days) } : type === "list" ? { type, phones: phonesText } : { type };
  const busy = counting || sending;

  function check() {
    const next: typeof errors = {};
    if (type === "recent" && !(Number(days) >= 1 && Number(days) <= 3650)) next.days = "1–3650 хоног";
    if (list && !list.phones.length) next.phones = "Зөв дугаар алга";
    if (!text.trim() || text.trim() === SENDER.trim()) next.text = "Мессежээ бичнэ үү";
    else if (info.tooLong) next.text = `Хэт урт байна. Дээд тал нь ${info.maxLength} тэмдэгт (${SMS_MAX_PARTS} хэсэг).`;
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) form.current?.querySelector<HTMLElement>(`#bc-${first}`)?.focus();
    return !first;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !check()) return;
    startCount(async () => {
      const r = await previewBroadcast(segment).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      if (r.overLimit) return setErrors({ segment: `Нэг удаад ${MAX_BROADCAST_RECIPIENTS}-аас ихгүй хүнд илгээнэ. Хүлээн авагчаа багасгана уу.` });
      if (!r.count) return setErrors({ segment: r.optedOut ? "Бүх дугаар мэдэгдлээс татгалзсан байна." : "Энд хамаарах харилцагч алга." });
      void askAndSend(r);
    });
  }

  async function askAndSend(r: { count: number; optedOut: number; invalid: number }) {
    const skipped = [r.optedOut && `Мэдэгдлээс татгалзсан ${r.optedOut} хүнийг хаслаа. `, r.invalid && `${r.invalid} буруу дугаарыг алгаслаа. `].filter(Boolean).join("");
    const ok = await confirm({
      title: `${r.count} хүнд SMS илгээх үү?`,
      description: (
        <>
          {describeSegment(segment.type === "list" ? { type: "list", count: r.count } : segment)}. {skipped}
          {info.parts} хэсэг × {r.count} = {info.parts * r.count} SMS, ойролцоогоор{" "}
          <strong className="font-medium text-foreground">{formatMNT(smsCost(info.parts, r.count))}</strong>. Илгээсний дараа буцаах боломжгүй.
        </>
      ),
      confirmLabel: "Илгээх",
      confirmText: String(r.count),
    });
    if (!ok) return;
    startSend(async () => {
      const sent = await sendBroadcast({ id, segment, text, expectedCount: r.count, confirmed: true }).catch(unsure);
      if ("error" in sent) return void toast.error(sent.error);
      if (sent.failed) toast.warning(`${sent.sent} хүнд илгээлээ, ${sent.failed} амжилтгүй боллоо.`);
      else toast.success(`${sent.sent} хүнд SMS илгээлээ.`);
      onClose();
    });
  }

  return (
    <FormDrawer
      open={open}
      dirty={!sending && (text !== SENDER || phonesText !== "")}
      // Closing would not stop it, only hide how it went.
      onClose={() => (sending ? toast.info("Илгээж байна. Дуусмагц өөрөө хаагдана.") : onClose())}
      title="Шинэ SMS"
      description="Сонгосон харилцагчдын утсанд очно. Мэдэгдлээс татгалзсан дугаарт очихгүй."
      footer={
        <Button type="submit" form="broadcast-form" loading={busy}>
          <Send aria-hidden /> {sending ? "Илгээж байна…" : "Илгээх"}
        </Button>
      }
    >
      {confirmDialog}
      <form id="broadcast-form" ref={form} onSubmit={submit} noValidate className="space-y-6">
        <section aria-label="Урьдчилан харах" className="space-y-2">
          <div className="rounded-xl bg-page p-4">
            <p className="w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-secondary px-4 py-2.5 text-sm wrap-anywhere">{text.trim() || "Мессеж энд харагдана"}</p>
          </div>
          <p className="text-xs tabular-nums text-muted-foreground">
            {info.parts} хэсэг · {info.unicode ? "кирилл" : "латин"} · нэг хүнд {formatMNT(info.parts * SMS_PRICE_PER_PART)}
          </p>
        </section>

        <fieldset disabled={busy} className="space-y-4">
          <Field label="Хүлээн авагч" htmlFor="bc-segment" hint={SEGMENT_OPTIONS.find((o) => o.type === type)?.hint} error={errors.segment}>
            <Select
              id="bc-segment"
              value={type}
              onValueChange={(t) => {
                setType(t as SegmentType);
                setErrors((s) => ({ text: s.text }));
              }}
              options={SEGMENT_OPTIONS.map((o) => ({ value: o.type, label: o.label }))}
            />
          </Field>
          {type === "recent" ? (
            <Field label="Хоног" htmlFor="bc-days" error={errors.days}>
              <Input
                id="bc-days"
                inputMode="numeric"
                maxLength={4}
                className="max-w-32 tabular-nums"
                value={days}
                aria-invalid={!!errors.days}
                onChange={(e) => {
                  setDays(e.target.value.replace(/\D/g, ""));
                  setErrors((s) => ({ ...s, days: undefined, segment: undefined }));
                }}
              />
            </Field>
          ) : null}
          {list ? (
            <Field
              label="Утасны дугаарууд"
              htmlFor="bc-phones"
              error={errors.phones}
              hint={[`${list.phones.length} зөв дугаар`, list.invalid && `${list.invalid} буруу`, list.duplicates && `${list.duplicates} давхардсан`].filter(Boolean).join(" · ")}
            >
              <Textarea
                id="bc-phones"
                rows={5}
                placeholder={"99112233\n88112233, 95112233"}
                value={phonesText}
                aria-invalid={!!errors.phones}
                onChange={(e) => {
                  setPhonesText(e.target.value);
                  setErrors((s) => ({ ...s, phones: undefined, segment: undefined }));
                }}
              />
            </Field>
          ) : null}
          <Field label="Мессеж" htmlFor="bc-text" error={errors.text} hint={`${info.length}/${info.maxLength}. Нэг хэсэгт кирилл 65, латин 155 тэмдэгт багтана.`}>
            <Textarea
              id="bc-text"
              rows={5}
              value={text}
              aria-invalid={!!errors.text || info.tooLong}
              onChange={(e) => {
                setText(e.target.value);
                setErrors((s) => ({ ...s, text: undefined }));
              }}
            />
          </Field>
        </fieldset>
      </form>
    </FormDrawer>
  );
}
