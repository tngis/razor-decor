import { SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/features/admin/ui/button";

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 rounded-lg bg-card p-8 text-center">
      <SearchX className="size-10 text-muted-foreground" aria-hidden />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Ийм бичлэг олдсонгүй</h1>
        <p className="max-w-sm text-pretty text-sm text-muted-foreground">
          Хайж буй захиалга, бараа эсвэл харилцагч устсан байж болно. Холбоосоо шалгаад дахин оролдоно уу.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/admin">Хяналтын самбар руу</Link>
        </Button>
        <Button variant="secondary" asChild>
          <Link href="/admin/orders">Захиалгууд</Link>
        </Button>
      </div>
    </div>
  );
}
