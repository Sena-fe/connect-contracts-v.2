import * as React from "react";

import { fieldControlClassName } from "@/components/ui/field-control";
import { cn } from "@/lib/utils";

type TextareaProps = React.ComponentProps<"textarea"> & {
  unstyled?: boolean;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
};

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, unstyled = false, isInvalid = false, isDisabled = false, isReadOnly = false, disabled, readOnly, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const resolvedDisabled = isDisabled || disabled;
    const resolvedReadOnly = isReadOnly || readOnly;
    const resolvedInvalid = isInvalid || ariaInvalid === true || ariaInvalid === "true";

    return (
      <textarea
        data-slot="textarea"
        className={unstyled
          ? cn("h-auto min-h-[60px] min-w-0 rounded-none border-0 bg-transparent p-0 text-sm shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50", className)
          : cn(fieldControlClassName({ invalid: resolvedInvalid, readOnly: resolvedReadOnly, disabled: resolvedDisabled, className: "h-auto min-h-[60px] resize-y px-3 py-2" }), className)}
        ref={ref}
        disabled={resolvedDisabled}
        readOnly={resolvedReadOnly}
        aria-invalid={resolvedInvalid || undefined}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
