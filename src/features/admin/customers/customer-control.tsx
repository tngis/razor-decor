"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { Field, Input } from "@/features/admin/ui/input";
import { offline, unsure } from "@/features/admin/ui/offline";
import { Select } from "@/features/admin/ui/select";
import type { Role } from "@/types/domain";
import { adjustPoints, setCustomerRole } from "./actions";
import { ROLE_LABEL, ROLES, formatDelta, formatPoints } from "./labels";

/** What staff may change about a customer: their role (super admin) and their points. */
export function CustomerControl({ userId, role, balance, isSelf, superAdmin }: { userId: string; role: Role; balance: number; isSelf: boolean; superAdmin: boolean }) {
  const [confirm, confirmDialog] = useConfirm();
  const [newRole, setNewRole] = useState(role);
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [savingRole, startRole] = useTransition();
  const [savingPoints, startPoints] = useTransition();
  const busy = savingRole || savingPoints;
  const canEditRole = superAdmin && !isSelf;

  async function saveRole() {
    const ok = await confirm({
      title: "Эрхийг солих уу?",
      description: `«${ROLE_LABEL[role]}» → «${ROLE_LABEL[newRole]}». Ажилтны эрх нь админ хэсэгт хандах эрхийг нээж эсвэл хаадаг.`,
      confirmLabel: "Эрх солих",
      destructive: role !== "customer",
    });
    if (!ok) return;
    startRole(async () => {
      const r = await setCustomerRole({ userId, role: newRole }).catch(offline);
      if ("error" in r) {
        toast.error(r.error);
        setNewRole(role);
      } else toast.success(`Эрх «${ROLE_LABEL[newRole]}» боллоо.`);
    });
  }

  const n = Number(delta);
  const typed = delta.trim() !== "";
  const problem = !typed
    ? ""
    : !Number.isInteger(n)
      ? "Бүхэл тоо оруулна уу."
      : n === 0
        ? "0-ээс өөр тоо оруулна уу."
        : balance + n < 0
          ? `Үлдэгдэл ${formatPoints(balance)}, үүнээс их хасах боломжгүй.`
          : "";
  const reason = note.trim();
  const ready = typed && !problem && reason.length >= 3;

  async function savePoints() {
    if (!ready) return;
    const ok = await confirm({
      title: n > 0 ? "Оноо нэмэх үү?" : "Оноо хасах уу?",
      description: `${formatPoints(balance)} → ${formatPoints(balance + n)} (${formatDelta(n)}). Шалтгаан: «${reason}».`,
      confirmLabel: n > 0 ? "Нэмэх" : "Хасах",
      destructive: n < 0,
    });
    if (!ok) return;
    startPoints(async () => {
      const r = await adjustPoints({ userId, delta: n, note: reason }).catch(unsure);
      if ("error" in r) return void toast.error(r.error);
      toast.success(`Оноо ${formatPoints(balance + n)} боллоо.`);
      setDelta("");
      setNote("");
    });
  }

  return (
    <div className="space-y-4">
      {confirmDialog}
      <Field
        label="Эрх"
        htmlFor="role"
        hint={isSelf ? "Өөрийнхөө эрхийг солих боломжгүй." : superAdmin ? undefined : "Эрхийг зөвхөн супер админ солино."}
      >
        <div className="flex gap-2">
          <Select id="role" value={newRole} onValueChange={(v) => setNewRole(v as Role)} disabled={!canEditRole || busy} options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
          {canEditRole ? (
            <Button variant="secondary" className="h-11 shrink-0 md:h-10" loading={savingRole} disabled={busy || newRole === role} onClick={() => void saveRole()}>
              Солих
            </Button>
          ) : null}
        </div>
      </Field>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void savePoints();
        }}
      >
        <Field label="Оноо засах" htmlFor="points-delta" error={problem || undefined} hint={typed ? `${formatPoints(balance)} → ${formatPoints(balance + n)}${reason.length < 3 ? " · шалтгаанаа бичнэ үү" : ""}` : undefined}>
          <div className="flex gap-2">
            <Input
              id="points-delta"
              type="text"
              inputMode="text"
              autoComplete="off"
              placeholder="+500 эсвэл −500"
              value={delta}
              aria-invalid={!!problem}
              // A real minus sign, as printed in the hint, is typed on some phones.
              onChange={(e) => setDelta(e.target.value.replace(/[−–]/g, "-").replace(/[^\d+-]/g, ""))}
            />
            <Button type="submit" variant="secondary" className="h-11 shrink-0 md:h-10" loading={savingPoints} disabled={busy || !ready}>
              Засах
            </Button>
          </div>
        </Field>
        <Input aria-label="Засах шалтгаан" placeholder="Шалтгаан (заавал)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="text-xs text-muted-foreground">Шалтгаан нь харилцагчийн онооны түүхэнд харагдана.</p>
      </form>
    </div>
  );
}
