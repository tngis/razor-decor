"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLeaveTo } from "@/features/admin/ui/back-link";
import { useConfirm } from "@/features/admin/ui/confirm";
import { focusInvalid, useLeaveGuard, useLeaveWarning } from "@/features/admin/ui/form-parts";
import { offline } from "@/features/admin/ui/offline";
import { deleteSaleEvent, saveSaleEvent, setSaleEventActive } from "../actions";
import { fromUbInput, saleEventSchema, saleStatus, type OtherEvent, type PickerProduct, type SaleEventInput } from "../schema";
import { checkDraft, hasError, overlaps, toDraft, toInput, type Draft } from "./model";

export const LIST = "/admin/promotions";
const AUTOSAVE_MS = 2000;

/** The event as it is in the database. */
type Saved = { is_active: boolean; starts_at: string; ends_at: string };
type Field = "name" | "description" | "bannerUrl" | "startsAt" | "endsAt" | "priority" | "items";
type SaveState = { kind: "idle" | "saving" } | { kind: "saved"; at: number } | { kind: "invalid" | "error"; message: string };
/** `changed`: published or stopped elsewhere since the page was opened. */
type SaveResult = { ok: true; id: string } | { ok: false; why: "invalid" | "error" | "changed"; message: string };

/**
 * The state of the event studio and how it is saved:
 *   · `create`: not in the database yet; the first step's button makes the draft;
 *   · `auto`: a draft, saved by itself (nothing in the shop depends on it);
 *   · `manual`: published, so changes wait for «Хадгалах».
 *
 * Saves go one after another: a late automatic one, which would put the event
 * back to a draft, cannot arrive after it was published.
 */
export function useStudio({
  id,
  initial,
  saved,
  products,
  others,
  orderLines,
  enabled,
  serverNow,
}: {
  id: string | undefined;
  initial: SaleEventInput;
  saved: Saved | null;
  products: PickerProduct[];
  others: OtherEvent[];
  orderLines: number;
  enabled: boolean;
  /** So that the first render says the same on the server and here. */
  serverNow: number;
}) {
  const router = useRouter();
  const leaveTo = useLeaveTo(LIST);
  const [confirm, confirmDialog] = useConfirm();
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [baseline, setBaseline] = useState(() => JSON.stringify(draft));
  const [row, setRow] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [busy, setBusy] = useState<"create" | "save" | "publish" | "stop" | "remove" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [published, setPublished] = useState<"schedule" | "start" | null>(null);
  const [now, setNow] = useState(serverNow);

  // A scheduled event starts, a live one ends, while the page is open.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const overlapping = useMemo(() => overlaps(draft, others, byId), [draft, others, byId]);
  const issues = useMemo(() => checkDraft(draft, { products: byId, overlapping: overlapping.size, enabled, now }), [draft, byId, overlapping, enabled, now]);

  const status = row && saleStatus(row, orderLines > 0, now);
  const mode = !status ? "create" : status === "draft" || status === "stopped" ? "auto" : "manual";
  const dirty = JSON.stringify(draft) !== baseline;
  const startsNow = Date.parse(fromUbInput(draft.startsAt) ?? "") <= now;

  // Timers and queued saves read what is true when they run.
  const live = useRef({ draft, baseline, row });
  useEffect(() => {
    live.current = { draft, baseline, row };
  }, [draft, baseline, row]);

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  const persist = useCallback(
    async (d: Draft, isActive: boolean): Promise<SaveResult> => {
      const parsed = saleEventSchema.safeParse(toInput(d, id, isActive));
      if (!parsed.success) {
        const found: typeof errors = {};
        for (const issue of parsed.error.issues) found[issue.path[0] as Field] ??= issue.message;
        setErrors(found);
        return { ok: false, why: "invalid", message: parsed.error.issues[0].message };
      }
      const { row: seen } = live.current;
      const r = await saveSaleEvent(parsed.data, seen?.is_active ?? false).catch(offline);
      if ("error" in r) {
        if (!seen || !("isActive" in r) || r.isActive === undefined) return { ok: false, why: "error", message: r.error };
        // What was typed stays, and is saved the way the event now asks for.
        live.current = { ...live.current, row: { ...seen, is_active: r.isActive } };
        setRow(live.current.row);
        return { ok: false, why: "changed", message: r.error };
      }
      // A new event goes on at its own address; until then this page must not save it again.
      if (!id) return { ok: true, id: r.id };
      const next = { is_active: isActive, starts_at: fromUbInput(d.startsAt)!, ends_at: fromUbInput(d.endsAt)! };
      // The next save in the queue does not wait for a render.
      live.current = { ...live.current, baseline: JSON.stringify(d), row: next };
      setBaseline(live.current.baseline);
      setRow(next);
      setErrors({});
      setNow(Date.now());
      return { ok: true, id: r.id };
    },
    [id],
  );

  const settle = (r: SaveResult) => {
    setSave(r.ok ? { kind: "saved", at: Date.now() } : { kind: r.why === "invalid" ? "invalid" : "error", message: r.message });
    return r.ok;
  };

  const autosave = useCallback(
    () =>
      enqueue(async () => {
        const { draft: d, baseline: b, row: r } = live.current;
        if (!r || r.is_active || JSON.stringify(d) === b) return;
        setSave({ kind: "saving" });
        const saving = await persist(d, false);
        settle(saving);
        if (!saving.ok && saving.why === "changed") toast.warning(saving.message);
      }),
    [enqueue, persist],
  );

  useEffect(() => {
    if (mode !== "auto" || !dirty || uploading) return;
    const t = setTimeout(() => void autosave(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [mode, dirty, draft, uploading, autosave]);

  // Left through the menu before the timer ran out: the last change of a draft still goes.
  useEffect(
    () => () => {
      void enqueue(async () => {
        const { draft: d, baseline: b, row: r } = live.current;
        if (!r || r.is_active || JSON.stringify(d) === b) return;
        const parsed = saleEventSchema.safeParse(toInput(d, id, false));
        if (parsed.success) await saveSaleEvent(parsed.data, false);
      });
    },
    [enqueue, id],
  );

  // A draft is saved on leaving too, unless something in it is missing or the server was not reached.
  const stays = mode === "auto" && save.kind !== "error" && dirty && saleEventSchema.safeParse(toInput(draft, id, false)).success;
  useLeaveWarning(stays);
  const leaveDialog = useLeaveGuard(dirty && !stays && busy !== "create" && busy !== "remove");

  function patch(next: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...next }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(next).map((k) => [k, undefined])) }));
  }

  async function during<T>(what: NonNullable<typeof busy>, work: () => Promise<T>): Promise<T> {
    setBusy(what);
    try {
      return await work();
    } finally {
      setBusy(null);
    }
  }

  /** «Үргэлжлүүлэх» of a new event: makes the draft and goes on with it at its own address. */
  async function create() {
    if (id || busy) return;
    // Stays busy while the next page loads: a second press would make a second draft.
    setBusy("create");
    const r = await enqueue(() => persist(draft, false));
    if (r.ok) return router.replace(`${LIST}/${r.id}?step=products`);
    setBusy(null);
    // What is wrong with a field is said under it.
    if (r.why === "invalid") focusInvalid();
    else toast.error(r.message);
  }

  async function saveChanges() {
    if (mode !== "manual" || busy) return;
    const after = saleStatus({ is_active: true, starts_at: fromUbInput(draft.startsAt) ?? "", ends_at: fromUbInput(draft.endsAt) ?? "" }, false, Date.now());
    if (status === "live" || after === "live") {
      const ok = await confirm(
        status === "live"
          ? {
              title: "Одоо дэлгүүрт шууд нөлөөлнө",
              description: "Явж буй арга хэмжээний үнэ, бараа, текст хадгалмагц дэлгүүрт солигдоно.",
              confirmLabel: "Хадгалах",
            }
          : {
              title: "Арга хэмжээ одоо эхэлнэ",
              description: "Энэ хугацаагаар бол хадгалмагц хямдрал дэлгүүрт эхэлнэ.",
              confirmLabel: "Хадгалаад эхлүүлэх",
            },
      );
      if (!ok) return;
    }
    await during("save", async () => {
      const r = await enqueue(() => persist(draft, true));
      if (settle(r)) toast.success("Хадгаллаа");
      else if (!r.ok) toast.error(r.message);
    });
  }

  async function publish() {
    if (mode !== "auto" || busy || hasError(issues)) return;
    await during("publish", async () => {
      const r = await enqueue(() => persist(draft, true));
      if (settle(r)) setPublished(startsNow ? "start" : "schedule");
      else if (!r.ok) toast.error(r.message);
    });
  }

  async function stop() {
    if (!id || busy || !row) return;
    const ok = await confirm(stopQuestion(draft.name, status === "live"));
    if (!ok) return;
    await during("stop", async () => {
      const r = await setSaleEventActive(id, false).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      toast.success(`«${draft.name.trim()}» зогслоо`);
      setRow({ ...row, is_active: false });
      setPublished(null);
    });
  }

  async function remove() {
    if (!id || busy) return;
    const ok = await confirm(removeQuestion(draft.name));
    if (!ok) return;
    setBusy("remove");
    // Nothing left to save: the last change must not bring the draft back.
    await enqueue(async () => {
      live.current = { ...live.current, row: null };
    });
    const r = await deleteSaleEvent(id).catch(offline);
    if ("error" in r) {
      live.current = { ...live.current, row };
      setBusy(null);
      return void toast.error(r.error);
    }
    toast.success(r.deactivated ? "Захиалгад ашиглагдсан тул зөвхөн зогсоолоо" : "Арга хэмжээг устгалаа");
    leaveTo();
  }

  return {
    id,
    draft,
    patch,
    revert: () => {
      setDraft(JSON.parse(baseline) as Draft);
      setErrors({});
      setSave({ kind: "idle" });
    },
    errors,
    issues,
    byId,
    products,
    overlapping,
    enabled,
    status,
    mode,
    dirty,
    now,
    startsNow,
    orderLines,
    save,
    busy,
    uploading,
    setUploading,
    published,
    create,
    autosave,
    saveChanges,
    publish,
    stop,
    remove,
    dialogs: [confirmDialog, leaveDialog] as const,
  };
}

export type Studio = ReturnType<typeof useStudio>;

/** The same questions are asked in the list. */
export const stopQuestion = (name: string, live: boolean) => ({
  title: `«${name.trim()}»-г зогсоох уу?`,
  description: live ? "Бараа яг одоо үндсэн үнэдээ буцна. Дараа нь дахин нийтэлж болно." : "Нийтлэлээс буцаж ноорог болно. Дэлгүүрт юу ч өөрчлөгдөхгүй.",
  confirmLabel: "Зогсоох",
  destructive: live,
});

export const removeQuestion = (name: string) => ({
  title: `«${name.trim() || "Нэргүй"}»-г устгах уу?`,
  description: "Арга хэмжээ, баннер зураг нь бүрэн устгагдана.",
  confirmLabel: "Устгах",
  destructive: true,
});
