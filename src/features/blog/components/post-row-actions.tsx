"use client";

import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteBlogPost, setBlogPostStatus } from "../actions";
import type { BlogStatus } from "../schema";

export function BlogPostRowActions({ id, status }: { id: string; status: BlogStatus }) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true } | { error: string }>, done?: string) =>
    start(async () => {
      const r = await fn();
      if ("error" in r) toast.error(r.error);
      else if (done) toast.success(done);
    });
  const published = status === "published";
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        aria-label={published ? "Ноорог болгох" : "Нийтлэх"}
        title={published ? "Ноорог болгох" : "Нийтлэх"}
        disabled={pending}
        onClick={() => run(() => setBlogPostStatus(id, published ? "draft" : "published"), published ? "Ноорог болголоо" : "Нийтэллээ")}
      >
        {published ? <EyeOff /> : <Eye />}
      </Button>
      <Button variant="ghost" size="sm" aria-label="Засах" asChild>
        <Link href={`/admin/blog/${id}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label="Устгах"
        disabled={pending}
        onClick={() => {
          if (confirm("Энэ нийтлэлийг устгах уу?")) run(() => deleteBlogPost(id), "Устгалаа");
        }}
      >
        <Trash2 className="text-danger" />
      </Button>
    </div>
  );
}
