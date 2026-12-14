import * as React from "react";
import { AlertCircle, X } from "lucide-react";

import { fieldControlClassName, type FieldControlSize } from "@/components/ui/field-control";
import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  fieldSize?: FieldControlSize;
  unstyled?: boolean;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, fieldSize = "medium", unstyled = false, isInvalid = false, isDisabled = false, isReadOnly = false, disabled, readOnly, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const resolvedDisabled = isDisabled || disabled;
    const resolvedReadOnly = isReadOnly || readOnly;
    const resolvedInvalid = isInvalid || ariaInvalid === true || ariaInvalid === "true";

    return (
      <input
        type={type}
        data-slot="input"
        className={unstyled
          ? cn("h-auto min-w-0 rounded-none border-0 bg-transparent p-0 text-sm shadow-none outline-none placeholder:text-muted-foreground focus-visible:bg-transparent focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50", className)
          : fieldControlClassName({
              size: fieldSize,
              invalid: resolvedInvalid,
              readOnly: Boolean(resolvedReadOnly),
              disabled: Boolean(resolvedDisabled),
              // Keep native input layout intact. `display:flex` breaks Chromium's
              // date affordance and can displace its picker indicator.
              className: cn("file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground", className),
            })}
        ref={ref}
        disabled={resolvedDisabled}
        readOnly={resolvedReadOnly}
        aria-invalid={resolvedInvalid || undefined}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export interface InputFieldProps extends Omit<InputProps, "id" | "value" | "defaultValue" | "onChange" | "prefix"> {
  id?: string;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  labelInfo?: React.ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onClear?: () => void;
  clearButtonLabel?: string;
  fieldRef?: React.Ref<HTMLDivElement>;
}

export const InputField = React.forwardRef<HTMLInputElement, InputFieldProps>(
  ({
    id,
    label,
    helperText,
    prefix,
    suffix,
    labelInfo,
    value,
    defaultValue,
    onChange,
    onClear,
    clearButtonLabel = "Clear value",
    fieldRef,
    fieldSize = "large",
    isInvalid = false,
    isDisabled = false,
    isReadOnly = false,
    disabled = false,
    readOnly = false,
    required = false,
    maxLength,
    className,
    type = "text",
    "aria-label": ariaLabel,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    ...inputProps
  }, forwardedRef) => {
    const generatedId = React.useId();
    const inputId = id ?? `input-${generatedId}`;
    const helperId = `${inputId}-helper`;
    const inputRef = React.useRef<HTMLInputElement>(null);
    const isControlled = value !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue ?? "");
    const currentValue = isControlled ? value : uncontrolledValue;
    const resolvedDisabled = isDisabled || disabled;
    const resolvedReadOnly = isReadOnly || readOnly;
    const resolvedInvalid = isInvalid || ariaInvalid === true || ariaInvalid === "true";
    const showHelper = (Boolean(helperText) || maxLength != null) && !resolvedDisabled;
    const describedBy = [ariaDescribedBy, showHelper ? helperId : undefined].filter(Boolean).join(" ") || undefined;

    React.useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);

    const handleChange: React.ChangeEventHandler<HTMLInputElement> = (event) => {
      if (!isControlled) setUncontrolledValue(event.currentTarget.value);
      onChange?.(event);
    };

    const handleClear = () => {
      if (!isControlled) setUncontrolledValue("");
      onClear?.();
      inputRef.current?.focus();
    };

    return (
      <div ref={fieldRef} className="grid min-w-0 gap-1.5">
        {label != null && (
          <label htmlFor={inputId} className={cn("flex min-h-5 items-center gap-1.5 text-sm font-medium", resolvedDisabled && "text-muted-foreground")}>
            <span>{label}{required && <span aria-hidden="true" className="ml-1 text-destructive">*</span>}</span>
            {labelInfo}
          </label>
        )}
        <div className={cn(
          fieldControlClassName({ size: fieldSize, invalid: resolvedInvalid, readOnly: resolvedReadOnly, disabled: resolvedDisabled }),
          "flex items-center gap-2 px-3 focus-within:border-primary focus-within:bg-primary-soft focus-within:ring-2 focus-within:ring-ring",
          className,
        )}>
          {prefix != null && <span aria-hidden="true" className="shrink-0 text-muted-foreground">{prefix}</span>}
          <input
            {...inputProps}
            ref={inputRef}
            id={inputId}
            type={type}
            value={currentValue}
            onChange={handleChange}
            disabled={resolvedDisabled}
            readOnly={resolvedReadOnly}
            required={required}
            maxLength={maxLength}
            aria-label={ariaLabel}
            aria-invalid={resolvedInvalid || undefined}
            aria-describedby={describedBy}
            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:text-muted-foreground"
          />
          {suffix != null && <span aria-hidden="true" className="shrink-0 text-muted-foreground">{suffix}</span>}
          {onClear && currentValue.length > 0 && !resolvedDisabled && !resolvedReadOnly && (
            <button type="button" aria-label={clearButtonLabel} onClick={handleClear} className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary-soft hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>
        {showHelper && (
          <div id={helperId} className={cn("flex min-h-4 items-start justify-between gap-3 text-xs leading-4", resolvedInvalid ? "text-destructive" : "text-muted-foreground")}>
            <span className="flex min-w-0 items-start gap-1">{resolvedInvalid && <AlertCircle aria-hidden="true" className="mt-0.5 size-3 shrink-0" />}{helperText}</span>
            {maxLength != null && <span className="shrink-0 tabular-nums">{currentValue.length}/{maxLength}</span>}
          </div>
        )}
      </div>
    );
  },
);
InputField.displayName = "InputField";

export { Input };
