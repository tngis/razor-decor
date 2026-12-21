"use client";

import { Field, Input, Select } from "@/components/ui/input";
import { AIMAGS, UB_NAME, childLabel, childrenOf, formatKhoroo, khoroosOf } from "@/lib/geo/locations";
import type { ShipAddress } from "../address";

export type AddressErrors = Partial<Record<keyof ShipAddress, string>>;

export const EMPTY_ADDRESS: ShipAddress = { city: UB_NAME, district: "", khoroo: null, detail: "" };

/** Хот/аймаг → дүүрэг/сум → хороо → дэлгэрэнгүй. `remote` hides the door detail (parcel goes by bus). */
export function AddressFields({
  value,
  onChange,
  errors = {},
  remote = false,
  idPrefix = "addr",
}: {
  value: ShipAddress;
  onChange: (next: ShipAddress) => void;
  errors?: AddressErrors;
  remote?: boolean;
  idPrefix?: string;
}) {
  const districts = childrenOf(value.city);
  const khoroos = khoroosOf(value.city, value.district);
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Хот / Аймаг" htmlFor={id("city")} error={errors.city}>
        <Select
          id={id("city")}
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value, district: "", khoroo: null })}
          aria-invalid={!!errors.city}
        >
          <option value="">Сонгох</option>
          {AIMAGS.map((a) => (
            <option key={a.code} value={a.name}>
              {a.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={childLabel(value.city)} htmlFor={id("district")} error={errors.district}>
        <Select
          id={id("district")}
          value={value.district}
          disabled={!districts.length}
          onChange={(e) => onChange({ ...value, district: e.target.value, khoroo: null })}
          aria-invalid={!!errors.district}
        >
          <option value="">Сонгох</option>
          {districts.map((d) => (
            <option key={d.code} value={d.name}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      {khoroos.length ? (
        <Field label="Хороо" htmlFor={id("khoroo")} error={errors.khoroo}>
          <Select
            id={id("khoroo")}
            value={value.khoroo ?? ""}
            onChange={(e) => onChange({ ...value, khoroo: e.target.value ? Number(e.target.value) : null })}
            aria-invalid={!!errors.khoroo}
          >
            <option value="">Сонгох</option>
            {khoroos.map((n) => (
              <option key={n} value={n}>
                {formatKhoroo(n)}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      {remote ? null : (
        <Field label="Дэлгэрэнгүй хаяг" htmlFor={id("detail")} hint="Байр, орц, давхар, тоот" error={errors.detail} className={khoroos.length ? undefined : "sm:col-span-2"}>
          <Input
            id={id("detail")}
            autoComplete="street-address"
            placeholder="45-р байр, 2-р орц, 12 тоот"
            maxLength={300}
            value={value.detail}
            onChange={(e) => onChange({ ...value, detail: e.target.value })}
            aria-invalid={!!errors.detail}
          />
        </Field>
      )}
    </div>
  );
}

export function validateAddress(a: ShipAddress, remote: boolean): AddressErrors {
  const e: AddressErrors = {};
  if (!a.city) e.city = "Хот / аймгаа сонгоно уу";
  if (!a.district) e.district = `${childLabel(a.city)}аа сонгоно уу`;
  if (a.city && a.district && khoroosOf(a.city, a.district).length && !a.khoroo) e.khoroo = "Хороогоо сонгоно уу";
  if (!remote && a.detail.trim().length < 3) e.detail = "Байр, орц, тоотоо оруулна уу";
  return e;
}
