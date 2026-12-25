import { cn } from "@/lib/utils";
import { InfoTip } from "./info-tip";

/** Fields are a filled layer with one hairline; the hairline turns red on `aria-invalid` (field-edge in admin.css). */
export const inputClass =
  "field-edge h-11 w-full min-w-0 rounded-md bg-secondary px-3 text-base placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:h-10 md:text-sm";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "h-auto min-h-24 py-2 md:h-auto", className)} {...props} />;
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium leading-none", className)} {...props} />;
}

export function FieldError({ children, id }: { children?: React.ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-xs text-danger">
      {children}
    </p>
  );
}

export function Field({
  label,
  htmlFor,
  tip,
  hint,
  error,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor: string;
  /** A longer explanation behind an «i» next to the label; `hint` is always in view. */
  tip?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex min-h-3.5 items-center gap-1.5">
        <Label id={`${htmlFor}-label`} htmlFor={htmlFor} className={cn(error && "text-danger")}>
          {label}
        </Label>
        {tip ? <InfoTip className="-my-1">{tip}</InfoTip> : null}
      </div>
      {children}
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <FieldError id={`${htmlFor}-error`}>{error}</FieldError>
    </div>
  );
}
