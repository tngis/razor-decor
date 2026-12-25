import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "./card";

/** One grey bar. The page's own outline while its data loads. */
export function Bone({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted-foreground/18 motion-reduce:animate-none", className)} />;
}

export function PageSpinner({ label = "Ачаалж байна" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
      <Loader2 className="size-8 animate-spin" />
    </div>
  );
}

function Loading({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label} className={cn("space-y-6", className)}>
      {children}
    </div>
  );
}

/** A list page: title, filters, rows. `thumb` for rows that start with a picture. */
export function ListSkeleton({ rows = 8, filters = 4, thumb = false }: { rows?: number; filters?: number; thumb?: boolean }) {
  return (
    <Loading label="Жагсаалт ачаалж байна">
      <Bone className="h-8 w-48" />
      {filters > 0 ? (
        <div className="flex flex-wrap gap-2 rounded-2xl bg-card p-3 md:p-4">
          {Array.from({ length: filters }, (_, i) => (
            <Bone key={i} className="h-10 w-28 rounded-full md:h-8" />
          ))}
        </div>
      ) : null}
      <Card className="space-y-4 p-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4">
            {thumb ? <Bone className="size-12 shrink-0" /> : null}
            <Bone className="h-4 flex-1" />
            <Bone className="h-4 w-20" />
            <Bone className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </Card>
    </Loading>
  );
}

/** One order, customer or request: a wide column and a side column. */
export function DetailSkeleton() {
  return (
    <Loading label="Ачаалж байна">
      <Bone className="h-4 w-32" />
      <div className="flex flex-wrap items-center gap-3">
        <Bone className="h-9 w-56" />
        <Bone className="h-7 w-24 rounded-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Card className="space-y-4 p-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Bone className="size-12 shrink-0" />
              <Bone className="h-4 flex-1" />
              <Bone className="h-4 w-20" />
            </div>
          ))}
        </Card>
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <Card key={i} className="space-y-3 p-5">
              <Bone className="h-4 w-28" />
              <Bone className="h-3.5 w-full" />
              <Bone className="h-3.5 w-2/3" />
            </Card>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** A form in cards: settings, a product, an article. */
export function FormSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <Loading label="Маягт ачаалж байна">
      <Bone className="h-8 w-48" />
      {Array.from({ length: cards }, (_, card) => (
        <Card key={card} className="space-y-5 p-6">
          <Bone className="h-5 w-40" />
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <Bone className="h-3.5 w-24" />
                <Bone className="h-10 w-full" />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </Loading>
  );
}

/** Reports and finance: figures on top, charts under them. */
export function FiguresSkeleton({ figures = 4 }: { figures?: number }) {
  return (
    <Loading label="Тайлан ачаалж байна">
      <Bone className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: figures }, (_, i) => (
          <Card key={i} className="space-y-3 p-5">
            <Bone className="h-3.5 w-24" />
            <Bone className="h-7 w-32" />
          </Card>
        ))}
      </div>
      <Card className="p-6">
        <Bone className="h-64 w-full" />
      </Card>
    </Loading>
  );
}

/** A banner in the making: the bar over it, then the banner itself. */
export function BannerSkeleton() {
  return (
    <Loading label="Баннер ачаалж байна">
      <Bone className="h-15 w-full rounded-lg" />
      <Card className="space-y-6 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Bone className="h-10 w-full" />
          <Bone className="h-10 w-full" />
        </div>
        <Bone className="mx-auto aspect-video w-full max-w-3xl" />
        <Bone className="h-10 w-full" />
      </Card>
    </Loading>
  );
}

/** Cards with a picture, side by side. */
export function CardsSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <Loading label="Ачаалж байна">
      <Bone className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="space-y-3 rounded-lg bg-card p-3">
            <Bone className="aspect-video w-full" />
            <Bone className="h-4 w-2/3" />
            <Bone className="h-3.5 w-1/2" />
            <Bone className="h-9 w-20" />
          </div>
        ))}
      </div>
    </Loading>
  );
}
