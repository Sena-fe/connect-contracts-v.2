import * as React from 'react';
import { cn } from '@/lib/utils';

export type HeadingAppearance = 'ghost' | 'filled';
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeadingProps = React.HTMLAttributes<HTMLDivElement> & {
  appearance?: HeadingAppearance;
};

export function Heading({ appearance = 'ghost', className, ...props }: HeadingProps) {
  return <div
    data-slot="heading"
    data-appearance={appearance}
    className={cn(
      'flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2',
      appearance === 'filled' && 'rounded-lg bg-card p-content sm:p-6',
      className,
    )}
    {...props}
  />;
}

export function HeadingContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="heading-content" className={cn('min-w-0 flex-1', className)} {...props} />;
}

const headingElements: Record<HeadingLevel, 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'> = {
  1: 'h1', 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h5', 6: 'h6',
};

const headingSizes: Record<HeadingLevel, string> = {
  1: 'font-heading text-page-title tracking-tight',
  2: 'font-heading text-page-title-compact tracking-tight',
  3: 'font-heading text-section-title tracking-tight',
  4: 'font-heading text-body font-semibold',
  5: 'font-heading text-body font-semibold',
  6: 'font-heading text-support font-semibold',
};

export function HeadingTitle({ level = 1, className, ...props }: React.HTMLAttributes<HTMLHeadingElement> & { level?: HeadingLevel }) {
  const Element = headingElements[level];
  return <Element data-slot="heading-title" className={cn(headingSizes[level], className)} {...props} />;
}

export function HeadingDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="heading-description" className={cn('mt-1 max-w-3xl text-body text-muted-foreground', className)} {...props} />;
}

export function HeadingBreadcrumb({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <nav data-slot="heading-breadcrumb" aria-label="Breadcrumb" className={cn('mb-2 text-support text-muted-foreground', className)} {...props} />;
}

export function HeadingStatus({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span data-slot="heading-status" className={cn('inline-flex shrink-0 items-center gap-2', className)} {...props} />;
}

export function HeadingIcon({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span data-slot="heading-icon" className={cn('inline-flex shrink-0 items-center', className)} {...props} />;
}

export function HeadingActions({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="heading-actions" className={cn('flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0', className)} {...props} />;
}
