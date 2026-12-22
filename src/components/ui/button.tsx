import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "btn-silver transition-[background-position,filter] duration-700",
        outline: "border-[1.5px] border-foreground bg-transparent text-foreground hover:bg-muted",
        secondary: "bg-muted text-foreground hover:bg-border",
        ghost: "text-foreground hover:bg-muted",
        link: "h-auto px-0 underline underline-offset-4 hover:text-muted-foreground",
        danger: "bg-danger text-white hover:bg-danger/85",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-[15px]",
        lg: "h-13 px-7 text-[15px]",
        icon: "size-11",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

/**
 * `loading` puts a spinner over the label and blocks further presses. The
 * label keeps its place, so the button does not change size mid-click
 * (Vonscent LoadingButton). Not for `asChild`.
 */
export function Button({ className, variant, size, block, asChild, loading, ...props }: ButtonProps) {
  if (loading !== undefined && !asChild) {
    const { children, disabled, ...rest } = props;
    return (
      <button className={cn(buttonVariants({ variant, size, block }), "relative", className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
        <span className={cn("inline-flex items-center justify-center gap-2", loading && "invisible")}>{children}</span>
        {loading ? (
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="animate-spin" aria-hidden />
            <span className="sr-only">Түр хүлээнэ үү</span>
          </span>
        ) : null}
      </button>
    );
  }
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
}
