import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TertiaryToggleButtonProps = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  trailing?: React.ReactNode;
  disabled?: boolean;
  className?: string;
};

export function TertiaryToggleButton({
  label,
  checked,
  onCheckedChange,
  trailing,
  disabled = false,
  className,
}: TertiaryToggleButtonProps) {
  return (
    <Button
      type="button"
      variant="tertiary"
      size="xSmall"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn("gap-2", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
          checked ? "bg-primary" : "bg-muted",
        )}
      >
        <span
          className={cn(
            "size-3 rounded-full border border-border bg-background transition-transform",
            checked ? "translate-x-3" : "translate-x-0",
          )}
        />
      </span>
      <span>{label}</span>
      {trailing != null && <span className="tabular-nums text-muted-foreground">{trailing}</span>}
    </Button>
  );
}
