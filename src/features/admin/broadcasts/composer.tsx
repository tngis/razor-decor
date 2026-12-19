"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { previewBroadcast, sendBroadcast } from "./actions";
import { MAX_BROADCAST_RECIPIENTS, SEGMENT_OPTIONS, describeSegment, parsePhoneList, type Segment, type SegmentType } from "./segments";
import { SMS_MAX_PARTS, SMS_PRICE_PER_PART, smsCost, smsInfo } from "./sms";

type Preview = { id: string; count: number; optedOut: number; invalid: number; overLimit: boolean };

export function BroadcastComposer() {
  const [type, setType] = useState<SegmentType>("recent");
  const [days, setDays] = useState(30);
  const [phonesText, setPhonesText] = useState("");
  const [text, setText] = useState("Razor Decor: ");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checked, setChecked] = useState(false);
  const [counting, startCount] = useTransition();
  const [sending, startSend] = useTransition();

  const info = smsInfo(text);
  const listStats = type === "list" ? parsePhoneList(phonesText) : null;
  const segment: Segment =
    type === "recent" ? { type, days } : type === "list" ? { type, phones: phonesText } : { type };
  const busy = counting || sending;

  /** Any edit invalidates the confirmation step. */
  function reset() {
    setPreview(null);
    setChecked(false);
  }

  function count() {
    if (!text.trim() || info.tooLong) return;
    startCount(async () => {
      const r = await previewBroadcast(segment);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setPreview({ id: crypto.randomUUID(), count: r.count, optedOut: r.optedOut, invalid: r.invalid, overLimit: r.overLimit });
    });
  }

  function send() {
    if (!preview || !checked) return;
    startSend(async () => {
      const r = await sendBroadcast({ id: preview.id, segment, text, expectedCount: preview.count, confirmed: true });
      if ("error" in r) {
        toast.error(r.error);
        reset();
        return;
      }
      if (r.failed) toast.warning(`${r.sent} илгээгдэж, ${r.failed} амжилтгүй боллоо`);
      else toast.success(`${r.sent} хүнд илгээлээ`);
      reset();
      setText("Razor Decor: ");
      setPhonesText("");
    });
  }

  return (
    <section className="flex flex-col gap-5 rounded border p-5">
      <h2 className="text-lg font-semibold">Шинэ SMS мэдэгдэл</h2>

      <fieldset className="flex flex-col gap-2" disabled={busy}>
        <legend className="mb-1 text-sm font-semibold">Хүлээн авагч</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {SEGMENT_OPTIONS.map((o) => (
            <label key={o.type} className={cn("flex cursor-pointer gap-3 rounded border p-3", type === o.type ? "border-foreground" : "border-border-strong")}>
              <input
                type="radio"
                name="segment"
                value={o.type}
                checked={type === o.type}
                onChange={() => {
                  setType(o.type);
                  reset();
                }}
                className="mt-1"
              />
              <span className="flex flex-col">
                <span className="font-semibold">{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {type === "recent" ? (
          <Field label="Хоног" htmlFor="bc-days" className="max-w-40">
            <Input
              id="bc-days"
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(e) => {
                setDays(Math.min(3650, Math.max(1, Number(e.target.value) || 1)));
                reset();
              }}
            />
          </Field>
        ) : null}
        {type === "list" ? (
          <Field
            label="Утасны дугаарууд"
            htmlFor="bc-phones"
            hint={listStats ? `${listStats.phones.length} зөв дугаар${listStats.invalid ? ` · ${listStats.invalid} буруу` : ""}${listStats.duplicates ? ` · ${listStats.duplicates} давхардсан` : ""}` : undefined}
          >
            <Textarea
              id="bc-phones"
              rows={5}
              placeholder={"99112233\n88112233, 95112233"}
              value={phonesText}
              onChange={(e) => {
                setPhonesText(e.target.value);
                reset();
              }}
            />
          </Field>
        ) : null}
      </fieldset>

      <Field
        label="Мессеж"
        htmlFor="bc-text"
        error={info.tooLong ? `Хэт урт: дээд тал нь ${info.maxLength} тэмдэгт (${SMS_MAX_PARTS} хэсэг)` : undefined}
        hint="Кирилл үсэг орсон бол unicode: 65 тэмдэгт/хэсэг. Латин: 155 тэмдэгт/хэсэг."
      >
        <Textarea
          id="bc-text"
          rows={4}
          value={text}
          disabled={busy}
          onChange={(e) => {
            setText(e.target.value);
            reset();
          }}
          aria-invalid={info.tooLong || undefined}
        />
      </Field>
      <p className="text-sm text-muted-foreground">
        {info.length}/{info.maxLength} тэмдэгт · {info.parts} хэсэг · {info.unicode ? "Unicode (кирилл)" : "Латин"} · хэсэг бүр {SMS_PRICE_PER_PART}₮
      </p>

      {!preview ? (
        <div>
          <Button onClick={count} disabled={busy || !text.trim() || info.tooLong || (type === "list" && !listStats?.phones.length)}>
            {counting ? "Тоолж байна…" : "Хүлээн авагч тоолох"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded border border-foreground p-4">
          <h3 className="font-semibold">Баталгаажуулах</h3>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            <dt className="text-muted-foreground">Сегмент</dt>
            <dd>{describeSegment(segment.type === "list" ? { type: "list", count: preview.count } : segment)}</dd>
            <dt className="text-muted-foreground">Хүлээн авагч</dt>
            <dd className="font-semibold">
              {preview.count}
              {preview.optedOut ? <span className="font-normal text-muted-foreground"> · {preview.optedOut} татгалзсан тул хасав</span> : null}
              {preview.invalid ? <span className="font-normal text-muted-foreground"> · {preview.invalid} буруу дугаар</span> : null}
            </dd>
            <dt className="text-muted-foreground">SMS</dt>
            <dd>{info.parts} хэсэг × {preview.count} = {info.parts * preview.count} SMS</dd>
            <dt className="text-muted-foreground">Ойролцоо зардал</dt>
            <dd className="font-semibold">{formatMNT(smsCost(info.parts, preview.count))}</dd>
          </dl>
          <blockquote className="whitespace-pre-wrap rounded bg-muted p-3 text-sm">{text}</blockquote>
          {preview.overLimit ? (
            <p className="text-sm text-danger">Нэг удаад {MAX_BROADCAST_RECIPIENTS}-аас ихгүй хүнд илгээнэ. Сегментээ багасгана уу.</p>
          ) : preview.count === 0 ? (
            <p className="text-sm text-danger">Хүлээн авагч алга.</p>
          ) : (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} disabled={sending} className="mt-0.5" />
              <span>
                Би мессеж болон хүлээн авагчийг шалгасан. {preview.count} хүнд SMS илгээхийг зөвшөөрч байна (буцаах боломжгүй).
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={send} disabled={!checked || sending || preview.overLimit || preview.count === 0}>
              {sending ? "Илгээж байна… (хуудсыг хаахгүй байна уу)" : `${preview.count} хүнд илгээх`}
            </Button>
            <Button variant="outline" onClick={reset} disabled={sending}>
              Буцах
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
