import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Shared by the bare root 404 and the shop's, which keeps the header around it. */
export function NotFoundContent() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <span className="font-display text-7xl font-bold">404</span>
      <h1 className="text-3xl font-semibold">Хуудас олдсонгүй</h1>
      <p className="max-w-md text-muted-foreground">Хайсан хуудас тань устсан эсвэл хаяг буруу байна.</p>
      <form action="/search" className="flex w-full max-w-sm gap-2">
        <input name="q" placeholder="Бүтээгдэхүүн хайх" aria-label="Бүтээгдэхүүн хайх" className="h-11 min-w-0 flex-1 rounded border border-border-strong bg-background px-3" />
        <Button type="submit">Хайх</Button>
      </form>
      <Button variant="outline" asChild>
        <Link href="/">Нүүр хуудас руу буцах</Link>
      </Button>
    </div>
  );
}
