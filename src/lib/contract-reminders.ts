import type { ClauseAlertDraft, ContractReminder, ContractReminderKind, ContractReminderOffset, DraftClause } from '@/data/contracts';

export const DEFAULT_REMINDER_OFFSETS: ContractReminderOffset[] = [
  { amount: 30, unit: 'days' },
  { amount: 14, unit: 'days' },
  { amount: 7, unit: 'days' },
];

export const CONTRACT_REMINDER_OPTIONS: { kind: Exclude<ContractReminderKind, 'clause'>; label: string }[] = [
  { kind: 'notice', label: 'Notice deadline' },
  { kind: 'priceReview', label: 'Price review' },
  { kind: 'rebate', label: 'Rebate date' },
  { kind: 'kpi', label: 'KPI / performance review' },
  { kind: 'spend', label: 'Spend review' },
  { kind: 'paymentTerms', label: 'Payment terms' },
  { kind: 'custom', label: 'Custom contract date' },
];

export function createContractReminder(
  kind: ContractReminderKind,
  owner: string,
  editors: string[],
  clause?: Pick<DraftClause, 'id' | 'name' | 'alert'>,
): ContractReminder {
  const option = CONTRACT_REMINDER_OPTIONS.find(item => item.kind === kind);
  return {
    id: kind + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    kind,
    title: clause?.alert?.title ?? clause?.name ?? option?.label ?? 'Contract expiration',
    date: '',
    ...(clause ? { clauseId: clause.id, clauseName: clause.name } : {}),
    offsets: DEFAULT_REMINDER_OFFSETS.map(offset => ({ ...offset })),
    recipients: [...new Set([owner, ...editors].filter(Boolean))],
    emailEnabled: clause?.alert?.emailEnabled ?? true,
    calendarEnabled: clause?.alert?.calendarEnabled ?? false,
    enabled: true,
  };
}

export function createDefaultExpirationReminder(owner: string, editors: string[]): ContractReminder {
  return {
    id: 'contract-expiration',
    kind: 'expiration',
    title: 'Contract expiration',
    date: '',
    offsets: [120, 60, 30].map(amount => ({ amount, unit: 'days' as const })),
    recipients: [...new Set([owner, ...editors].filter(Boolean))],
    emailEnabled: true,
    calendarEnabled: true,
    enabled: true,
  };
}

export function remindersFromClauses(clauses: DraftClause[], owner: string, editors: string[]): ContractReminder[] {
  return clauses.flatMap(clause => clause.alert ? [{
    ...createContractReminder('clause', owner, editors, clause),
    id: 'clause-' + clause.id,
    date: clause.alert.date,
    offsets: clause.alert.offsets.map(offset => ({ ...offset })),
  }] : []);
}

export function reminderFromField(kind: 'spend' | 'paymentTerms', alert: ClauseAlertDraft, owner: string, editors: string[]): ContractReminder {
  const option = CONTRACT_REMINDER_OPTIONS.find(item => item.kind === kind)!;
  return {
    id: 'field-' + kind,
    kind,
    title: alert.title || option.label,
    date: alert.date,
    offsets: alert.offsets.map(offset => ({ ...offset })),
    recipients: [...new Set([owner, ...editors].filter(Boolean))],
    emailEnabled: alert.emailEnabled,
    calendarEnabled: alert.calendarEnabled,
    enabled: true,
  };
}

export function defaultClauseAlert(title: string): ClauseAlertDraft {
  return { title, date: '', offsets: DEFAULT_REMINDER_OFFSETS.map(offset => ({ ...offset })), emailEnabled: true, calendarEnabled: false };
}

