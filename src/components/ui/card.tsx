import * as React from "react";

import { cn } from "@/lib/utils";

export type CardOrientation = "vertical" | "horizontal";

export type CardProps = React.HTMLAttributes<HTMLDivElement> & {
  orientation?: CardOrientation;
  hasBorder?: boolean;
  selected?: boolean;
};

const CardOrientationContext = React.createContext<CardOrientation>("vertical");

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, orientation = "vertical", hasBorder = true, selected = false, onClick, ...props }, ref) => {
    const border = selected
      ? "border border-primary"
      : hasBorder
        ? "border border-border"
        : onClick
          ? "border border-transparent hover:border-primary"
          : "border-0";
    const interactive = typeof onClick === "function";

    return (
      <CardOrientationContext.Provider value={orientation}>
        <div
          ref={ref}
          data-slot="card"
          data-orientation={orientation}
          data-selected={selected ? "true" : undefined}
          className={cn(
            "min-w-0 rounded-xl bg-card text-card-foreground transition-colors",
            orientation === "vertical" ? "flex flex-col" : "flex flex-col sm:flex-row sm:items-stretch",
            border,
            selected && "bg-primary-soft/40",
            interactive && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:border-primary hover:bg-primary-soft",
            className,
          )}
          onClick={onClick}
          {...props}
        />
      </CardOrientationContext.Provider>
    );
  },
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const orientation = React.useContext(CardOrientationContext);
    return (
      <div
        ref={ref}
        data-slot="card-header"
        className={cn(
          "flex min-w-0 flex-col gap-1.5",
          orientation === "vertical"
            ? "shrink-0 p-6"
            : "shrink-0 border-b p-4 sm:w-52 sm:border-b-0 sm:border-r",
          className,
        )}
        {...props}
      />
    );
  },
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-title"
      className={cn("line-clamp-2 font-semibold leading-6 tracking-tight", className)}
      {...props}
    />
  ),
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-description"
      className={cn("line-clamp-1 text-sm text-muted-foreground", className)}
      {...props}
    />
  ),
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const orientation = React.useContext(CardOrientationContext);
    return (
      <div
        ref={ref}
        data-slot="card-content"
        className={cn(
          "min-h-0 min-w-0 flex-1 overflow-y-auto",
          orientation === "vertical"
            ? "p-6 pt-0"
            : "flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4",
          className,
        )}
        {...props}
      />
    );
  },
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const orientation = React.useContext(CardOrientationContext);
    return (
      <div
        ref={ref}
        data-slot="card-footer"
        className={cn(
          "flex shrink-0 flex-wrap items-center gap-3",
          orientation === "vertical"
            ? "p-6 pt-0"
            : "justify-between border-t p-4 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0",
          className,
        )}
        {...props}
      />
    );
  },
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
