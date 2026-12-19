"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import type { Role } from "@/types/domain";
import { setCustomerRole } from "./actions";
import { ROLE_LABEL, ROLES } from "./labels";

export function RoleForm({ userId, role, isSelf }: { userId: string; role: Role; isSelf: boolean }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState<Role>(role);

  return (
    <form
      className="flex flex-col gap-4 rounded border p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (value === role) return;
        if (!confirm(`Эрхийг "${ROLE_LABEL[value]}" болгох уу?`)) return;
        start(async () => {
          const r = await setCustomerRole({ userId, role: value });
          if ("error" in r) {
            toast.error(r.error);
            setValue(role);
          } else toast.success("Эрх шинэчлэгдлээ");
        });
      }}
    >
      <h2 className="text-xl font-semibold">Эрх</h2>
      <Field label="Хэрэглэгчийн эрх" htmlFor="role" hint={isSelf ? "Өөрийнхөө эрхийг бууруулах боломжгүй" : "Оператор, super admin нь админ хэсэгт нэвтэрнэ"}>
        <Select id="role" value={value} onChange={(e) => setValue(e.target.value as Role)} disabled={pending || isSelf}>
          {ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </Select>
      </Field>
      <Button type="submit" variant="outline" disabled={pending || isSelf || value === role}>
        {pending ? "Хадгалж байна…" : "Эрх солих"}
      </Button>
    </form>
  );
}
