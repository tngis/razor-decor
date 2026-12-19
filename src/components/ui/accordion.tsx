"use client";

import { ChevronDown } from "lucide-react";
import { Accordion as A } from "radix-ui";
import { cn } from "@/lib/utils";

export function Accordion({
  items,
  defaultOpen,
  className,
}: {
  items: { id: string; title: string; content: React.ReactNode }[];
  defaultOpen?: string;
  className?: string;
}) {
  return (
    <A.Root type="single" collapsible defaultValue={defaultOpen} className={cn("border-t", className)}>
      {items.map((it) => (
        <A.Item key={it.id} value={it.id} className="border-b">
          <A.Header>
            <A.Trigger className="group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-base font-semibold">
              {it.title}
              <ChevronDown className="size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </A.Trigger>
          </A.Header>
          <A.Content className="pb-5 text-[15px] leading-relaxed text-subtle-foreground">{it.content}</A.Content>
        </A.Item>
      ))}
    </A.Root>
  );
}
