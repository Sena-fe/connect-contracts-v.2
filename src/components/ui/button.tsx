import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:border-primary hover:bg-primary-soft",
        secondary: "bg-primary-soft text-foreground hover:border-primary hover:bg-primary-soft",
        tertiary: "bg-background text-foreground hover:border-primary hover:bg-primary-soft hover:text-accent-foreground",
        ghost: "bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
        inverted: "bg-brand-600 text-white hover:bg-brand-500",
        danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        link: "text-brand-600 underline-offset-4 hover:underline",
      },
      size: {
        xSmall: "h-8 px-3 py-1.5 text-xs",
        small: "h-9 px-3.5 py-2 text-sm",
        medium: "h-10 px-4 py-2 text-sm",
        large: "h-12 px-6 py-3 text-base",
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        "icon-sm": "size-8 p-0",
        "icon-lg": "size-10 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "xSmall",
    },
  },
);

export type ButtonContent = "labelOnly" | "labelIconLeft" | "labelIconRight" | "iconOnly";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isDisabled?: boolean;
  isLoading?: boolean;
  /** Shows the subtle border on tertiary buttons. Defaults to true. */
  outlined?: boolean;
  /** Persistent selected treatment for toggle-like tertiary actions. */
  selected?: boolean;
  /** Selects a canonical icon-and-label layout. Custom children can compose richer content. */
  content?: ButtonContent;
  /** React node used by icon-adorned and icon-only content modes. */
  icon?: React.ReactNode;
  /** Visible label fallback when children are not supplied. */
  label?: string;
}

const iconOnlySizeClass: Partial<Record<NonNullable<ButtonProps["size"]>, string>> = {
  xSmall: "w-8 px-0",
  small: "w-9 px-0",
  medium: "w-10 px-0",
  large: "w-12 px-0",
  default: "w-9 px-0",
  sm: "w-8 px-0",
  lg: "w-10 px-0",
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    className,
    variant,
    size,
    asChild = false,
    isDisabled = false,
    isLoading = false,
    outlined = true,
    selected,
    content,
    icon,
    label,
    children,
    disabled = false,
    "aria-label": ariaLabel,
    ...props
  }, ref) => {
    const Comp = asChild ? Slot : "button";
    const isActuallyDisabled = isDisabled || disabled || isLoading;
    const showLoading = isLoading && !isDisabled && !disabled;
    const visibleLabel = children ?? label;
    const visibleContent = showLoading
      ? <LoaderCircle aria-hidden="true" className="animate-spin" />
      : content === "iconOnly"
        ? icon
        : content === "labelIconLeft"
          ? <>{icon}{visibleLabel}</>
          : content === "labelIconRight"
            ? <>{visibleLabel}{icon}</>
            : visibleLabel;
    // For loading controls, `label` or an explicit aria-label keeps the action named
    // even while its visual label and icon are temporarily hidden.
    const loadingLabel = ariaLabel ?? (typeof children === "string" ? children : children == null ? label : undefined);

    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          variant === "tertiary" && outlined && "border border-input",
          variant === "tertiary" && selected && "border-primary bg-primary-soft text-foreground hover:border-primary hover:bg-primary-soft",
          content === "iconOnly" && iconOnlySizeClass[size ?? "xSmall"],
          className,
        )}
        ref={ref}
        disabled={isActuallyDisabled}
        aria-busy={showLoading || undefined}
        aria-label={showLoading ? loadingLabel : ariaLabel}
        aria-pressed={selected}
        {...props}
      >
        {visibleContent}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export type IconButtonProps = Omit<ButtonProps, "asChild" | "children" | "variant" | "size" | "content" | "icon" | "label" | "aria-label" | "outlined"> & {
  icon: React.ReactNode;
  label: string;
  size?: "xSmall" | "small" | "medium" | "large";
};

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, icon, label, size = "xSmall", ...props }, ref) => (
    <Button
      {...props}
      ref={ref}
      type={props.type ?? "button"}
      variant="tertiary"
      size={size}
      content="iconOnly"
      icon={icon}
      aria-label={label}
      outlined={false}
      className={cn("hover:border-primary hover:bg-primary-soft", className)}
    />
  ),
);
IconButton.displayName = "IconButton";

export { Button, IconButton, buttonVariants };
