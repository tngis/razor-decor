"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { previewAnnouncement, sendAnnouncement } from "./actions";
import { AUDIENCE_OPTIONS, announcementSchema, describeAudience, type Audience } from "./schema";

type Preview = { id: string; count: number };

export function AnnouncementComposer() {
  const [type, setType] = useState<Audience["type"]>("all");
  const [days, setDays] = useState(30);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checked, setChecked] = useState(false);
  const [counting, startCount] = useTransition();
  const [sending, startSend] = useTransition();

  const audience: Audience = type === "recent" ? { type, days } : { type };
  const validation = announcementSchema.safeParse({ title, body, href, audience });
  const fieldError = (path: string) =>
    validation.success || !(path === "title" ? title : path === "body" ? body : href) ? undefined : validation.error.issues.find((i) => i.path[0] === path)?.message;
  const busy = counting || sending;

  /** Any edit invalidates the confirmation step. */
  function reset() {
    setPreview(null);
    setChecked(false);
  }

  function count() {
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Буруу өгөгдөл");
      return;
    }
    startCount(async () => {
      const r = await previewAnnouncement(audience);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setPreview({ id: crypto.randomUUID(), count: r.count });
    });
  }

  function send() {
    if (!preview || !checked) return;
    startSend(async () => {
      const r = await sendAnnouncement({ id: preview.id, title, body, href, audience, expectedCount: preview.count, confirmed: true });
      if ("error" in r) {
        toast.error(r.error);
        reset();
        return;
      }
      toast.success(`${r.sent} харилцагчид мэдэгдэл илгээлээ`);
      reset();
      setTitle("");
      setBody("");
      setHref("");
    });
  }

  return (
    <section className="flex flex-col gap-5 rounded border p-5">
      <h2 className="text-lg font-semibold">Шинэ сайт доторх мэдэгдэл</h2>

      <fieldset className="flex flex-col gap-2" disabled={busy}>
        <legend className="mb-1 text-sm font-semibold">Хүлээн авагч</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {AUDIENCE_OPTIONS.map((o) => (
            <label key={o.type} className={cn("flex cursor-pointer gap-3 rounded border p-3", type === o.type ? "border-foreground" : "border-border-strong")}>
              <input
                type="radio"
                name="audience"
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
          <Field label="Хоног" htmlFor="an-days" className="max-w-40">
            <Input
              id="an-days"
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
      </fieldset>

      <Field label="Гарчиг" htmlFor="an-title" error={fieldError("title")} hint={`${title.trim().length}/120`}>
        <Input
          id="an-title"
          value={title}
          maxLength={120}
          disabled={busy}
          placeholder="Жишээ: Шинэ жилийн хямдрал эхэллээ"
          onChange={(e) => {
            setTitle(e.target.value);
            reset();
          }}
        />
      </Field>
      <Field label="Агуулга (заавал биш)" htmlFor="an-body" error={fieldError("body")} hint={`${body.trim().length}/1000`}>
        <Textarea
          id="an-body"
          rows={4}
          value={body}
          maxLength={1000}
          disabled={busy}
          onChange={(e) => {
            setBody(e.target.value);
            reset();
          }}
        />
      </Field>
      <Field label="Холбоос (заавал биш)" htmlFor="an-href" error={fieldError("href")} hint="Сайтын зам (/products/...) эсвэл https:// холбоос">
        <Input
          id="an-href"
          value={href}
          maxLength={500}
          disabled={busy}
          placeholder="/products"
          onChange={(e) => {
            setHref(e.target.value);
            reset();
          }}
        />
      </Field>

      {!preview ? (
        <div>
          <Button onClick={count} disabled={busy || !validation.success}>
            {counting ? "Тоолж байна…" : "Хүлээн авагч тоолох"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded border border-foreground p-4">
          <h3 className="font-semibold">Баталгаажуулах</h3>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            <dt className="text-muted-foreground">Сегмент</dt>
            <dd>{describeAudience(audience)}</dd>
            <dt className="text-muted-foreground">Хүлээн авагч</dt>
            <dd className="font-semibold">{preview.count}</dd>
            {href.trim() ? (
              <>
                <dt className="text-muted-foreground">Холбоос</dt>
                <dd className="break-all">{href.trim()}</dd>
              </>
            ) : null}
          </dl>
          <div className="rounded bg-muted p-3 text-sm">
            <p className="font-semibold">{title.trim()}</p>
            {body.trim() ? <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{body.trim()}</p> : null}
          </div>
          {preview.count === 0 ? (
            <p className="text-sm text-danger">Хүлээн авагч алга.</p>
          ) : (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} disabled={sending} className="mt-0.5" />
              <span>Би агуулга болон хүлээн авагчийг шалгасан. {preview.count} харилцагчид илгээхийг зөвшөөрч байна (буцаах боломжгүй).</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={send} disabled={!checked || sending || preview.count === 0}>
              {sending ? "Илгээж байна…" : `${preview.count} харилцагчид илгээх`}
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
