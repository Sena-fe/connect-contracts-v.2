import * as React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type InputSearchSize = 'large' | 'medium' | 'small' | 'compact';

export type I18nInputSearch = {
  placeholder: string;
  clearButtonLabel: string;
};

export const i18nInputSearchDefault: I18nInputSearch = {
  placeholder: 'Search',
  clearButtonLabel: 'Clear search',
};

export type InputSearchProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size' | 'value' | 'defaultValue' | 'onChange' | 'onClick' | 'prefix'> & {
  size?: InputSearchSize;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  label?: string;
  helperText?: string;
  isDisabled?: boolean;
  prefix?: React.ReactNode | null;
  value?: string;
  defaultValue?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onClear?: () => void;
  i18n?: Partial<I18nInputSearch>;
  inputClassName?: string;
};

const sizeClasses: Record<InputSearchSize, string> = {
  large: 'min-h-12 gap-3 rounded-lg px-4',
  medium: 'min-h-10 gap-2.5 rounded-md px-3',
  small: 'min-h-8 gap-2 rounded-sm px-2.5',
  compact: 'h-9 min-h-9 gap-2 rounded-md px-3',
};

export const InputSearch = React.forwardRef<HTMLInputElement, InputSearchProps>(function InputSearch(
  {
    size = 'large',
    onClick,
    label,
    helperText,
    isDisabled = false,
    disabled = false,
    required = false,
    prefix,
    value,
    defaultValue,
    onChange,
    onClear,
    placeholder,
    i18n,
    inputClassName,
    id,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    ...props
  },
  ref,
) {
  const generatedId = React.useId();
  const inputId = id ?? `input-search-${generatedId}`;
  const helperId = `${inputId}-helper`;
  const isActuallyDisabled = isDisabled || disabled;
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? '');
  const query = isControlled ? value : internalValue;
  const i18nText = { ...i18nInputSearchDefault, ...i18n };
  const renderedHelper = !isActuallyDisabled ? helperText : undefined;
  const describedBy = [ariaDescribedBy, renderedHelper ? helperId : undefined].filter(Boolean).join(' ') || undefined;
  const renderedPrefix = prefix === undefined ? <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : prefix;

  const handleChange: React.ChangeEventHandler<HTMLInputElement> = event => {
    if (!isControlled) setInternalValue(event.currentTarget.value);
    onChange?.(event);
  };

  const handleClear = () => {
    if (!isControlled) setInternalValue('');
    onClear?.();
  };

  return <div className={cn('grid min-w-0 gap-1.5', className)}>
    {label && <label htmlFor={inputId} className="text-sm font-medium">
      {label}{required && <span aria-hidden="true" className="ml-1 text-danger">*</span>}
    </label>}
    <div
      onClick={isActuallyDisabled ? undefined : onClick}
      data-disabled={isActuallyDisabled ? 'true' : undefined}
      className={cn(
        'group/input-search flex w-full items-center border border-input bg-background text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-within:border-primary focus-within:bg-primary-soft focus-within:ring-2 focus-within:ring-ring',
        'data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[disabled=true]:hover:border-input data-[disabled=true]:hover:bg-background',
        sizeClasses[size],
      )}
    >
      {renderedPrefix != null && <span className="inline-flex shrink-0 items-center" aria-hidden={prefix === undefined ? true : undefined}>{renderedPrefix}</span>}
      <input
        {...props}
        id={inputId}
        ref={ref}
        type="search"
        required={required}
        disabled={isActuallyDisabled}
        value={query}
        onChange={handleChange}
        placeholder={placeholder ?? i18nText.placeholder}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={describedBy}
        className={cn(
          'min-w-0 flex-1 appearance-none bg-transparent p-0 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:text-muted-foreground',
          '[&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden',
          inputClassName,
        )}
      />
      {!isActuallyDisabled && query.length > 0 && onClear && <button
        type="button"
        aria-label={i18nText.clearButtonLabel}
        onClick={handleClear}
        className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      ><X className="size-3.5" aria-hidden="true" /></button>}
    </div>
    {renderedHelper && <p id={helperId} className="text-xs text-muted-foreground">{renderedHelper}</p>}
  </div>;
});

InputSearch.displayName = 'InputSearch';
