import * as React from "react";
import { Info } from "lucide-react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type PillFilterOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode | undefined;
  tone?: "warning" | "danger" | undefined;
  title?: string | undefined;
  description?: React.ReactNode | undefined;
  tooltip?: React.ReactNode | undefined;
  disabled?: boolean | undefined;
  action?: React.ReactNode | undefined;
};

export type PillFilterGroupProps<T extends string> = {
  options: readonly PillFilterOption<T>[];
  value: T | "";
  onValueChange: (value: T) => void;
  allowEmptySelection?: boolean;
  onClear?: () => void;
  ariaLabel: string;
  size?: "small" | "medium";
  className?: string;
};

const pillSizes = {
  small: "min-h-7 px-3 py-1 text-xs",
  medium: "min-h-8 px-3 py-1.5 text-xs",
} as const;

export function PillFilterGroup<T extends string>({
  options,
  value,
  onValueChange,
  allowEmptySelection = false,
  onClear,
  ariaLabel,
  size = "medium",
  className,
}: PillFilterGroupProps<T>) {
  const groupId = React.useId();

  return (
    <TooltipProvider delayDuration={250}>
      <ToggleGroup
        type="single"
        variant="default"
        value={value}
        onValueChange={(nextValue) => {
          if (!nextValue) {
            if (allowEmptySelection) onClear?.();
            return;
          }
          const selected = options.find((option) => option.value === nextValue);
          if (selected) onValueChange(selected.value);
        }}
        aria-label={ariaLabel}
        className={cn("flex flex-wrap items-center justify-start gap-1.5", className)}
      >
        {options.map((option, index) => {
          const helperText = option.tooltip ?? option.description;
          const item = (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              title={helperText ? undefined : option.title}
              aria-describedby={helperText ? `${groupId}-option-${index}-help` : undefined}
              disabled={option.disabled}
              className={cn(
                "h-auto min-w-0 rounded-full border border-input bg-background font-medium text-foreground shadow-none transition-colors hover:border-primary hover:bg-primary-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                "data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary-soft",
                option.tone === "warning" && "data-[state=off]:text-warning data-[state=off]:hover:text-warning",
                option.tone === "danger" && "data-[state=off]:text-danger data-[state=off]:hover:text-danger",
                pillSizes[size],
              )}
            >
              {option.icon != null && <span aria-hidden="true" className="inline-flex shrink-0 items-center">{option.icon}</span>}
              {option.label}
              {option.description && <Info aria-hidden="true" className="size-3.5 shrink-0 text-current opacity-80" />}
            </ToggleGroupItem>
          );
          if (!helperText && !option.action) return item;

          const control = helperText ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex rounded-full" tabIndex={option.disabled ? 0 : undefined}>
                  {item}
                </span>
              </TooltipTrigger>
              <TooltipContent id={`${groupId}-option-${index}-help`} side="top" className="max-w-72 text-xs leading-relaxed">{helperText}</TooltipContent>
            </Tooltip>
          ) : item;

          if (option.action) return <div key={option.value} className="inline-flex items-center gap-1.5">{control}{option.action}</div>;

          // Put TooltipTrigger on a wrapper so Radix tooltip state never replaces
          // ToggleGroupItem's `data-state` used by selected styling.
          return (
            <React.Fragment key={option.value}>{control}</React.Fragment>
          );
        })}
      </ToggleGroup>
    </TooltipProvider>
  );
}
