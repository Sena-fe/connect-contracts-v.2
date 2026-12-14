import { cn } from "@/lib/utils";

export type FieldControlSize = "large" | "medium" | "small";

const fieldControlSizes: Record<FieldControlSize, string> = {
  large: "h-12 rounded-md px-3.5 text-sm",
  medium: "h-10 rounded-md px-3 text-sm",
  small: "h-8 rounded-md px-2.5 text-xs",
};

export function fieldControlClassName({
  size = "medium",
  invalid = false,
  readOnly = false,
  disabled = false,
  className,
}: {
  size?: FieldControlSize | undefined;
  invalid?: boolean | undefined;
  readOnly?: boolean | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
} = {}) {
  return cn(
    "w-full border bg-background font-normal text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring",
    "[&:not(:disabled):not([readonly]):hover]:border-primary [&:not(:disabled):not([readonly]):hover]:bg-primary-soft",
    "focus-visible:border-primary focus-visible:bg-primary-soft",
    readOnly && "read-only:bg-muted/30 read-only:text-foreground",
    invalid && !readOnly && "border-destructive aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
    disabled && "pointer-events-none cursor-not-allowed bg-muted/30 text-muted-foreground opacity-100",
    fieldControlSizes[size],
    className,
  );
}
