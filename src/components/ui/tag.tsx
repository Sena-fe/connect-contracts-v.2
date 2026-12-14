import * as React from 'react';
import { cn } from '@/lib/utils';

export type TagTone = 'neutral' | 'primary' | 'info' | 'positive' | 'warning' | 'danger';
export type TagAppearance = 'filled' | 'outline';
export type TagSize = 'small' | 'medium' | 'large';

export type TagProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: TagTone;
  appearance?: TagAppearance;
  size?: TagSize;
  icon?: React.ReactNode;
};

const toneClasses: Record<TagTone, Record<TagAppearance, string>> = {
  neutral: {
    filled: 'border-neutral-200 bg-neutral-100 text-neutral-500',
    outline: 'border-neutral-300 bg-transparent text-neutral-500',
  },
  primary: {
    filled: 'border-brand-200 bg-brand-100 text-brand-600',
    outline: 'border-brand-400 bg-transparent text-brand-600',
  },
  info: {
    filled: 'border-feedback-info-200 bg-feedback-info-100 text-feedback-info-600',
    outline: 'border-feedback-info-400 bg-transparent text-feedback-info-600',
  },
  positive: {
    filled: 'border-feedback-positive-200 bg-feedback-positive-100 text-feedback-positive-500',
    outline: 'border-feedback-positive-400 bg-transparent text-feedback-positive-500',
  },
  warning: {
    filled: 'border-feedback-warning-200 bg-feedback-warning-100 text-warning',
    outline: 'border-feedback-warning-400 bg-transparent text-warning',
  },
  danger: {
    filled: 'border-danger/30 bg-danger/10 text-danger',
    outline: 'border-danger bg-transparent text-danger',
  },
};

const sizeClasses: Record<TagSize, string> = {
  small: 'min-h-6 gap-1 px-2 py-0.5 text-xs [&_svg]:size-3',
  medium: 'min-h-7 gap-1.5 px-2.5 py-1 text-xs [&_svg]:size-3.5',
  large: 'min-h-8 gap-2 px-3 py-1.5 text-sm [&_svg]:size-4',
};

export function Tag({ children, tone = 'neutral', appearance = 'filled', size = 'small', icon, className, ...props }: TagProps) {
  return <span
    data-slot="tag"
    data-tone={tone}
    data-appearance={appearance}
    className={cn(
      'inline-flex max-w-full items-center rounded-sm border font-medium leading-none',
      toneClasses[tone][appearance],
      sizeClasses[size],
      className,
    )}
    {...props}
  >
    {icon != null && <span aria-hidden="true" className="inline-flex shrink-0 items-center">{icon}</span>}
    <span className="min-w-0 truncate">{children}</span>
  </span>;
}
