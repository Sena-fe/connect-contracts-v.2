"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn("relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full", className)}
    {...props}
  />
));
Avatar.displayName = AvatarPrimitive.Root.displayName;

const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image
    ref={ref}
    className={cn("aspect-square h-full w-full", className)}
    {...props}
  />
));
AvatarImage.displayName = AvatarPrimitive.Image.displayName;

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn(
      "flex h-full w-full items-center justify-center rounded-full bg-muted",
      className,
    )}
    {...props}
  />
));
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName;

type AvatarSize = "xSmall" | "small" | "medium" | "large" | "xLarge";
type AvatarBadgeTone = "positive" | "warning" | "danger" | "info";

type IdentityAvatarProps = {
  name: string;
  src?: string;
  initials?: string;
  icon?: React.ReactNode;
  size?: AvatarSize;
  showName?: boolean;
  badge?: AvatarBadgeTone;
  ariaLabel?: string;
  className?: string;
  avatarClassName?: string;
  labelClassName?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

const avatarSizeClasses: Record<AvatarSize, { avatar: string; text: string }> = {
  xSmall: { avatar: "size-6", text: "text-[9px]" },
  small: { avatar: "size-7", text: "text-[10px]" },
  medium: { avatar: "size-8", text: "text-xs" },
  large: { avatar: "size-10", text: "text-sm" },
  xLarge: { avatar: "size-12", text: "text-base" },
};

const badgeToneClasses: Record<AvatarBadgeTone, string> = {
  positive: "bg-feedback-positive-400",
  warning: "bg-feedback-warning-400",
  danger: "bg-feedback-danger-600",
  info: "bg-feedback-info-500",
};

function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function IdentityAvatar({
  name,
  src,
  initials,
  icon,
  size = "medium",
  showName = true,
  badge,
  ariaLabel,
  className,
  avatarClassName,
  labelClassName,
  onClick,
}: IdentityAvatarProps) {
  const dimensions = avatarSizeClasses[size];
  const identity = <>
    <span className="relative inline-flex shrink-0">
      <Avatar aria-hidden="true" className={cn(dimensions.avatar, "border border-transparent bg-primary-soft text-primary transition-colors group-hover/avatar:border-primary group-hover/avatar:bg-primary-soft", avatarClassName)}>
        {src && <AvatarImage src={src} alt="" />}
        <AvatarFallback className={cn("bg-primary-soft font-semibold text-primary", dimensions.text)}>
          {icon ?? initials ?? (getInitials(name) || <UserRound aria-hidden="true" className="size-1/2" />)}
        </AvatarFallback>
      </Avatar>
      {badge && <span aria-hidden="true" className={cn("absolute right-0 top-0 size-2.5 translate-x-1/4 -translate-y-1/4 rounded-full border-2 border-background", badgeToneClasses[badge])} />}
    </span>
    {showName && <span className={cn("min-w-0 truncate text-sm text-foreground transition-colors group-hover/avatar:text-primary group-hover/avatar:underline group-hover/avatar:underline-offset-2", labelClassName)}>{name}</span>}
  </>;

  if (onClick) {
    return <button
      type="button"
      aria-label={ariaLabel ?? (showName ? undefined : `${name} profile`)}
      onClick={onClick}
      className={cn("group/avatar inline-flex min-w-0 max-w-full items-center gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >{identity}</button>;
  }

  return <span className={cn("group/avatar inline-flex min-w-0 max-w-full items-center gap-2", className)}>{identity}</span>;
}

export { Avatar, AvatarImage, AvatarFallback, IdentityAvatar };
export type { AvatarSize, AvatarBadgeTone, IdentityAvatarProps };
