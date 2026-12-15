import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "brand" | "primary" | "secondary" | "ghost" | "link" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  /** The one main action on a screen (sign-in screens, landing). */
  brand: "bg-brand text-white hover:brightness-110 shadow-sm",
  primary: "bg-accent text-accent-ink hover:brightness-105 shadow-sm",
  secondary: "bg-surface-2 text-ink hover:bg-surface-3 border border-line",
  ghost: "text-muted hover:text-ink hover:bg-surface-2",
  /** Quiet text action, e.g. "Use a different email". */
  link: "text-brand-text hover:bg-surface-2 font-semibold",
  danger: "bg-urgent text-white hover:brightness-110",
};

const sizes: Record<Size, string> = {
  // Phones get 44px-tall small buttons, the smallest size that is easy to tap
  // (DB-37); from 640px up they stay compact.
  sm: "h-11 sm:h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-4 text-[15px] gap-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", className, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-xl font-medium whitespace-nowrap transition",
        "disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
});

/** Square icon-only button. Always give it an aria-label. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { "aria-label": string }>(
  function IconButton({ className, size = "md", ...props }, ref) {
    return (
      <Button
        ref={ref}
        variant="ghost"
        size={size}
        className={cn(size === "md" ? "w-11 px-0" : "w-11 px-0 sm:w-9", className)}
        {...props}
      />
    );
  },
);
