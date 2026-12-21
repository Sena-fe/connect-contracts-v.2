import { useMemo, type ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { COMPLIANCE_QUESTIONS, isComplianceQuestionApplicable, isRiskAssessmentApplicable, normalizeDagSpendToUsd, RISK_MANAGEMENT_QUESTIONS } from '@/data/dag-reference-data';
import { DEMO_AS_OF, type NegotiationSession, type RepositoryRow } from '@/data/contracts';
import { lifecyclePortfolioSummary, type ContractLifecycleTracking } from '@/lib/contract-lifecycle';

type Props = {
  rows: RepositoryRow[];
  lifecycleTracking: Record<string, ContractLifecycleTracking>;
  negotiations: NegotiationSession[];
  period: string;
};

function compactMoney(value: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2);
}

function daysBetween(start?: string, end?: string) {
  if (!start || !end) return null;
  const value = Math.round((Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <Card orientation="vertical" hasBorder className="min-w-0"><CardContent className="p-3"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-0.5 text-xl font-semibold tabular-nums tracking-tight">{value}</p><p className="mt-0.5 truncate text-xs text-muted-foreground" title={detail}>{detail}</p></CardContent></Card>;
}

function SectionHeading({ title, description, trailing }: { title: string; description: string; trailing?: ReactNode }) {
  return <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-heading text-section-title font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>{trailing}</header>;
}

function BreakdownTable({ rows, columns }: { rows: { name: string; count: number; value: number; currency: string }[]; columns: { key: string; label: string }[] }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">{columns[0]?.label ?? 'Name'}</th><th className="px-4 py-3 text-right font-medium">Contracts</th><th className="px-4 py-3 text-right font-medium">Committed value</th><th className="px-4 py-3 font-medium">Portfolio share</th></tr></thead><tbody className="divide-y">{rows.length ? rows.map(item => {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const share = total ? Math.round(item.value / total * 100) : 0;
    return <tr key={`${item.name}-${item.currency}`}><th scope="row" className="px-4 py-3 font-medium">{item.name || 'Unclassified'}</th><td className="px-4 py-3 text-right tabular-nums">{item.count}</td><td className="px-4 py-3 text-right tabular-nums">{compactMoney(item.value, item.currency)}</td><td className="min-w-36 px-4 py-3"><div className="flex items-center gap-2"><Progress value={share} className="h-2 flex-1"/><span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{share}%</span></div></td></tr>;
  }) : <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-muted-foreground">No contract value is recorded for this selection.</td></tr>}</tbody></table></div>;
}

function AnswersChart({ rows, kind }: { rows: RepositoryRow[]; kind: 'compliance' | 'risk' }) {
  const data = kind === 'compliance' ? COMPLIANCE_QUESTIONS.map(question => ({ id: question.id, label: question.label })) : RISK_MANAGEMENT_QUESTIONS.map((label, index) => ({ id: `risk-${index + 1}`, label }));
  const available = rows.filter(row => row.draft);
  const answerFor = (row: RepositoryRow, id: string) => kind === 'compliance'
    ? row.draft?.complianceAnswers?.[id] ?? row.draft?.templateQuestionAnswers?.[id] ?? ''
    : row.draft?.riskAnswers?.[id] ?? '';
  const results = data.map(question => {
    const applicableRows = available.filter(row => {
      const draft = row.draft!;
      if (kind === 'compliance') return isComplianceQuestionApplicable(question.id, { zone: draft.zone ?? '', country: draft.country ?? '' });
      const amountUsd = normalizeDagSpendToUsd(Number(draft.value) || 0, draft.currency ?? 'USD', draft.valueBasis, draft.start, draft.end);
      return isRiskAssessmentApplicable({ subcategory: draft.subcategory ?? '', collaborationModel: draft.collaborationModel ?? '', valueUsd: amountUsd });
    });
    const values = applicableRows.map(row => answerFor(row, question.id));
    const count = (wanted: string) => values.filter(answer => answer === wanted || wanted === 'Yes' && answer === '1' || wanted === 'No' && answer === '0' || wanted === 'Partly' && answer === '0.5').length;
    const answered = values.filter(Boolean).length;
    return { ...question, applicable: applicableRows.length, answered, yes: count('Yes'), no: count('No'), partly: kind === 'risk' ? count('Partly') : 0, unanswered: Math.max(0, applicableRows.length - answered) };
  });
  const segments = kind === 'risk'
    ? [{ key: 'yes', label: 'Yes', className: 'bg-favorable' }, { key: 'partly', label: 'Partly', className: 'bg-primary' }, { key: 'no', label: 'No', className: 'bg-destructive' }, { key: 'unanswered', label: 'No answer', className: 'bg-muted-foreground/25' }]
    : [{ key: 'yes', label: 'Yes', className: 'bg-favorable' }, { key: 'no', label: 'No', className: 'bg-destructive' }, { key: 'unanswered', label: 'No answer', className: 'bg-muted-foreground/25' }];
  return <Card orientation="vertical" hasBorder className="min-w-0"><div className="border-b px-4 py-3"><p className="text-sm font-semibold">{kind === 'compliance' ? 'Compliance questions' : 'Risk assessment questions'}</p><p className="mt-1 text-xs text-muted-foreground">Answer distribution for contracts where each question applies.</p></div><CardContent className="space-y-4 p-4">{results.map(question => <div key={question.id} className="grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1.4fr)_auto] sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-medium" title={question.label}>{question.label}</p><p className="text-xs text-muted-foreground">{question.answered} answered · {question.applicable} applicable</p></div><div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${question.label}: ${question.yes} yes, ${question.partly} partly, ${question.no} no, ${question.unanswered} unanswered`}>{segments.map(segment => { const count = question[segment.key as 'yes'|'partly'|'no'|'unanswered']; const width = question.applicable ? count / question.applicable * 100 : 0; return width > 0 ? <span key={segment.key} className={segment.className} style={{ width: `${width}%` }} title={`${segment.label}: ${count}`} /> : null; })}</div><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">{segments.map(segment => <span key={segment.key} className="whitespace-nowrap">{segment.label} {question[segment.key as 'yes'|'partly'|'no'|'unanswered']}</span>)}</div></div>)}{!available.length && <p className="text-sm text-muted-foreground">No applicable draft questions are available in this selection yet.</p>}</CardContent></Card>;
}

export function PortfolioAnalytics({ rows, lifecycleTracking, negotiations, period }: Props) {
  const contracts = useMemo(() => {
    if (period === 'all') return rows;
    const months = Number(period);
    const from = new Date(`${DEMO_AS_OF}T00:00:00Z`);
    from.setUTCMonth(from.getUTCMonth() - months);
    const boundary = from.toISOString().slice(0, 10);
    return rows.filter(row => {
      const created = row.contract?.createdAt ?? row.draft?.createdAt;
      return Boolean(created && created >= boundary && created <= DEMO_AS_OF);
    });
  }, [period, rows]);
  const active = contracts.filter(row => ['Active', 'Renewal'].includes(row.stage));
  const moneyRows = active.filter(row => row.value > 0).map(row => ({ row, currency: row.currency || 'USD', usd: normalizeDagSpendToUsd(row.value, row.currency || 'USD', row.draft?.valueBasis, row.start, row.end) }));
  const totalUsd = moneyRows.reduce((sum, item) => sum + item.usd, 0);
  const selectedTracking = Object.fromEntries(Object.entries(lifecycleTracking).filter(([id]) => contracts.some(row => row.id === id)));
  const cycle = lifecyclePortfolioSummary(selectedTracking);
  const paymentTerms = active.flatMap(row => {
    const days = row.contract?.paymentTerms ?? Number(row.draft?.paymentDays);
    return Number.isFinite(days) && days > 0 ? [days] : [];
  });
  const paymentMedian = median(paymentTerms);
  const byCategory = useMemo(() => {
    const groups = new Map<string, { count: number; value: number; currency: string }>();
    for (const item of moneyRows) {
      const key = `${item.row.contract?.category ?? item.row.draft?.category ?? 'Unclassified'} · ${item.currency}`;
      const current = groups.get(key) ?? { count: 0, value: 0, currency: item.currency };
      current.count += 1; current.value += item.usd; groups.set(key, current);
    }
    return [...groups.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => b.value - a.value);
  }, [moneyRows]);
  const bySupplier = useMemo(() => {
    const groups = new Map<string, { count: number; value: number; currency: string }>();
    for (const item of moneyRows) {
      const key = `${item.row.supplier || 'Supplier not selected'} · ${item.currency}`;
      const current = groups.get(key) ?? { count: 0, value: 0, currency: item.currency };
      current.count += 1; current.value += item.usd; groups.set(key, current);
    }
    return [...groups.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [moneyRows]);
  const clauseRecords = contracts.filter(row => row.draft?.clauses?.length);
  const clauseColumns = ['Rebate', 'Volume commitment', 'Payment Terms', 'Insurance', 'SLA'];
  const clauseRows = [...new Set(clauseRecords.map(row => row.supplier || 'Supplier not selected'))].map(supplier => {
    const records = clauseRecords.filter(row => (row.supplier || 'Supplier not selected') === supplier);
    return { supplier, records, count: records.length };
  }).sort((a, b) => b.count - a.count);
  const selectedNegotiations = negotiations.filter(item => contracts.some(row => row.id === item.id));
  const completedNegotiations = selectedNegotiations.filter(item => item.startedAt && item.completedAt);
  const reviewMedian = median(completedNegotiations.flatMap(item => { const days = daysBetween(item.startedAt, item.completedAt); return days === null ? [] : [days]; }));
  const roundsMedian = median(selectedNegotiations.map(item => item.round));
  const clauseChangePercent = (() => {
    const all = selectedNegotiations.flatMap(item => item.clauses);
    return all.length ? Math.round(all.filter(clause => clause.proposed.trim() !== clause.original.trim()).length / all.length * 100) : null;
  })();
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Active committed value" value={moneyRows.length ? compactMoney(totalUsd) : '—'} detail={`${moneyRows.length} active contracts with a recorded value`} />
      <Metric label="Active contracts" value={String(active.length)} detail="Current filtered portfolio" />
      <Metric label="Draft to signed · avg time" value={cycle.averageTimeToSignature === null ? '—' : `${cycle.averageTimeToSignature} days`} detail={`${cycle.sampleSize} complete lifecycle histories`} />
      <Metric label="Typical payment terms" value={paymentMedian === null ? '—' : `Net ${paymentMedian}`} detail={paymentTerms.length ? `Median across ${paymentTerms.length} active contracts` : 'No payment-term data recorded'} />
    </div>

    <Tabs defaultValue="spend" className="space-y-4">
      <div className="overflow-x-auto"><TabsList aria-label="Analytics sections" className="h-auto min-w-max justify-start gap-1 rounded-lg"><TabsTrigger value="spend">Spend & suppliers</TabsTrigger><TabsTrigger value="commercial">Commercial terms</TabsTrigger><TabsTrigger value="negotiation">Negotiation performance</TabsTrigger><TabsTrigger value="compliance-risk">Compliance & risk</TabsTrigger></TabsList></div>

      <TabsContent value="spend" className="space-y-4">
        <SectionHeading title="Spend & supplier coverage" description="See where active committed value sits across your categories and suppliers." />
        <div className="grid gap-4 xl:grid-cols-[1.2fr_.9fr]"><Card orientation="vertical" hasBorder className="overflow-hidden"><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Committed value by category</p><p className="mt-1 text-xs text-muted-foreground">Share of recorded active contract value</p></div><BreakdownTable rows={byCategory} columns={[{ key: 'name', label: 'Category' }]} /></Card><Card orientation="vertical" hasBorder className="overflow-hidden"><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Top suppliers by committed value</p><p className="mt-1 text-xs text-muted-foreground">Active agreements, ordered by value</p></div><BreakdownTable rows={bySupplier} columns={[{ key: 'name', label: 'Supplier' }]} /></Card></div>
      </TabsContent>

      <TabsContent value="commercial" className="space-y-4">
        <SectionHeading title="Commercial terms" description="Compare clause and payment-term information captured in contract drafts." />
        <div className="grid gap-3 md:grid-cols-3"><Metric label="Rebate included" value={clauseRecords.length ? `${clauseRecords.filter(row => row.draft!.clauses.some(clause => /rebate/i.test(clause.name))).length} / ${clauseRecords.length}` : '—'} detail={clauseRecords.length ? 'Contracts with clause data available' : 'No clause data recorded'} /><Metric label="Volume commitment" value={clauseRecords.length ? `${clauseRecords.filter(row => row.draft!.clauses.some(clause => /volume commitment/i.test(clause.name))).length} / ${clauseRecords.length}` : '—'} detail={clauseRecords.length ? 'Contracts with clause data available' : 'No clause data recorded'} /><Metric label="Typical payment terms" value={paymentMedian === null ? '—' : `Net ${paymentMedian}`} detail={paymentTerms.length ? `Median across ${paymentTerms.length} active agreements` : 'No payment-term data recorded'} /></div>
        <Card orientation="vertical" hasBorder className="overflow-hidden"><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Commercial terms in the selected portfolio</p><p className="mt-1 text-xs text-muted-foreground">Clause counts use drafts where clause data is recorded.</p></div><div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">{[{ name: 'Rebate', pattern: /rebate/i }, { name: 'Volume commitment', pattern: /volume commitment/i }, { name: 'Payment terms', pattern: /payment terms/i }, { name: 'Price formula', pattern: /price formula/i }].map(item => { const count = clauseRecords.filter(row => row.draft!.clauses.some(clause => item.pattern.test(clause.name))).length; const pct = clauseRecords.length ? Math.round(count / clauseRecords.length * 100) : 0; return <div key={item.name} className="bg-card p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{item.name}</p><span className="text-xs tabular-nums text-muted-foreground">{clauseRecords.length ? `${pct}%` : '—'}</span></div><p className="mt-1 text-lg font-semibold tabular-nums">{clauseRecords.length ? `${count} of ${clauseRecords.length}` : 'No data'}</p><Progress value={pct} className="mt-2 h-1.5" /></div>; })}</div></Card>
        <Card orientation="vertical" hasBorder className="overflow-hidden"><div className="flex items-center justify-between border-b px-4 py-3"><div><p className="text-sm font-semibold">Clause presence by supplier</p><p className="mt-1 text-xs text-muted-foreground">Presence does not indicate compliance.</p></div><span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{clauseRecords.length} records</span></div><div className="overflow-x-auto"><table className="w-full min-w-[48rem] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Supplier</th><th className="px-3 py-3 text-right font-medium">Contracts</th>{clauseColumns.map(name => <th key={name} className="px-3 py-3 text-center font-medium">{name}</th>)}</tr></thead><tbody className="divide-y">{clauseRows.map(item => <tr key={item.supplier}><th scope="row" className="px-4 py-3 font-medium">{item.supplier}</th><td className="px-3 py-3 text-right tabular-nums">{item.count}</td>{clauseColumns.map(name => { const count = item.records.filter(row => row.draft!.clauses.some(clause => clause.name.toLowerCase().includes(name.toLowerCase()))).length; return <td key={name} className="px-3 py-3 text-center"><span className={`inline-flex min-w-12 justify-center rounded-sm px-2 py-1 text-xs font-semibold tabular-nums ${count ? 'bg-primary-soft text-foreground' : 'bg-muted text-muted-foreground'}`}>{count}/{item.count}</span></td>; })}</tr>)}{!clauseRows.length && <tr><td colSpan={clauseColumns.length + 2} className="px-4 py-10 text-center text-sm text-muted-foreground">Clause presence will appear as clause data is captured in Connect.</td></tr>}</tbody></table></div></Card>
      </TabsContent>

      <TabsContent value="negotiation" className="space-y-4">
        <SectionHeading title="Negotiation performance" description="Understand where contract work takes time and how many review rounds it involves." />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]"><Card orientation="vertical" hasBorder><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Time by lifecycle stage</p><p className="mt-1 text-xs text-muted-foreground">Median elapsed days across complete tracked histories</p></div><CardContent className="space-y-4 p-4">{(['Draft','Redlining','DAG','Sign'] as const).map(stage => { const value = cycle.stageMedians[stage]; const max = Math.max(1, ...Object.values(cycle.stageMedians).filter((entry): entry is number => entry !== null)); return <div key={stage}><div className="mb-1 flex items-center justify-between gap-3 text-sm"><span>{stage === 'DAG' ? 'DAG approval' : stage === 'Sign' ? 'Signature' : stage === 'Draft' ? 'Drafting' : 'Legal & supplier review'}</span><strong className="tabular-nums">{value === null ? '—' : `${value}d`}</strong></div><Progress value={value === null ? 0 : value / max * 100} className="h-2" /></div>; })}<p className="text-xs text-muted-foreground">Stage durations are independent medians and do not add up to the full cycle.</p></CardContent></Card><Card orientation="vertical" hasBorder><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Redlining insights</p><p className="mt-1 text-xs text-muted-foreground">Calculated from recorded supplier review sessions</p></div><CardContent className="divide-y p-4 pt-0">{[['Supplier review duration', reviewMedian === null ? '—' : `${reviewMedian} days`], ['Median negotiation rounds', roundsMedian === null ? '—' : String(roundsMedian)], ['Clauses with proposed changes', clauseChangePercent === null ? '—' : `${clauseChangePercent}%`]].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 py-3 first:pt-4"><span className="text-sm text-muted-foreground">{label}</span><strong className="text-sm tabular-nums">{value}</strong></div>)}</CardContent></Card></div>
        <Card orientation="vertical" hasBorder className="overflow-hidden"><div className="border-b px-4 py-3"><p className="text-sm font-semibold">Supplier negotiation performance</p><p className="mt-1 text-xs text-muted-foreground">Review time, negotiation rounds and clauses changed.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[42rem] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Supplier</th><th className="px-3 py-3 text-right font-medium">Sample</th><th className="px-3 py-3 text-right font-medium">Review time</th><th className="px-3 py-3 text-right font-medium">Rounds</th><th className="px-3 py-3 text-right font-medium">Clauses changed</th></tr></thead><tbody className="divide-y">{[...new Set(selectedNegotiations.map(item => item.supplier))].map(supplier => { const sessions = selectedNegotiations.filter(item => item.supplier === supplier); const times = sessions.flatMap(item => { const duration = daysBetween(item.startedAt, item.completedAt); return duration === null ? [] : [duration]; }); const rounds = median(sessions.map(item => item.round)); const changed = sessions.flatMap(item => item.clauses); const changeRate = changed.length ? Math.round(changed.filter(clause => clause.original !== clause.proposed).length / changed.length * 100) : null; return <tr key={supplier}><th scope="row" className="px-4 py-3 font-medium">{supplier}</th><td className="px-3 py-3 text-right tabular-nums">{sessions.length}</td><td className="px-3 py-3 text-right tabular-nums">{median(times) === null ? '—' : `${median(times)}d`}</td><td className="px-3 py-3 text-right tabular-nums">{rounds ?? '—'}</td><td className="px-3 py-3 text-right tabular-nums">{changeRate === null ? '—' : `${changeRate}%`}</td></tr>; })}{!selectedNegotiations.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">No supplier negotiation histories are recorded for this selection.</td></tr>}</tbody></table></div></Card>
      </TabsContent>

      <TabsContent value="compliance-risk" className="space-y-4"><SectionHeading title="Compliance & risk questions" description="Compare recorded answers and identify questions with gaps." /><div className="grid gap-4 xl:grid-cols-2"><AnswersChart rows={contracts} kind="compliance"/><AnswersChart rows={contracts} kind="risk"/></div></TabsContent>
    </Tabs>
  </div>;
}
