import { Input } from "@/components/ui/input";
import { useState, type ReactNode } from 'react';
import { Check, Search, X } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

/** Shared split-view building blocks for Approvals and Signature. */
export type Tone = 'primary' | 'favorable' | 'unfavorable' | 'neutral';
const dot: Record<Tone, string> = { primary: 'bg-primary', favorable: 'bg-favorable', unfavorable: 'bg-unfavorable', neutral: 'bg-muted-foreground/40' };

export function QueuePanel({ query, setQuery, placeholder, chips, active, setActive, children, empty }: {
  query: string; setQuery: (v: string) => void; placeholder: string;
  chips: { label: string; count: number; tone: Tone }[]; active: string; setActive: (v: string) => void; children: ReactNode; empty: boolean;
}) {
  return <aside className="min-w-0 lg:sticky lg:top-[92px] lg:flex lg:h-[calc(100vh-110px)] lg:flex-col">
    <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label={placeholder} className="w-full rounded-md border bg-background py-2 pl-9 pr-3 text-sm" placeholder={placeholder} value={query} onChange={e => setQuery(e.target.value)} /></div>
    <div className="mt-2 flex flex-wrap gap-1">{chips.map(c => <button key={c.label} type="button" aria-pressed={active === c.label} onClick={() => setActive(active === c.label ? 'All' : c.label)} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${active === c.label ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}><span className={`size-1.5 rounded-full ${dot[c.tone]}`} />{c.label}<span className="tabular-nums opacity-70">{c.count}</span></button>)}</div>
    <ul className="mt-3 space-y-2 lg:flex-1 lg:overflow-y-auto lg:pr-1">{children}{empty && <li className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing matches.</li>}</ul>
  </aside>;
}

export function QueueCard({ selected, onClick, title, meta, tone, status, done, total, next }: {
  selected: boolean; onClick: () => void; title: string; meta: string; tone: Tone; status: string; done: number; total: number; next: string;
}) {
  return <li><button type="button" onClick={onClick} aria-current={selected} className={`w-full rounded-lg border p-3 text-left transition ${selected ? 'border-primary bg-primary-soft/50 shadow-sm' : 'bg-card hover:border-primary/50'}`}>
    <div className="flex items-start justify-between gap-2"><span className="line-clamp-2 text-sm font-semibold">{title}</span><span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><span className={`size-1.5 rounded-full ${dot[tone]}`} />{status}</span></div>
    <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>
    <div className="mt-2 flex items-center gap-2"><div className="flex flex-1 gap-0.5">{Array.from({ length: total }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < done ? 'bg-favorable' : 'bg-muted'}`} />)}</div><span className="text-[11px] tabular-nums text-muted-foreground">{done}/{total}</span></div>
    <p className="mt-1 truncate text-[11px] text-muted-foreground">{next}</p>
  </button></li>;
}

export type Step = { label: string; sub?: string | undefined; state: 'done' | 'current' | 'blocked' | 'todo'; onClick?: (() => void) | undefined; active?: boolean | undefined };
export function Stepper({ steps, label }: { steps: Step[]; label: string }) {
  return <ol aria-label={label} className="mb-5 flex items-start overflow-x-auto rounded-lg border bg-card px-3 py-3">
    {steps.map((s, i) => <li key={s.label + i} className="flex min-w-[96px] flex-1 items-start">
      <button type="button" disabled={!s.onClick} onClick={s.onClick} className={`flex w-full flex-col items-center gap-1 rounded-md px-1 py-1 text-center ${s.onClick ? 'hover:bg-muted' : ''} ${s.active ? 'bg-primary-soft/60' : ''}`}>
        <span className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${s.state === 'done' ? 'bg-favorable text-primary-foreground' : s.state === 'current' ? 'bg-primary text-primary-foreground ring-4 ring-primary/20' : s.state === 'blocked' ? 'bg-unfavorable text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{s.state === 'done' ? <Check className="size-4" /> : s.state === 'blocked' ? <X className="size-4" /> : i + 1}</span>
        <span className="text-xs font-medium leading-tight">{s.label}</span>
        {s.sub && <span className="line-clamp-1 text-[10px] text-muted-foreground">{s.sub}</span>}
      </button>
      {i < steps.length - 1 && <span className={`mt-[18px] h-0.5 min-w-3 flex-1 ${s.state === 'done' ? 'bg-favorable' : 'bg-muted'}`} />}
    </li>)}
  </ol>;
}

/** Next-best-action banner so the user always knows what to do on this record. */
export function NextAction({ tone, title, detail, action }: { tone: Tone; title: string; detail: string; action?: ReactNode }) {
  const ring: Record<Tone, string> = { primary: 'border-primary bg-primary-soft/40', favorable: 'border-favorable bg-favorable-soft', unfavorable: 'border-unfavorable bg-unfavorable-soft', neutral: 'bg-muted/40' };
  return <div className={`mb-5 flex flex-wrap items-center gap-3 rounded-lg border p-3 ${ring[tone]}`}><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted-foreground">{detail}</p></div>{action}</div>;
}

type Ask = { title: string; description: string; confirm: string; run: () => void; destructive?: boolean };
export function useConfirm() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const dialog = <AlertDialog open={!!ask} onOpenChange={o => !o && setAsk(null)}><AlertDialogContent>
    <AlertDialogHeader><AlertDialogTitle>{ask?.title}</AlertDialogTitle><AlertDialogDescription>{ask?.description}</AlertDialogDescription></AlertDialogHeader>
    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className={ask?.destructive ? 'bg-unfavorable text-primary-foreground hover:bg-unfavorable/90' : ''} onClick={() => { const a = ask; setAsk(null); a?.run(); }}>{ask?.confirm}</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent></AlertDialog>;
  return [dialog, setAsk] as const;
}
