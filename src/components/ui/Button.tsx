import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary:   "bg-ink text-white hover:bg-moss",
  secondary: "bg-white text-ink ring-1 ring-ink/10 hover:bg-skyglass",
  ghost:     "bg-transparent text-ink hover:bg-white/60",
  danger:    "bg-ember text-white hover:opacity-90",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: Variant;
}

export function Button({ children, className, variant = "primary", ...rest }: Props): React.ReactElement {
  return (
    <button
      className={cn(
        "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        styles[variant],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
