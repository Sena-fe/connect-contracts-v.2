import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type PopoverMessageTone = "success" | "danger" | "neutral";

type PopoverMessageProps = {
  title: string;
  description?: ReactNode;
  tone?: PopoverMessageTone;
  children?: ReactNode;
  className?: string;
};

const messageStyles: Record<PopoverMessageTone, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: "bg-favorable-soft text-favorable" },
  danger: { icon: AlertCircle, className: "bg-destructive/10 text-destructive" },
  neutral: { icon: Info, className: "bg-muted text-muted-foreground" },
};

export function PopoverMessage({ title, description, tone = "neutral", children, className }: PopoverMessageProps) {
  const { icon: Icon, className: iconClassName } = messageStyles[tone];

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-start gap-2.5">
        <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", iconClassName)} aria-hidden="true">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}
