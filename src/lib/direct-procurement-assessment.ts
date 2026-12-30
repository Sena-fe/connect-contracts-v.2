import { BUYER_POLICY, type AuthoringDraft, type DraftContent } from '@/data/contracts';

export type DirectAssessment = NonNullable<DraftContent['directAssessment']>;

export function directAssessmentScore(draft: Pick<AuthoringDraft, 'directAssessment' | 'extensionOption' | 'paymentDays' | 'end' | 'start' | 'clauses' | 'rebateTerms'>) {
  const a = draft.directAssessment ?? {};
  const clauseExists = (needle: string) => draft.clauses.some(clause => `${clause.id} ${clause.name}`.toLocaleLowerCase().includes(needle));
  const termMonths = draft.start && draft.end ? Math.max(0, (new Date(draft.end).getFullYear() - new Date(draft.start).getFullYear()) * 12 + new Date(draft.end).getMonth() - new Date(draft.start).getMonth()) : undefined;
  const items: Array<number | undefined> = [];
  if (a.volumeContractType) items.push(a.volumeContractType.startsWith('Requirements') ? 1 : a.volumeContractType.startsWith('Volume based') ? 0.5 : 0);
  if (a.volumeTolerance) items.push(a.volumeTolerance.startsWith('Better') ? 1 : a.volumeTolerance.startsWith('Between') ? 0.5 : 0);
  const takeOrPayClauseExists = clauseExists('take-or-pay') || clauseExists('minimum volume');
  if (takeOrPayClauseExists) items.push(0);
  else if (a.takeOrPay) items.push(a.takeOrPay === 'Do not include' ? 1 : 0);
  if (a.priceBreakdownClear !== undefined) items.push(a.priceBreakdownClear ? 1 : 0);
  if (a.currencyFxExposure) items.push(a.currencyFxExposure.startsWith('100%') ? 1 : a.currencyFxExposure.startsWith('>50%') ? 0.5 : 0);
  if (a.commodityIndexAssessment) items.push(a.commodityIndexAssessment === 'Clear and traceable index' ? 1 : a.commodityIndexAssessment === 'Partial transparency' ? 0.5 : 0);
  if (a.pafApplication) items.push(a.pafApplication === 'Flat or price reduction' ? 1 : a.pafApplication === 'Maximum 50% of CPI/PPI' ? 0.5 : 0);
  if (a.pafFxAligned) items.push(a.pafFxAligned === 'Aligned' ? 1 : 0);
  if (draft.paymentDays) items.push(Number(draft.paymentDays) > 120 ? 1 : Number(draft.paymentDays) >= BUYER_POLICY.paymentDays ? 0.5 : 0);
  if (draft.rebateTerms !== undefined || clauseExists('rebate')) items.push(1);
  else if (a.rebateAssessment) items.push(a.rebateAssessment === 'Yes' ? 1 : 0);
  if (a.mfn === 'Included' || clauseExists('mfn')) items.push(1);
  else if (a.mfn === 'Not included') items.push(termMonths === undefined || termMonths === 36 ? undefined : termMonths < 36 ? 0.5 : 0);
  if (a.meetCompetition === 'Included' || clauseExists('meet competition')) items.push(1);
  else if (a.meetCompetition === 'Not included') items.push(termMonths === undefined || termMonths === 36 ? undefined : termMonths < 36 ? 0.5 : 0);
  else if (a.meetCompetition === 'Not desired / not applicable') items.push(undefined);
  if (a.continuousImprovement === 'Specific category commitment') items.push(1);
  else if (a.continuousImprovement === 'Generic commitment') items.push(0.5);
  else if (clauseExists('continuous improvement')) {
    const wording = draft.clauses.find(clause => clause.name.toLocaleLowerCase().includes('continuous improvement'))?.text.toLocaleLowerCase() ?? '';
    items.push(/category|lightweight|yield|specific commitment|measurable/.test(wording) ? 1 : 0.5);
  }
  else if (a.continuousImprovement === 'Not included') items.push(termMonths !== undefined && termMonths < 36 ? undefined : 0);
  if (a.tollingRights) items.push(a.tollingRights === 'Included or not relevant' ? 1 : a.tollingRights === 'Partly included' ? 0.5 : 0);
  else if (clauseExists('tolling')) items.push(1);
  const sustainabilityClause = draft.clauses.find(clause => `${clause.id} ${clause.name}`.toLocaleLowerCase().includes('sustainability'));
  const sustainabilityValue = a.sustainability ?? (sustainabilityClause ? /advanced/i.test(sustainabilityClause.text) ? 'Eclipse Advanced' : /minimal/i.test(sustainabilityClause.text) ? 'Minimal or none' : 'Eclipse' : undefined);
  if (sustainabilityValue) items.push(sustainabilityValue === 'Eclipse Advanced' ? 1 : sustainabilityValue === 'Eclipse' ? 0.5 : 0);
  const scored = items.filter((value): value is number => value !== undefined);
  return { score: scored.reduce((sum, value) => sum + value, 0), count: scored.length, average: scored.length ? scored.reduce((sum, value) => sum + value, 0) / scored.length : undefined };
}
