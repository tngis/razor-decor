"use client";

import { Megaphone, Plus, Send } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { FormDrawer, useDrawer } from "@/features/admin/ui/form-parts";
import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { offline, unsure } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import { previewAnnouncement, sendAnnouncement } from "./actions";
import { AUDIENCE_OPTIONS, announcementSchema, describeAudience, type Audience } from "./schema";

type FieldName = "title" | "body" | "href" | "audience" | "days";

export function NewAnnouncementButton() {
  const drawer = useDrawer();
  return (
    <>
      <Button size="sm" onClick={() => drawer.show()}>
        <Plus aria-hidden /> Шинэ мэдэгдэл
      </Button>
      {drawer.key ? <AnnouncementDrawer key={drawer.key} open={drawer.open} onClose={drawer.hide} /> : null}
    </>
  );
}

function AnnouncementDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  // One per opened form: the server refuses the second of two sends with the same.
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<Audience["type"]>("all");
  const [v, setV] = useState({ title: "", body: "", href: "", days: "30" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [counting, startCount] = useTransition();
  const [sending, startSend] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const busy = counting || sending;

  const field = (name: Exclude<FieldName, "audience">) => ({
    id: `an-${name}`,
    value: v[name],
    "aria-invalid": !!errors[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = name === "days" ? e.target.value.replace(/\D/g, "") : e.target.value;
      setV((s) => ({ ...s, [name]: value }));
      setErrors((s) => ({ ...s, [name]: undefined, ...(name === "days" && { audience: undefined }) }));
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const audience: Audience = type === "recent" ? { type, days: Number(v.days) } : { type };
    const parsed = announcementSchema.safeParse({ title: v.title, body: v.body, href: v.href, audience });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "audience") next.days ??= "1–3650 хоног";
        else next[issue.path[0] as FieldName] ??= issue.message;
      }
      setErrors(next);
      form.current?.querySelector<HTMLElement>(`#an-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    startCount(async () => {
      const r = await previewAnnouncement(audience).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      if (!r.count) return setErrors({ audience: "Энд хамаарах харилцагч алга." });
      void askAndSend(audience, r.count);
    });
  }

  async function askAndSend(audience: Audience, count: number) {
    const ok = await confirm({
      title: `${count} харилцагчид одоо илгээх үү?`,
      description: `${describeAudience(audience)}. Илгээсний дараа засах, буцаах боломжгүй.`,
      confirmLabel: "Илгээх",
    });
    if (!ok) return;
    startSend(async () => {
      const r = await sendAnnouncement({ id, title: v.title, body: v.body, href: v.href, audience, expectedCount: count, confirmed: true }).catch(unsure);
      if ("error" in r) return void toast.error(r.error);
      toast.success(`${r.sent} харилцагчид мэдэгдэл илгээлээ.`);
      onClose();
    });
  }

  return (
    <FormDrawer
      open={open}
      dirty={!sending && !!(v.title || v.body || v.href)}
      onClose={() => (sending ? toast.info("Илгээж байна. Дуусмагц өөрөө хаагдана.") : onClose())}
      title="Шинэ мэдэгдэл"
      description="Харилцагчийн толгойн хонх болон «Миний булан → Мэдэгдэл» хэсэгт очно."
      footer={
        <Button type="submit" form="announcement-form" loading={busy}>
          <Send aria-hidden /> Илгээх
        </Button>
      }
    >
      {confirmDialog}
      <form id="announcement-form" ref={form} onSubmit={submit} noValidate className="space-y-6">
        <section aria-label="Урьдчилан харах" className="flex gap-3 rounded-xl bg-page p-4">
          <Megaphone className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 space-y-1 text-sm">
            <p className="font-medium wrap-anywhere">{v.title.trim() || "Гарчиг энд харагдана"}</p>
            {v.body.trim() ? <p className="whitespace-pre-line text-muted-foreground wrap-anywhere">{v.body.trim()}</p> : null}
            <p className="text-xs text-muted-foreground">Дөнгөж сая</p>
          </div>
        </section>

        <fieldset disabled={busy} className="space-y-4">
          <Field label="Гарчиг" htmlFor="an-title" error={errors.title} hint={`${v.title.trim().length}/120`}>
            <Input {...field("title")} maxLength={120} placeholder="Жишээ: Шинэ жилийн хямдрал эхэллээ" />
          </Field>
          <Field label="Текст" htmlFor="an-body" error={errors.body} hint={`${v.body.trim().length}/1000 · заавал биш`}>
            <Textarea {...field("body")} rows={4} maxLength={1000} />
          </Field>
          <Field label="Холбоос" htmlFor="an-href" error={errors.href} hint="Дарахад шилжих газар: «/products» гэх мэт зам эсвэл https:// хаяг. Хоосон бол хаашаа ч шилжихгүй.">
            <Input {...field("href")} maxLength={500} placeholder="/products" />
          </Field>
          <Field label="Хүлээн авагч" htmlFor="an-audience" hint={AUDIENCE_OPTIONS.find((o) => o.type === type)?.hint} error={errors.audience}>
            <Select
              id="an-audience"
              value={type}
              onValueChange={(t) => {
                setType(t as Audience["type"]);
                setErrors((s) => ({ ...s, audience: undefined, days: undefined }));
              }}
              options={AUDIENCE_OPTIONS.map((o) => ({ value: o.type, label: o.label }))}
            />
          </Field>
          {type === "recent" ? (
            <Field label="Хоног" htmlFor="an-days" error={errors.days}>
              <Input {...field("days")} inputMode="numeric" maxLength={4} className="max-w-32 tabular-nums" />
            </Field>
          ) : null}
        </fieldset>
      </form>
    </FormDrawer>
  );
}
