import { useEffect, useId, useState } from 'react';
import { CalendarDays, Mail, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { TertiaryToggleButton } from '@/components/ui/tertiary-toggle-button';
import type { ContractReminder, ContractReminderKind, ContractReminderOffset, DraftClause } from '@/data/contracts';
import { DEFAULT_REMINDER_OFFSETS, createContractReminder } from '@/lib/contract-reminders';

const units: ContractReminderOffset['unit'][] = ['days', 'weeks', 'months'];

function shiftDateBefore(dateValue: string, amount: number, unit: ContractReminderOffset['unit']): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  if (!match) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  if (unit === 'days') date.setUTCDate(date.getUTCDate() - amount);
  else if (unit === 'weeks') date.setUTCDate(date.getUTCDate() - amount * 7);
  else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - amount);
    date.setUTCDate(Math.min(day, new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()));
  }
  return date.toISOString().slice(0, 10);
}

function dateLabel(value: string): string {
  if (!value) return 'Date not set';
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return 'Date not set';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
}

function ReminderTimeline({ reminder, date }: { reminder: ContractReminder; date: string }) {
  const steps = [
    ...reminder.offsets.map(offset => ({ label: `${offset.amount} ${offset.amount === 1 ? offset.unit.slice(0, -1) : offset.unit}`, date: shiftDateBefore(date, offset.amount, offset.unit), due: false })),
    { label: reminder.kind === 'expiration' ? 'Expiration' : 'Due date', date, due: true },
  ];
  return <section className="rounded-sm border bg-card px-3 py-4 sm:px-4" aria-label="Email reminder schedule">
    <h4 className="text-sm font-semibold">{reminder.emailEnabled ? 'Email reminder schedule' : 'Reminder schedule'}</h4>
    <ol className="mt-4 grid grid-cols-2 gap-y-5 sm:grid-cols-4 sm:gap-y-0">
      {steps.map((step, index) => <li key={`${step.label}-${index}`} className="relative min-w-0 text-center">
        {index < steps.length - 1 && <span aria-hidden="true" className="absolute left-1/2 top-[1.625rem] hidden h-px w-full bg-border sm:block" />}
        <span className="block min-h-5 px-1 text-xs font-semibold sm:text-sm">{step.label}</span>
        <span aria-hidden="true" className={`relative z-10 mx-auto mt-2 block size-3 rounded-full ring-4 ring-card ${step.due ? 'bg-primary' : 'bg-muted-foreground/50'}`} />
        <time dateTime={step.date || undefined} className="mt-2 block min-h-5 px-1 text-xs text-muted-foreground sm:text-sm">{dateLabel(step.date)}</time>
      </li>)}
    </ol>
    {date && <p className="mt-4 text-xs text-muted-foreground">{date.slice(0, 4)} · {reminder.offsets.every(offset => offset.unit === 'days') ? 'Days before' : 'Dates before'} {reminder.kind === 'expiration' ? 'contract expiration' : reminder.title.toLowerCase()}</p>}
  </section>;
}

function ReminderCard({
  reminder,
  owner,
  editors,
  endDate,
  onChange,
  onRemove,
  startInEdit = false,
}: {
  reminder: ContractReminder;
  owner: string;
  editors: string[];
  endDate: string;
  onChange: (next: ContractReminder) => void;
  onRemove?: () => void;
  startInEdit?: boolean;
}) {
  const [editing, setEditing] = useState(startInEdit);
  const [draft, setDraft] = useState(reminder);
  useEffect(() => setDraft(reminder), [reminder]);
  const availableRecipients = [...new Set([owner, ...editors, ...draft.recipients].filter(Boolean))];
  const patch = (change: Partial<ContractReminder>) => setDraft(current => ({ ...current, ...change }));
  const changeCount = (count: number) => patch({ offsets: Array.from({ length: count }, (_, index) => draft.offsets[index] ?? DEFAULT_REMINDER_OFFSETS[index]!) });
  const date = draft.kind === 'expiration' ? endDate : draft.date;
  const title = draft.kind === 'expiration' ? 'Contract Expiration' : draft.title;
  const save = () => { onChange(draft); setEditing(false); };
  const cancel = () => { setDraft(reminder); setEditing(false); };

  return <article className={'rounded-sm border bg-card p-3 sm:p-4 ' + (!draft.enabled ? 'opacity-70' : '')}>
    <header className="flex flex-wrap items-start gap-3">
      <Switch checked={draft.enabled} onCheckedChange={enabled => editing ? patch({ enabled }) : onChange({ ...reminder, enabled })} aria-label={(draft.enabled ? 'Disable ' : 'Enable ') + title} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">{title}</h3>
            {draft.kind === 'expiration' && <p className="mt-0.5 text-xs text-muted-foreground">Default Reminder</p>}
            {draft.kind === 'clause' && <p className="mt-0.5 text-xs text-muted-foreground">Clause · {draft.clauseName}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {editing && <Button type="button" variant="ghost" size="sm" onClick={cancel}>Cancel</Button>}
            <Button type="button" variant={editing ? 'primary' : 'tertiary'} size="sm" onClick={editing ? save : () => setEditing(true)}>{editing ? 'Save changes' : 'Edit Reminder'}</Button>
          </div>
        </div>
      </div>
    </header>

    {!editing && <div className="mt-4 space-y-4">
      <ReminderTimeline reminder={draft} date={date} />
      <div className="grid gap-4 sm:grid-cols-2">
        <section>
          <h4 className="text-xs font-semibold text-muted-foreground">Notification channels</h4>
          <ul className="mt-2 space-y-2 text-sm">
            {draft.emailEnabled && <li className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" aria-hidden="true" />Email reminders</li>}
            {draft.calendarEnabled && <li className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />Outlook event on {draft.kind === 'expiration' ? 'end date' : 'milestone date'}</li>}
            {!draft.emailEnabled && !draft.calendarEnabled && <li className="text-xs text-muted-foreground">No notification channel selected.</li>}
          </ul>
        </section>
        <section>
          <h4 className="text-xs font-semibold text-muted-foreground">Recipients</h4>
          <ul className="mt-2 flex flex-wrap gap-3">
            {draft.recipients.map(person => <li key={person} className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold">{person.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase()}</span>
              <span className="min-w-0"><span className="block font-medium">{person}</span><span className="block text-xs text-muted-foreground">{person === owner ? 'Contract owner' : 'Additional editor'}</span></span>
            </li>)}
            {!draft.recipients.length && <li className="text-xs text-muted-foreground">No recipients selected.</li>}
          </ul>
        </section>
      </div>
      {onRemove && <div className="flex justify-end border-t pt-3"><Button type="button" variant="ghost" size="sm" onClick={onRemove}><Trash2 className="size-4" />Remove reminder</Button></div>}
    </div>}

    {editing && <div className="mt-4 space-y-4 border-t pt-4">
      {draft.kind !== 'expiration' && <label className="grid max-w-lg gap-1 text-sm font-medium">Milestone date<DateInput value={draft.date} onChange={event => patch({ date: event.target.value })} /></label>}
      {draft.kind === 'expiration' && <p className="text-xs text-muted-foreground">Contract expiration · {dateLabel(endDate)}</p>}
      <section className="rounded-sm border bg-muted/20 p-3 sm:p-4">
        <h4 className="text-sm font-semibold">Send emails before {draft.kind === 'expiration' ? 'expiration' : title.toLowerCase()}</h4>
        <label className="mt-3 grid max-w-xs gap-1 text-xs font-medium">Number of email reminders
          <NativeSelect className="h-10 rounded-sm border bg-background px-3" value={draft.offsets.length} onChange={event => changeCount(Number(event.target.value))}>
            <option value={1}>1 reminder</option><option value={2}>2 reminders</option><option value={3}>3 reminders</option>
          </NativeSelect>
        </label>
        <div className="mt-3 space-y-2">
          {draft.offsets.map((offset, index) => {
            const scheduledDate = shiftDateBefore(date, offset.amount, offset.unit);
            return <div key={index} className="grid gap-2 sm:grid-cols-[5rem_minmax(10rem,1fr)_8rem] sm:items-center">
              <label className="sr-only" htmlFor={draft.id + '-offset-' + index}>Reminder {index + 1} amount</label>
              <Input id={draft.id + '-offset-' + index} type="number" min={0} max={730} value={offset.amount} onChange={event => patch({ offsets: draft.offsets.map((item, i) => i === index ? { ...item, amount: Math.max(0, Math.min(730, Number(event.target.value) || 0)) } : item) })} />
              <NativeSelect className="h-10 rounded-sm border bg-background px-3" aria-label={'Reminder ' + (index + 1) + ' timing'} value={offset.unit} onChange={event => patch({ offsets: draft.offsets.map((item, i) => i === index ? { ...item, unit: event.target.value as ContractReminderOffset['unit'] } : item) })}>
                {units.map(unit => <option key={unit} value={unit}>{unit} before</option>)}
              </NativeSelect>
              <time dateTime={scheduledDate || undefined} className="text-xs tabular-nums text-muted-foreground sm:text-right">{dateLabel(scheduledDate)}</time>
            </div>;
          })}
        </div>
      </section>

      <details className="rounded-sm border">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">More settings</summary>
        <div className="space-y-4 border-t px-3 py-3 sm:px-4">
          {draft.kind !== 'expiration' && <label className="grid max-w-lg gap-1 text-sm font-medium">Reminder name<Input value={draft.title} maxLength={100} onChange={event => patch({ title: event.target.value })} placeholder="e.g. Renegotiate service levels" /></label>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-2 text-sm"><Switch checked={draft.emailEnabled} onCheckedChange={emailEnabled => patch({ emailEnabled })} aria-label="Email reminders" /><span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" aria-hidden="true" />Email reminders</span></div>
            <div className="flex items-center gap-2 text-sm"><Switch checked={draft.calendarEnabled} onCheckedChange={calendarEnabled => patch({ calendarEnabled })} aria-label="Outlook event" /><span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden="true" />Outlook event on milestone date</span></div>
          </div>
          <fieldset className="border-t pt-3">
            <legend className="text-xs font-semibold text-muted-foreground">Recipients</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {availableRecipients.map(person => <label key={person} className="flex items-center gap-2 text-sm">
                <Checkbox checked={draft.recipients.includes(person)} disabled={person === owner} onCheckedChange={checked => {
                  const recipients = checked ? [...new Set([...draft.recipients, person])] : draft.recipients.filter(name => name !== person);
                  patch({ recipients: owner && !recipients.includes(owner) ? [owner, ...recipients] : recipients });
                }} />
                <span>{person}{person === owner ? ' · owner' : ' · editor'}</span>
              </label>)}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Business Owner and Legal are not added to commercial reminders.</p>
          </fieldset>
        </div>
      </details>
    </div>}
  </article>;
}

export function ContractRemindersManager({
  reminders,
  clauses,
  owner,
  editors,
  endDate,
  onChange,
  heading = 'Contract Reminders',
  allowClauseLink = true,
}: {
  reminders: ContractReminder[];
  clauses: DraftClause[];
  owner: string;
  editors: string[];
  endDate: string;
  onChange: (reminders: ContractReminder[]) => void;
  heading?: string;
  allowClauseLink?: boolean;
}) {
  const headingId = useId();
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [linkToClause, setLinkToClause] = useState(false);
  const [clauseId, setClauseId] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newReminderId, setNewReminderId] = useState<string | null>(null);
  const add = () => {
    const clause = linkToClause ? clauses.find(item => item.id === clauseId) : undefined;
    if (!newTitle.trim() || !newDate || (linkToClause && !clause)) return;
    const created = {
      ...createContractReminder('custom', owner, editors, clause),
      title: newTitle.trim(),
      date: newDate,
    };
    onChange([...reminders, created]);
    setNewReminderId(created.id);
    setNewTitle('');
    setNewDate('');
    setLinkToClause(false);
    setClauseId('');
    setAddOpen(false);
  };
  return <section aria-labelledby={headingId}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 id={headingId} className="text-lg font-semibold">{heading}</h2>
      <Popover open={addOpen} onOpenChange={setAddOpen}>
        <PopoverTrigger asChild><Button type="button" size="sm"><Plus className="size-4" />Add Reminder</Button></PopoverTrigger>
        <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] space-y-3 p-4">
          <label className="grid gap-1 text-sm font-medium">Reminder name
            <Input autoFocus value={newTitle} maxLength={100} onChange={event => setNewTitle(event.target.value)} placeholder="e.g. Insurance certificate renewal" />
          </label>
          <label className="grid gap-1 text-sm font-medium">Reminder date<DateInput value={newDate} onChange={event => setNewDate(event.target.value)} /></label>
          {allowClauseLink && <div>
            <TertiaryToggleButton label="Link this reminder to a clause" checked={linkToClause} onCheckedChange={checked => { setLinkToClause(checked); if (!checked) setClauseId(''); }} />
          </div>}
          {allowClauseLink && linkToClause && <label className="grid gap-1 text-sm font-medium">Clause
            <NativeSelect className="h-10 rounded-sm border bg-background px-3" value={clauseId} onChange={event => setClauseId(event.target.value)}>
              <option value="">Choose a clause</option>
              {clauses.map(clause => <option key={clause.id} value={clause.id}>{clause.name}</option>)}
            </NativeSelect>
          </label>}
          <div className="flex justify-end"><Button type="button" onClick={add} disabled={!newTitle.trim() || !newDate || (linkToClause && !clauseId)}><Plus className="size-4" />Add Reminder</Button></div>
        </PopoverContent>
      </Popover>
    </header>
    <div className="mt-4 space-y-3">
      {reminders.map(reminder => <ReminderCard key={reminder.id} reminder={reminder} owner={owner} editors={editors} endDate={endDate} startInEdit={reminder.id === newReminderId} onChange={next => onChange(reminders.map(item => item.id === next.id ? next : item))} {...(reminder.kind === 'expiration' ? {} : { onRemove: () => onChange(reminders.filter(item => item.id !== reminder.id)) })} />)}
      {!reminders.length && <p className="rounded-sm border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">No reminders are configured.</p>}
    </div>
  </section>;
}


