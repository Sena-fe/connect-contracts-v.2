import * as React from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

export type OptionSelectOption = {
  value: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
};

export type OptionSelectProps = Omit<React.ComponentProps<typeof RadioGroup>, "children" | "value" | "defaultValue" | "onValueChange"> & {
  label: string;
  value: string;
  options: readonly OptionSelectOption[];
  onValueChange: (value: string) => void;
  isInvalid?: boolean;
  optionClassName?: string;
};

/** Radio options presented as complete, amber-hoverable selection cards. */
export function OptionSelect({
  label,
  value,
  options,
  onValueChange,
  isInvalid = false,
  className,
  optionClassName,
  ...props
}: OptionSelectProps) {
  const id = React.useId();

  return (
    <RadioGroup
      {...props}
      value={value}
      onValueChange={onValueChange}
      aria-label={label}
      aria-invalid={isInvalid || undefined}
      className={cn("grid gap-2", className)}
    >
      {options.map((option, index) => {
        const optionId = `${id}-${index}`;
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            htmlFor={optionId}
            data-state={selected ? "checked" : "unchecked"}
            className={cn(
              "flex min-h-12 items-center gap-4 rounded-md border border-input bg-background px-4 py-3 transition-colors",
              !option.disabled && "cursor-pointer hover:border-primary hover:bg-primary-soft",
              selected && "border-primary/50",
              isInvalid && !selected && "border-destructive",
              option.disabled && "cursor-not-allowed bg-muted/40 text-muted-foreground opacity-70",
              optionClassName,
            )}
          >
            <RadioGroupItem id={optionId} value={option.value} disabled={option.disabled} aria-labelledby={`${optionId}-title`} aria-describedby={option.description ? `${optionId}-description` : undefined} className="shrink-0 border-muted-foreground/40 text-primary shadow-none focus-visible:ring-ring disabled:border-muted-foreground/20" />
            <span className="grid min-w-0 gap-0.5">
              <span id={`${optionId}-title`} className="text-sm font-medium leading-5">{option.title}</span>
              {option.description && <span id={`${optionId}-description`} className="text-sm font-normal leading-5 text-muted-foreground">{option.description}</span>}
            </span>
          </label>
        );
      })}
    </RadioGroup>
  );
}
