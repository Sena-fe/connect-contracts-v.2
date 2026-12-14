import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import { DEMO_AS_OF } from '@/data/contracts';
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRequests } from "@/components/connect/RequestContext";
import { SLA_STEPS, DEFAULT_SLA, slaTargetErrors } from "@/lib/contract-extras";
import { SlaPill, useSla } from "@/components/connect/SlaChip";

/** Target days per process step plus live items measured against them. Session-only. */
export function SlaSettings() {
  const { slaTargets, setSlaTargets } = useRequests();
  const [draft, setDraft] = useState(slaTargets); const errors = slaTargetErrors(draft);
  const items = useSla();
  useEffect(() => setDraft(slaTargets), [slaTargets]);
  return <section aria-label="Process SLAs" className="mb-6 grid gap-5 rounded-lg border bg-card p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div>
      <h2 className="font-semibold">SLA per process step</h2>
      <p className="mb-3 text-xs text-muted-foreground">Calendar-day targets · at risk from 80% · overdue after the due date.</p>
      <div className="grid gap-2 sm:grid-cols-2">{SLA_STEPS.map(s => <label key={s.key} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">{s.label}<span className="flex items-center gap-1"><Input type="number" min={1} max={90} aria-label={`${s.label} target days`} className="w-16 rounded-sm border bg-background px-2 py-1 text-right" value={draft[s.key]} onChange={e => setDraft({ ...draft, [s.key]: Number(e.target.value) })} /><span className="text-xs text-muted-foreground">days</span></span></label>)}</div>
      {errors.length > 0 && <ul role="alert" className="mt-2 text-sm text-unfavorable">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
      <div className="mt-3 flex gap-2"><Button disabled={errors.length > 0} onClick={() => { setSlaTargets(draft); toast.success("SLA targets saved for this session"); }}><Save />Save targets</Button><Button variant="ghost" onClick={() => setDraft(DEFAULT_SLA)}>Reset</Button></div>
    </div>
    <div className="min-w-0">
      <h2 className="font-semibold">Measured now</h2>
      <p className="mb-3 text-xs text-muted-foreground">As of {DEMO_AS_OF} · demo clock. Steps without recorded dates are not measured.</p>
      <ul className="max-h-72 divide-y overflow-auto rounded-md border">{items.length === 0 ? <li className="p-3 text-sm text-muted-foreground">Nothing open with a recorded start date.</li> : items.map(i => <li key={`${i.step}-${i.id}`} className="flex items-center gap-2 px-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate"><span className="font-medium">{i.id}</span> · {i.label} · <span className="text-muted-foreground">{i.title}</span></span><SlaPill state={i.state} days={i.days} target={i.target} /></li>)}</ul>
    </div>
  </section>;
}
