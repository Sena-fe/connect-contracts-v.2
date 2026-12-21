import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type UpcomingMilestone = {
  id: string;
  date: string;
  title: string;
  description?: string;
  status?: string;
  href?: string;
  detail?: string;
  sourceClause?: string;
  nextDue?: string;
  progress?: { value: number; summary: string };
  actions?: ReactNode;
};

export function MilestoneDateTile({ date: value, compact = false }: { date: string; compact?: boolean }) {
  const date = new Date(`${value}T00:00:00Z`);
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', timeZone: 'UTC' }).format(date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(date);
  return <time dateTime={value} aria-label={new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)} className={`grid shrink-0 content-center justify-items-center rounded-sm border bg-background ${compact ? 'size-10' : 'size-12'}`}>
    <span className={`${compact ? 'text-base' : 'text-lg'} font-semibold leading-none tabular-nums`}>{day}</span>
    <span className="mt-1 text-[10px] font-medium uppercase text-muted-foreground">{month}</span>
  </time>;
}

function MilestoneRow({ milestone, compact = false }: { milestone: UpcomingMilestone; compact?: boolean }) {
  const fullDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${milestone.date}T00:00:00Z`));

  const content = <div className={`flex min-w-0 items-start ${compact ? 'gap-2 px-2 py-2' : 'gap-3 px-3 py-2.5'}`}>
    <MilestoneDateTile date={milestone.date} compact={compact} />
    <span className={`min-w-0 flex-1 ${compact ? 'py-0' : 'py-0.5'}`}>
      <span className="block truncate text-sm font-medium">{milestone.title}</span>
      {(milestone.description || !compact) && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{milestone.description ?? fullDate}</span>}
      {!compact && milestone.detail && <span className="mt-1 line-clamp-2 block text-xs leading-4 text-foreground/80">{milestone.detail}</span>}
      {!compact && milestone.sourceClause && <span className="mt-1 block truncate text-[11px] font-medium text-muted-foreground">Clause: {milestone.sourceClause}</span>}
      {!compact && milestone.progress && <span className="mt-1.5 block"><span className="mb-1 block truncate text-[11px] text-muted-foreground">{milestone.progress.summary}</span><span role="progressbar" aria-label={milestone.progress.summary} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, milestone.progress.value)} className="block h-1.5 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${milestone.progress.value >= 100 ? 'bg-unfavorable' : milestone.progress.value >= 90 ? 'bg-primary' : 'bg-favorable'}`} style={{ width: `${Math.min(100, milestone.progress.value)}%` }} /></span></span>}
    </span>
    {!compact && (milestone.status || milestone.nextDue) && <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5">{milestone.status && <span className={`text-xs font-medium ${milestone.status === 'Done' ? 'text-favorable' : 'text-muted-foreground'}`}>{milestone.status}</span>}{milestone.nextDue && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-foreground">Next · {milestone.nextDue}</span>}</span>}
  </div>;

  return <li className={`min-w-0 ${compact ? 'border-b px-1 last:border-b-0 transition-colors hover:bg-muted/40' : 'overflow-hidden rounded-lg border border-border/70 bg-background'}`}>
    <div className="relative min-w-0">
      {milestone.href
        ? <Link to={milestone.href as never} className={`group my-1 block rounded-sm border border-transparent transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary focus-visible:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${milestone.actions ? 'pr-11' : ''}`}>{content}</Link>
        : <div className={`my-1 rounded-sm border border-transparent ${milestone.actions ? 'pr-11' : ''}`}>{content}</div>}
      {milestone.actions && <div className="absolute right-1 top-1/2 -translate-y-1/2">{milestone.actions}</div>}
    </div>
  </li>;
}

export function UpcomingMilestonesCard({
  items,
  showTitle = true,
  emptyMessage = 'No upcoming milestones.',
  className,
  compact = false,
  grid = false,
}: {
  items: UpcomingMilestone[];
  showTitle?: boolean;
  emptyMessage?: string;
  className?: string;
  compact?: boolean;
  grid?: boolean;
}) {
  return <Card orientation="vertical" hasBorder className={className}>
    {showTitle && <CardHeader className="px-4 pb-2 pt-4">
      <CardTitle><h2 className="text-sm font-semibold">Upcoming milestones</h2></CardTitle>
    </CardHeader>}
    <CardContent className="p-0">
      {items.length
        ? <ul className={grid ? 'grid gap-2 p-2 sm:grid-cols-2 xl:grid-cols-3' : 'divide-y'}>{items.map(item => <MilestoneRow key={item.id} milestone={item} compact={compact} />)}</ul>
        : <p className="px-4 py-5 text-sm text-muted-foreground">{emptyMessage}</p>}
    </CardContent>
  </Card>;
}
