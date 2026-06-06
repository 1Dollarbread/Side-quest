import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helper?: string;
  icon?: ReactNode;
}

export function Field({ label, helper, icon, className, id, ...rest }: Props): React.ReactElement {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="grid gap-1.5">
      <label htmlFor={inputId} className="text-sm font-semibold text-ink">{label}</label>
      <span className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40">{icon}</span>
        )}
        <input
          id={inputId}
          className={cn(
            "focus-ring min-h-11 w-full rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-base text-ink shadow-sm placeholder:text-ink/30 transition",
            icon ? "pl-10" : "",
            className
          )}
          {...rest}
        />
      </span>
      {helper && <span className="text-xs text-ink/50">{helper}</span>}
    </div>
  );
}
