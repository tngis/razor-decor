import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * The admin's button: flat, black in the light theme and white in the dark.
 * Same props as the shop's (components/ui/button), without its liquid metal.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-cta text-cta-foreground hover:bg-cta/88",
        secondary: "bg-secondary text-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
        danger: "bg-danger text-danger-foreground hover:bg-danger/90",
        link: "h-auto px-0 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3",
        md: "h-10 px-5",
        lg: "h-12 px-8 text-base",
        icon: "size-10",
      },
      block: { true: "w-full" },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

/**
 * `loading` puts a spinner over the label and blocks further presses. The
 * label keeps its place, so the button does not change size mid-click.
 */
export function Button({ className, variant, size, block, asChild, loading, disabled, children, ...props }: ButtonProps) {
  const look = cn(buttonVariants({ variant, size, block }), loading !== undefined && "relative", className);
  if (asChild) {
    return (
      <Slot.Root className={look} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button className={look} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading === undefined ? children : <span className={cn("inline-flex items-center justify-center gap-2", loading && "invisible")}>{children}</span>}
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="animate-spin" aria-hidden />
          <span className="sr-only">Түр хүлээнэ үү</span>
        </span>
      ) : null}
    </button>
  );
}
