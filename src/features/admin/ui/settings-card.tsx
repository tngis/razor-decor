"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card } from "./card";
import { useLeaveGuard } from "./form-parts";
import { offline } from "./offline";

type Result = { ok: true } | { error: string };

const UNSAVED = <Badge tone="warning">Хадгалаагүй</Badge>;

/**
 * One section of settings: what is typed, what was last saved, and whether the
 * two differ. A page has several of these, each with its own save button, so
 * each has to say for itself what is still unsaved.
 */
export function useSettings<T extends object, D>(
  initial: T | (() => T),
  parse: (value: T) => { success: true; data: D } | { success: false; error: z.ZodError },
  onSave: (data: D) => Promise<Result>,
) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(value));
  // By the path of the value that is wrong: «email», «zones.0.name».
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, start] = useTransition();
  const dirty = JSON.stringify(value) !== saved;
  const leaveDialog = useLeaveGuard(dirty);

  function set(patch: Partial<T>) {
    setValue((v) => ({ ...v, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([path]) => !(path.split(".")[0] in patch))));
  }

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || saving) return;
    const parsed = parse(value);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
      setErrors(next);
      const first = Object.keys(next)[0];
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    // Begun here, not in the transition: what `onSave` puts on the screen would wait there until the server has answered.
    const answer = onSave(parsed.data).catch(offline);
    start(async () => {
      const r = await answer;
      if ("error" in r) return void toast.error(r.error);
      setSaved(JSON.stringify(value));
      toast.success("Хадгаллаа.");
    });
  }

  return { value, set, errors, card: { dirty, saving, onSubmit: save, leaveDialog } };
}

/**
 * The button says «Хадгалсан» and rests while there is nothing to save.
 * `actions` are what the card does at once, without that button.
 */
export function SettingsCard({
  title,
  badge,
  actions,
  savedAt,
  dirty,
  saving,
  onSubmit,
  leaveDialog,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  savedAt?: string | null;
  dirty: boolean;
  saving: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  leaveDialog: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      {leaveDialog}
      <form onSubmit={onSubmit} noValidate className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className={cn("flex min-w-0 items-center gap-2", actions && "flex-1 basis-48 flex-wrap")}>
            <h2 className="wrap-anywhere text-lg font-semibold">{title}</h2>
            {badge}
            {actions && dirty ? UNSAVED : null}
          </div>
          {actions ? <div className="-mx-2 flex shrink-0 items-center">{actions}</div> : dirty ? UNSAVED : null}
        </div>
        {children}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" variant={dirty ? "primary" : "secondary"} disabled={!dirty} loading={saving}>
            {dirty ? "Хадгалах" : "Хадгалсан"}
          </Button>
          {savedAt ? <span className="text-xs tabular-nums text-muted-foreground">Сүүлд хадгалсан: {formatDateTime(savedAt)}</span> : null}
        </div>
      </form>
    </Card>
  );
}
