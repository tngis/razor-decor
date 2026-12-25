"use client";

import { Check, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { CheckRow } from "@/features/admin/ui/multi-check";
import { Field, Textarea } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import { cn } from "@/lib/utils";
import { discardAiImages, saveAiImages } from "../actions";
import {
  AI_MAX_VARIANTS,
  AI_PRESETS,
  AI_QUALITIES,
  AI_SIZES,
  buildAiPrompt,
  type AiCandidate,
  type AiGenerateInput,
  type AiPresetKey,
  type AiProductContext,
} from "./presets";

type Mode = "generate" | "edit";

const EDITABLE = /\.(png|jpe?g|webp)(\?|$)/i;

/** Makes pictures from a text or from one of the product's own; only the chosen ones are kept. */
export function AiImagePanel({
  productId,
  context,
  images,
  draft = false,
  onSaved,
}: {
  productId: string;
  /** What the prompts are built from, as it stands in the form. */
  context: AiProductContext;
  /** The product's pictures, to start from. */
  images: { id: string; url: string }[];
  /** The product does not exist yet: `productId` is the one it will get, and chosen pictures go to `onSaved`. */
  draft?: boolean;
  onSaved?: (images: { path: string; url: string }[]) => void;
}) {
  const [mode, setMode] = useState<Mode>("generate");
  const [preset, setPreset] = useState<AiPresetKey>("packshot");
  /** Null until it is typed in: then it follows the preset and the form. */
  const [ownPrompt, setOwnPrompt] = useState<string | null>(null);
  const [size, setSize] = useState<AiGenerateInput["size"]>("1024x1024");
  const [quality, setQuality] = useState<"low" | "medium" | "high">("medium");
  const [n, setN] = useState(2);
  const [transparent, setTransparent] = useState(false);
  const [referenceUrl, setReferenceUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [candidates, setCandidates] = useState<AiCandidate[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, startSave] = useTransition();
  const prompt = ownPrompt ?? buildAiPrompt(preset, mode, context);

  const editable = images.filter((i) => EDITABLE.test(i.url));

  useEffect(() => {
    if (!generating) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [generating]);

  function applyPreset(key: AiPresetKey) {
    setPreset(key);
    setTransparent(!!AI_PRESETS.find((p) => p.key === key)?.transparent);
    setOwnPrompt(null);
  }

  function switchMode(m: Mode) {
    setMode(m);
    if (m === "edit" && !referenceUrl && editable[0]) setReferenceUrl(editable[0].url);
    setOwnPrompt(null);
  }

  async function generate() {
    if (mode === "edit" && !referenceUrl) {
      toast.error("Засварлах зургаа сонгоно уу");
      return;
    }
    setGenerating(true);
    setElapsed(0);
    try {
      const body: AiGenerateInput = {
        productId,
        mode,
        prompt,
        size,
        quality,
        n,
        transparent,
        draft,
        ...(mode === "edit" && referenceUrl ? { referenceUrl } : {}),
      };
      const res = await fetch("/api/admin/ai/product-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as { candidates?: AiCandidate[]; error?: string } | null;
      if (!res.ok || !json?.candidates) {
        toast.error(json?.error ?? "AI зураг үүсгэхэд алдаа гарлаа");
        return;
      }
      setCandidates((c) => [...json.candidates!, ...c]);
      toast.success(`${json.candidates.length} хувилбар үүслээ. Хадгалах зургаа сонгоно уу.`);
    } catch {
      toast.error("Сүлжээний алдаа. Дахин оролдоно уу.");
    } finally {
      setGenerating(false);
    }
  }

  function togglePick(path: string) {
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function savePicked() {
    const paths = candidates.filter((c) => picked.has(c.path)).map((c) => c.path);
    if (!paths.length) return;
    startSave(async () => {
      const r = await saveAiImages({ productId, paths, alt: context.name, draft }).catch(offline);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      onSaved?.(r.images);
      toast.success(`${r.saved} зураг бараанд нэмэгдлээ`);
      setCandidates((c) => c.filter((x) => !paths.includes(x.path)));
      setPicked(new Set());
    });
  }

  function discard(paths: string[]) {
    if (!paths.length) return;
    startSave(async () => {
      const r = await discardAiImages({ productId, paths }).catch(offline);
      if ("error" in r) toast.error(r.error);
      setCandidates((c) => c.filter((x) => !paths.includes(x.path)));
      setPicked((s) => new Set([...s].filter((p) => !paths.includes(p))));
    });
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="AI зургийн эх" className="grid grid-cols-2 gap-1 rounded-lg bg-page p-1 text-sm">
        {(
          [
            ["generate", "Текстээс үүсгэх"],
            ["edit", "Зургаас засах"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={cn("min-h-9 rounded-md px-3 font-medium transition-colors", mode === m ? "bg-secondary" : "text-muted-foreground hover:text-foreground")}
            onClick={() => switchMode(m)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "edit" ? (
        editable.length ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium leading-none">Лавлах зураг</legend>
            <div className="flex flex-wrap gap-2 p-0.5">
              {editable.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setReferenceUrl(img.url)}
                  aria-pressed={referenceUrl === img.url}
                  aria-label={`${i + 1}-р зураг`}
                  className={cn("overflow-hidden rounded-md transition-opacity", referenceUrl === img.url ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : "opacity-70 hover:opacity-100")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="size-16 object-cover" />
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">Засварлах JPG, PNG, WebP зураг алга. Эхлээд «Бэлэн зураг»-аар оруулна уу.</p>
        )
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Загвар" htmlFor="ai-preset">
          <Select id="ai-preset" value={preset} onValueChange={(v) => applyPreset(v as AiPresetKey)} options={AI_PRESETS.map((p) => ({ value: p.key, label: p.label }))} />
        </Field>
        <Field label="Хэмжээ" htmlFor="ai-size">
          <Select id="ai-size" value={size} onValueChange={(v) => setSize(v as typeof size)} options={AI_SIZES.map((s) => ({ value: s.value, label: `${s.label} (${s.value})` }))} />
        </Field>
        <Field label="Чанар" htmlFor="ai-quality">
          <Select id="ai-quality" value={quality} onValueChange={(v) => setQuality(v as typeof quality)} options={AI_QUALITIES.map((q) => ({ value: q.value, label: q.label }))} />
        </Field>
        <Field label="Хувилбарын тоо" htmlFor="ai-n">
          <Select id="ai-n" value={String(n)} onValueChange={(v) => setN(Number(v))} options={Array.from({ length: AI_MAX_VARIANTS }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
        </Field>
      </div>

      <Field label="Тайлбар (prompt)" htmlFor="ai-prompt" hint="Англиар бичвэл илүү сайн үр дүн гарна. Барааны нэр, ангилал автоматаар орсон.">
        <Textarea id="ai-prompt" rows={6} value={prompt} maxLength={3000} onChange={(e) => setOwnPrompt(e.target.value)} />
      </Field>
      <CheckRow label="Тунгалаг фон (PNG)" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="w-fit pr-4" />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={generating || saving || prompt.trim().length < 10 || (mode === "edit" && !referenceUrl)} onClick={generate}>
          <Wand2 aria-hidden />
          {generating ? `Үүсгэж байна… ${elapsed}с` : "Үүсгэх"}
        </Button>
        {generating ? <span className="text-xs text-muted-foreground">Ихэвчлэн 20–90 секунд болно. Хуудсаа бүү хаагаарай.</span> : null}
      </div>

      {candidates.length ? (
        <div className="space-y-3 border-t border-hairline pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Үр дүн ({candidates.length}): хадгалах зургаа сонгоно уу</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" disabled={!picked.size || saving} onClick={savePicked}>
                <Check aria-hidden /> Сонгосныг хадгалах ({picked.size})
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => discard(candidates.map((c) => c.path))}>
                <Trash2 aria-hidden /> Бүгдийг устгах
              </Button>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {candidates.map((c, i) => {
              const on = picked.has(c.path);
              return (
                <li key={c.path} className={cn("relative overflow-hidden rounded-lg", on && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}>
                  <button type="button" className="block w-full" onClick={() => togglePick(c.path)} aria-pressed={on} aria-label={`${i + 1}-р хувилбарыг сонгох`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.url} alt="" className="aspect-square w-full bg-[repeating-conic-gradient(#eee_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain" />
                  </button>
                  {on ? (
                    <span className="pointer-events-none absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-cta text-cta-foreground">
                      <Check className="size-4" aria-hidden />
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="on-image absolute right-1.5 top-1.5 flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-danger md:size-7"
                    aria-label={`${i + 1}-р хувилбарыг устгах`}
                    disabled={saving}
                    onClick={() => discard([c.path])}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">Сонгоогүй зураг хадгалагдахгүй бөгөөд хэдэн цагийн дараа автоматаар устна.</p>
        </div>
      ) : null}
    </div>
  );
}
