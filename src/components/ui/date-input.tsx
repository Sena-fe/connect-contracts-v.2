import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type DateInputProps = Omit<InputProps, "type"> & {
  calendarButtonLabel?: string;
};

/** Date field with a stable, keyboard-accessible calendar action across browsers. */
export const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  ({ className, calendarButtonLabel = "Open calendar", disabled, isDisabled, onClick, ...props }, forwardedRef) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);
    const openPicker = () => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      try {
        input.showPicker();
      } catch {
        // The native picker can be unavailable in some browser/permission contexts.
      }
    };

    return (
      <div className={cn("relative w-full", className)}>
        <Input
          {...props}
          ref={inputRef}
          type="date"
          disabled={disabled || isDisabled}
          className="date-input-native pr-11"
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented) openPicker();
          }}
        />
        <Button
          type="button"
          variant="tertiary"
          size="xSmall"
          aria-label={calendarButtonLabel}
          disabled={disabled || isDisabled}
          onClick={openPicker}
          className="absolute right-1 top-1/2 size-8 -translate-y-1/2 p-0"
        ><CalendarDays aria-hidden="true" className="size-4" /></Button>
      </div>
    );
  },
);
DateInput.displayName = "DateInput";
