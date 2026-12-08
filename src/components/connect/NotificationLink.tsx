import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CheckSquare, Inbox, RefreshCcw, Sparkles, Table2, PenTool } from "lucide-react";
import type { NotificationKind, NotificationRecord, RouteTarget } from "@/lib/notifications";
import { usePersona } from '@/components/connect/PersonaContext';

type LinkProps = { children: ReactNode; className?: string | undefined; onClick?: (() => void) | undefined };

/** One place that maps a demo target onto a real route, so menus and pages never drift. */
export function RouteLink({ target, contractId, children, className, onClick }: LinkProps & { target: RouteTarget; contractId?: string | undefined }) {
  const { persona } = usePersona();
  const id = contractId ?? "";
  if (persona === 'Supplier' && target === 'execution') return <Link to="/signature" className={className} onClick={onClick}>{children}</Link>;
  if (persona === 'Supplier' && (target === 'repository' || target === 'manage' || target === 'contract' && !id)) return <Link to="/my-contracts" className={className} onClick={onClick}>{children}</Link>;
  if (id && ["repository", "manage", "obligations", "renewals", "prices"].includes(target)) return <Link to="/repository/$id" params={{ id }} className={className} onClick={onClick}>{children}</Link>;
  switch (target) {
    case "contract":
      return id ? (
        <Link to="/repository/$id" params={{ id }} className={className} onClick={onClick}>
          {children}
        </Link>
      ) : (
        <Link to="/repository" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "repository":
      return (
        <Link to="/repository" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "requests":
      return (
        <Link to="/requests" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "creation":
      return (
        <Link to="/contract-creation" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "execution":
      return (
        <Link to="/approvals-signature" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "manage":
      return (
        <Link to="/manage" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "obligations":
      return (
        <Link to="/consumption" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "renewals":
      return (
        <Link to="/renewals" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "prices":
      return (
        <Link to="/price-sheet" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "suppliers":
      return (
        <Link to="/suppliers" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "outline":
      return id ? <Link to="/outline-agreements/$id" params={{ id }} className={className} onClick={onClick}>{children}</Link> : <Link to="/outline-agreements" className={className} onClick={onClick}>{children}</Link>;
    case "clauses":
      return (
        <Link to="/clauses" search={contractId ? { clause: contractId } : {}} className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "governance":
      return (
        <Link to="/governance" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "notifications":
      return (
        <Link to="/notifications" className={className} onClick={onClick}>
          {children}
        </Link>
      );
    case "help":
      return (
        <Link to="/help" className={className} onClick={onClick}>
          {children}
        </Link>
      );
  }
}

export function NotificationLink({ record, children, className, onClick }: LinkProps & { record: NotificationRecord }) {
  if (record.taskId && !record.requestId) return <Link to="/my-tasks" search={{ taskId: record.taskId }} className={className} onClick={onClick}>{children}</Link>;
  if (record.requestId) return <Link to="/requests" search={{ requestId: record.requestId }} className={className} onClick={onClick}>{children}</Link>;
  return (
    <RouteLink target={record.target} contractId={record.contractId} className={className} onClick={onClick}>
      {children}
    </RouteLink>
  );
}

export function notificationIcon(kind: NotificationKind) {
  return (
    {
      Approval: CheckSquare,
      Signature: PenTool,
      Obligation: Sparkles,
      "Outline agreement": Table2,
      Renewal: RefreshCcw,
      Request: Inbox,
      "Price sheet": Table2,
      System: Sparkles,
    }[kind] ?? Sparkles
  );
}
