import * as React from "react";
import { Button } from "@/components/ui/button";
import { PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export const DropListContent = React.forwardRef<React.ElementRef<typeof PopoverContent>, React.ComponentPropsWithoutRef<typeof PopoverContent>>(
  ({ className, ...props }, ref) => (
    <PopoverContent ref={ref} className={cn("overflow-hidden p-0", className)} {...props} />
  ),
);
DropListContent.displayName = "DropListContent";

export const dropListOptionSurfaceClassName = "rounded-sm transition-colors hover:bg-primary-soft focus-within:bg-primary-soft";

export type DropListOptionProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-selected"> & {
  selected?: boolean;
};

export const DropListOption = React.forwardRef<HTMLButtonElement, DropListOptionProps>(
  ({ className, selected = false, disabled, ...props }, ref) => (
    <button
      {...props}
      ref={ref}
      type={props.type ?? "button"}
      role="option"
      aria-selected={selected}
      disabled={disabled}
      data-selected={selected || undefined}
      className={cn(
        "flex min-h-9 w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-foreground transition-colors",
        "hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "data-[selected=true]:bg-primary-soft/70",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    />
  ),
);
DropListOption.displayName = "DropListOption";

export type DropListFooterProps = {
  selectionText?: React.ReactNode;
  clearLabel?: string;
  applyLabel?: string;
  onClear?: () => void;
  onApply?: () => void;
  /** Optional tertiary actions, such as creating a supplier. */
  children?: React.ReactNode;
  className?: string;
};

/** Compact shared footer for single, multiple, and grouped option lists. */
export function DropListFooter({
  selectionText,
  clearLabel = "Clear",
  applyLabel = "Apply",
  onClear,
  onApply,
  children,
  className,
}: DropListFooterProps) {
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-2 border-t bg-background px-2.5 py-1.5", className)}>
      <div className="min-w-0 text-xs text-muted-foreground">{selectionText}</div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {children}
        {onClear && <Button type="button" variant="tertiary" outlined={false} size="xSmall" onClick={onClear}>{clearLabel}</Button>}
        {onApply && <Button type="button" variant="primary" size="xSmall" onClick={onApply}>{applyLabel}</Button>}
      </div>
    </div>
  );
}
