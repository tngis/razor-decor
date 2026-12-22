import { Container } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function ProsePage({ title, lead, className, children }: { title: string; lead?: string; /** For another max-w. */ className?: string; children: React.ReactNode }) {
  return (
    <Container className={cn("flex max-w-3xl flex-col gap-6 py-10 md:py-14", className)}>
      <h1 className="text-[34px] font-bold md:text-[44px]">{title}</h1>
      {lead ? <p className="text-lg text-muted-foreground">{lead}</p> : null}
      <div className="flex flex-col gap-4 text-[16px] leading-relaxed [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </Container>
  );
}
