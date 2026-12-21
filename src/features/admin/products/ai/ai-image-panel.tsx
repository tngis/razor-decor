"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Loader2, Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { discardAiImages, getAiImageStatus, saveAiImages } from "../actions";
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

type Status = { configured: boolean; context: AiProductContext } | null;
type Mode = "generate" | "edit";

const EDITABLE = /\.(png|jpe?g|webp)(\?|$)/i;

export function AiImagePanel({
  productId,
  productName,
  images,
  draft,
}: {
  productId: string;
  productName: string;
  /** Current product images (public URLs), usable as edit references. */
  images: { id: string; url: string }[];
  /** New-product form: productId is the draft id; prompts use the live form values and picks go to onSaved. */
  draft?: { context: AiProductContext; onSaved: (images: { path: string; url: string }[]) => void };
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("generate");
  const [preset, setPreset] = useState<AiPresetKey>("packshot");
  const [prompt, setPrompt] = useState("");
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

  const editable = images.filter((i) => EDITABLE.test(i.url));
  // Read inside the status effect without re-running it on every keystroke of the form.
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  });

  useEffect(() => {
    if (!open || status || loadError) return;
    let alive = true;
    getAiImageStatus(productId).then((r) => {
      if (!alive) return;
      if ("error" in r) setLoadError(r.error);
      else {
        setStatus({ configured: r.configured, context: r.context });
        setPrompt(buildAiPrompt("packshot", "generate", draftRef.current?.context ?? r.context));
      }
    });
    return () => {
      alive = false;
    };
  }, [open, status, loadError, productId]);

  useEffect(() => {
    if (!generating) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [generating]);

  const ctx = draft?.context ?? status?.context ?? { name: productName, category: null, shortDescription: null };

  function applyPreset(key: AiPresetKey, m: Mode = mode) {
    setPreset(key);
    setTransparent(!!AI_PRESETS.find((p) => p.key === key)?.transparent);
    setPrompt(buildAiPrompt(key, m, ctx));
  }

  function switchMode(m: Mode) {
    setMode(m);
    if (m === "edit" && !referenceUrl && editable[0]) setReferenceUrl(editable[0].url);
    setPrompt(buildAiPrompt(preset, m, ctx));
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
        draft: Boolean(draft),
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
      const r = await saveAiImages({ productId, paths, alt: productName, draft: Boolean(draft) });
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      draft?.onSaved(r.images);
      toast.success(`${r.saved} зураг бараанд нэмэгдлээ`);
      setCandidates((c) => c.filter((x) => !paths.includes(x.path)));
      setPicked(new Set());
    });
  }

  function discard(paths: string[]) {
    if (!paths.length) return;
    startSave(async () => {
      const r = await discardAiImages({ productId, paths });
      if ("error" in r) toast.error(r.error);
      setCandidates((c) => c.filter((x) => !paths.includes(x.path)));
      setPicked((s) => new Set([...s].filter((p) => !paths.includes(p))));
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-dashed p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4" aria-hidden /> AI зураг үүсгэх
          </h3>
          <p className="text-sm text-muted-foreground">Текстээс эсвэл одоо байгаа зургаас шинэ хувилбар үүсгээд, сонгосноо л хадгална.</p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Хураах" : "Нээх"}
        </Button>
      </div>

      {!open ? null : loadError ? (
        <p className="text-sm text-danger">{loadError}</p>
      ) : !status ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Ачаалж байна…
        </p>
      ) : !status.configured ? (
        <div className="rounded bg-muted p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">AI зураг үүсгэх идэвхгүй байна</p>
          <p className="mt-1">
            Серверийн орчинд <code className="rounded bg-background px-1">OPENAI_API_KEY</code> тохируулаагүй байна. Түлхүүрийг нэмж серверээ дахин
            асаасны дараа энэ хэсэг ажиллана. Зураг хуулах болон бусад засвар хэвийн ажиллана.
          </p>
        </div>
      ) : (
        <>
          <div className="flex gap-1 rounded bg-muted p-1 text-sm" role="tablist">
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
                className={cn("flex-1 rounded px-3 py-1.5", mode === m ? "bg-background font-semibold shadow-sm" : "text-muted-foreground")}
                onClick={() => switchMode(m)}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "edit" ? (
            editable.length ? (
              <div className="flex flex-col gap-1.5">
                <Label>Лавлах зураг</Label>
                <div className="flex flex-wrap gap-2">
                  {editable.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setReferenceUrl(img.url)}
                      className={cn("overflow-hidden rounded border-2", referenceUrl === img.url ? "border-foreground" : "border-transparent opacity-70")}
                      aria-pressed={referenceUrl === img.url}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt="" className="size-16 object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="rounded bg-muted p-3 text-sm text-muted-foreground">Засварлах JPG/PNG/WEBP зураг алга. Эхлээд зураг хуулна уу.</p>
            )
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-preset">Загвар</Label>
              <Select id="ai-preset" value={preset} onChange={(e) => applyPreset(e.target.value as AiPresetKey)}>
                {AI_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-size">Хэмжээ</Label>
              <Select id="ai-size" value={size} onChange={(e) => setSize(e.target.value as AiGenerateInput["size"])}>
                {AI_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label} ({s.value})</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-quality">Чанар</Label>
              <Select id="ai-quality" value={quality} onChange={(e) => setQuality(e.target.value as typeof quality)}>
                {AI_QUALITIES.map((q) => (
                  <option key={q.value} value={q.value}>{q.label}</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-n">Хувилбарын тоо</Label>
              <Select id="ai-n" value={n} onChange={(e) => setN(Number(e.target.value))}>
                {Array.from({ length: AI_MAX_VARIANTS }, (_, i) => i + 1).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ai-prompt">Тайлбар (prompt)</Label>
            <Textarea id="ai-prompt" rows={6} value={prompt} maxLength={3000} onChange={(e) => setPrompt(e.target.value)} className="text-sm" />
            <p className="text-xs text-muted-foreground">Англиар бичвэл илүү сайн үр дүн гарна. Барааны нэр, ангилал автоматаар орсон.</p>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
            Тунгалаг фон (PNG)
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" size="sm" disabled={generating || saving || prompt.trim().length < 10 || (mode === "edit" && !referenceUrl)} onClick={generate}>
              {generating ? <Loader2 className="animate-spin" aria-hidden /> : <Wand2 aria-hidden />}
              {generating ? `Үүсгэж байна… ${elapsed}с` : "Үүсгэх"}
            </Button>
            {generating ? <span className="text-xs text-muted-foreground">Ихэвчлэн 20–90 секунд болно. Хуудсаа бүү хаагаарай.</span> : null}
          </div>

          {candidates.length ? (
            <div className="flex flex-col gap-3 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Үр дүн ({candidates.length}) · хадгалах зургаа сонгоно уу</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" disabled={!picked.size || saving} onClick={savePicked}>
                    <Check aria-hidden /> Сонгосныг хадгалах ({picked.size})
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => discard(candidates.map((c) => c.path))}>
                    <Trash2 aria-hidden /> Бүгдийг устгах
                  </Button>
                </div>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {candidates.map((c) => {
                  const on = picked.has(c.path);
                  return (
                    <li key={c.path} className={cn("relative overflow-hidden rounded border-2", on ? "border-foreground" : "border-transparent")}>
                      <button type="button" className="block w-full" onClick={() => togglePick(c.path)} aria-pressed={on} aria-label={on ? "Сонголтыг цуцлах" : "Сонгох"}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={c.url}
                          alt=""
                          className="aspect-square w-full bg-[repeating-conic-gradient(#eee_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain"
                        />
                      </button>
                      {on ? (
                        <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-foreground text-background">
                          <Check className="size-4" aria-hidden />
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className="absolute right-2 top-2 rounded bg-background/90 p-1"
                        aria-label="Устгах"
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
        </>
      )}
    </div>
  );
}
