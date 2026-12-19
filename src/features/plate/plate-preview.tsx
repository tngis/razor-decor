import { cn } from "@/lib/utils";

const COLORS: Record<string, { bg: string; fg: string; hole: string }> = {
  Хар: { bg: "#111111", fg: "#FFFFFF", hole: "#5A5A56" },
  Цагаан: { bg: "#FAFAF7", fg: "#111111", hole: "#B8B8B3" },
  Ган: { bg: "linear-gradient(135deg,#E4E4E0,#B3B3AE 55%,#D9D9D5)", fg: "#141414", hole: "#7C7C77" },
};

/** Approximate plate preview, rendered from the same inputs the factory receives. */
export function PlatePreview({
  color,
  mainText,
  subText,
  logoUrl,
  layout = "left",
  className,
}: {
  color?: string;
  mainText: string;
  subText?: string;
  logoUrl?: string | null;
  layout?: "left" | "top";
  className?: string;
}) {
  const c = COLORS[color ?? "Хар"] ?? COLORS["Хар"];
  const len = mainText.length;
  const scale = (len <= 9 ? 1 : len <= 11 ? 0.84 : 0.7) * (logoUrl && layout === "left" ? 0.88 : 1);
  return (
    <div className={cn("flex aspect-square items-center justify-center rounded bg-muted p-6", className)}>
      <div
        className="relative flex aspect-[10/3] w-full max-w-[560px] items-center justify-center rounded-md px-[6%] shadow-[0_12px_30px_rgba(0,0,0,0.25)]"
        style={{ background: c.bg, color: c.fg, containerType: "inline-size" }}
        role="img"
        aria-label={`Хавтангийн preview: ${mainText || "бичвэргүй"}${subText ? `, ${subText}` : ""}`}
      >
        {[
          "left-[3%] top-[10%]",
          "right-[3%] top-[10%]",
          "left-[3%] bottom-[10%]",
          "right-[3%] bottom-[10%]",
        ].map((pos) => (
          <span key={pos} className={cn("absolute size-[2.2%] rounded-full", pos)} style={{ background: c.hole }} aria-hidden />
        ))}
        <div className={cn("flex items-center gap-[3cqw]", layout === "top" && logoUrl ? "flex-col gap-[1cqw]" : "")}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className={layout === "top" ? "h-[8cqw] w-auto" : "h-[14cqw] w-auto"} />
          ) : null}
          <div className="flex flex-col items-center leading-none">
            <span className="font-display font-bold tracking-[0.04em]" style={{ fontSize: `${12 * scale}cqw` }}>
              {mainText || "0000 0000"}
            </span>
            {subText ? (
              <span className="mt-[1.4cqw] text-center font-medium" style={{ fontSize: "3.4cqw" }}>
                {subText}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
