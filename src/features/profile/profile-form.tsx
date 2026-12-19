"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { updateProfile } from "./actions";
import type { ProfileDetails } from "./queries";
import { GENDER_LABEL, GENDERS, type ProfileFieldErrors, type ProfileInput } from "./schema";
import { useQueryClient } from "@tanstack/react-query";
import { PROFILE_SUMMARY_KEY } from "@/features/account/use-profile-summary";

export function ProfileForm({ profile, today }: { profile: ProfileDetails; today: string }) {
  const [pending, start] = useTransition();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<ProfileFieldErrors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input: ProfileInput = {
      fullName: String(fd.get("fullName") ?? ""),
      email: String(fd.get("email") ?? ""),
      birthday: String(fd.get("birthday") ?? ""),
      gender: String(fd.get("gender") ?? "") as ProfileInput["gender"],
      carMake: String(fd.get("carMake") ?? ""),
      carModel: String(fd.get("carModel") ?? ""),
      carPlate: String(fd.get("carPlate") ?? ""),
    };
    start(async () => {
      const r = await updateProfile(input);
      if ("error" in r) {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.error);
      } else {
        setErrors({});
        toast.success("Мэдээлэл хадгалагдлаа");
        void queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_KEY });
      }
    });
  }

  const err = (k: keyof ProfileInput) => errors[k];
  const aria = (k: keyof ProfileInput) =>
    errors[k] ? { "aria-invalid": true as const, "aria-describedby": `${k}-error` } : {};

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <section className="flex flex-col gap-4 rounded border p-5">
        <h2 className="text-xl font-semibold">Хувийн мэдээлэл</h2>
        <Field label="Овог нэр" htmlFor="fullName" error={err("fullName")}>
          <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={profile.fullName ?? ""} {...aria("fullName")} />
        </Field>
        <Field label="Утасны дугаар" htmlFor="phone" hint="Утасны дугаар нь нэвтрэх нэр тул энд солих боломжгүй. Солих бол бидэнтэй холбогдоно уу.">
          <Input id="phone" value={profile.phone ?? ""} readOnly disabled />
        </Field>
        <Field label="Имэйл (заавал биш)" htmlFor="email" error={err("email")} hint="Баримт, мэдэгдэл илгээхэд ашиглана.">
          <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={profile.email ?? ""} {...aria("email")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Төрсөн өдөр (заавал биш)" htmlFor="birthday" error={err("birthday")}>
            <Input id="birthday" name="birthday" type="date" min="1900-01-01" max={today} defaultValue={profile.birthday ?? ""} {...aria("birthday")} />
          </Field>
          <Field label="Хүйс (заавал биш)" htmlFor="gender" error={err("gender")}>
            <Select id="gender" name="gender" defaultValue={profile.gender ?? ""} {...aria("gender")}>
              <option value="">Сонгоогүй</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>{GENDER_LABEL[g]}</option>
              ))}
            </Select>
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded border p-5">
        <div>
          <h2 className="text-xl font-semibold">Миний машин</h2>
          <p className="text-sm text-muted-foreground">Таны машинд тохирох дугаарын хүрээ, аксессуарыг санал болгоход тусална.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Үйлдвэр" htmlFor="carMake" error={err("carMake")}>
            <Input id="carMake" name="carMake" placeholder="Toyota" defaultValue={profile.carMake ?? ""} {...aria("carMake")} />
          </Field>
          <Field label="Загвар" htmlFor="carModel" error={err("carModel")}>
            <Input id="carModel" name="carModel" placeholder="Land Cruiser 300" defaultValue={profile.carModel ?? ""} {...aria("carModel")} />
          </Field>
        </div>
        <Field label="Улсын дугаар" htmlFor="carPlate" error={err("carPlate")}>
          <Input id="carPlate" name="carPlate" placeholder="1234 УБА" autoCapitalize="characters" defaultValue={profile.carPlate ?? ""} {...aria("carPlate")} />
        </Field>
      </section>

      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? "Хадгалж байна…" : "Хадгалах"}
      </Button>
    </form>
  );
}
