import Link from "next/link";
import type { Role } from "@/types/domain";

/** A part of the shop is switched off: what that means, and the way to the switch for the one who may use it. */
export function SwitchedOff({ role, children }: { role: Role; children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-2xl bg-warning/15 px-4 py-3 text-sm">
      {children}{" "}
      {role === "super_admin" ? (
        <Link href="/admin/feature-flags" className="font-medium underline underline-offset-4">
          Тохиргоо нээх
        </Link>
      ) : (
        "Супер админ асаана."
      )}
    </p>
  );
}
