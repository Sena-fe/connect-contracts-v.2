import { CalendarDays } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type UpcomingMilestone = {
  id: string;
  date: string;
  title: string;
  description?: string;
  status?: string;
  href?: string;
};

function MilestoneRow({ milestone }: { milestone: UpcomingMilestone }) {
  const date = new Date(`${milestone.date}T00:00:00Z`);
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', timeZone: 'UTC' }).format(date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(date);
  const fullDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);

  const content = <div className="flex min-w-0 items-center gap-3 px-3 py-2.5">
    <time dateTime={milestone.date} className="grid size-12 shrink-0 content-center justify-items-center rounded-sm border bg-background">
      <span className="text-lg font-semibold leading-none tabular-nums">{day}</span>
      <span className="mt-1 text-[10px] font-medium uppercase text-muted-foreground">{month}</span>
    </time>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium">{milestone.title}</span>
      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{milestone.description ?? fullDate}</span>
    </span>
    {milestone.status && <span className="shrink-0 text-xs font-medium text-muted-foreground">{milestone.status}</span>}
    <CalendarDays className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </div>;

  return <li className="border-b last:border-b-0">
    {milestone.href
      ? <Link to={milestone.href as never} className="group mx-1 my-1 block rounded-sm border border-transparent transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary focus-visible:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{content}</Link>
      : <div className="mx-1 my-1 rounded-sm border border-transparent">{content}</div>}
  </li>;
}

export function UpcomingMilestonesCard({
  items,
  showTitle = true,
  emptyMessage = 'No upcoming milestones.',
  className,
}: {
  items: UpcomingMilestone[];
  showTitle?: boolean;
  emptyMessage?: string;
  className?: string;
}) {
  return <Card orientation="vertical" hasBorder className={className}>
    {showTitle && <CardHeader className="px-4 pb-2 pt-4">
      <CardTitle><h2 className="text-sm font-semibold">Upcoming milestones</h2></CardTitle>
    </CardHeader>}
    <CardContent className="p-0">
      {items.length
        ? <ul className="divide-y">{items.map(item => <MilestoneRow key={item.id} milestone={item} />)}</ul>
        : <p className="px-4 py-5 text-sm text-muted-foreground">{emptyMessage}</p>}
    </CardContent>
  </Card>;
}
