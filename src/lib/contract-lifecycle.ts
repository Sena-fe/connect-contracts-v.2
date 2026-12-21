export const CONTRACT_LIFECYCLE_STAGES = ['Draft', 'Redlining', 'DAG', 'Sign', 'SAP setup'] as const;
export type ContractLifecycleStage = (typeof CONTRACT_LIFECYCLE_STAGES)[number];
export type ContractLifecycleAction = 'started' | 'completed';
export type ContractLifecycleSource = 'system' | 'demo';

/** Event log schema for measuring stage durations. Repeated stages use a new cycle number. */
export interface ContractLifecycleEvent {
  id: string;
  stage: ContractLifecycleStage;
  cycle: number;
  action: ContractLifecycleAction;
  occurredAt: string;
  source: ContractLifecycleSource;
  actor?: string;
}

export interface ContractLifecycleTracking {
  schemaVersion: 1;
  contractId: string;
  events: ContractLifecycleEvent[];
  updatedAt: string;
}

export type LifecycleProgressState = 'Drafting' | 'Redlining' | 'DAG' | 'Signing' | 'Completed';
export type LifecycleDuration = { stage: ContractLifecycleStage; cycle: number; days: number; source: ContractLifecycleSource };

const MS_PER_DAY = 86_400_000;
const BASE_STAGE_DAYS = [5, 14, 8, 4, 9] as const;

function dateOnly(value: string) {
  return value.slice(0, 10);
}

function shiftDate(value: string, days: number) {
  return new Date(Date.parse(`${dateOnly(value)}T00:00:00Z`) + days * MS_PER_DAY).toISOString();
}

function stableSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function eventId(contractId: string, stage: ContractLifecycleStage, cycle: number, action: ContractLifecycleAction) {
  return `${contractId}:${stage.toLowerCase().replaceAll(' ', '-')}:${cycle}:${action}`;
}

export function emptyLifecycleTracking(contractId: string, at = new Date().toISOString()): ContractLifecycleTracking {
  return { schemaVersion: 1, contractId, events: [], updatedAt: at };
}

export function buildDemoLifecycleTracking(contractId: string, progress: LifecycleProgressState, referenceDate: string): ContractLifecycleTracking {
  const seed = stableSeed(contractId);
  const activeIndex = progress === 'Drafting' ? 0 : progress === 'Redlining' ? 1 : progress === 'DAG' ? 2 : progress === 'Signing' ? 3 : CONTRACT_LIFECYCLE_STAGES.length;
  const days = BASE_STAGE_DAYS.map((base, index) => base + ((seed + index * 3) % 5) - 2);
  const completedCount = progress === 'Completed' ? CONTRACT_LIFECYCLE_STAGES.length : activeIndex;
  const activeElapsedDays = progress === 'Completed' ? 0 : 1 + (seed % Math.max(1, days[activeIndex]! - 1));
  const completedDays = days.slice(0, completedCount).reduce((total, value) => total + value, 0);
  let cursor = progress === 'Completed'
    ? shiftDate(referenceDate, -completedDays)
    : shiftDate(referenceDate, -(completedDays + activeElapsedDays));
  const events: ContractLifecycleEvent[] = [];

  for (let index = 0; index < completedCount; index += 1) {
    const stage = CONTRACT_LIFECYCLE_STAGES[index]!;
    const duration = days[index]!;
    const startedAt = cursor;
    const completedAt = shiftDate(startedAt, duration);
    events.push({ id: eventId(contractId, stage, 1, 'started'), stage, cycle: 1, action: 'started', occurredAt: startedAt, source: 'demo' });
    events.push({ id: eventId(contractId, stage, 1, 'completed'), stage, cycle: 1, action: 'completed', occurredAt: completedAt, source: 'demo' });
    cursor = completedAt;
  }

  if (progress !== 'Completed') {
    const stage = CONTRACT_LIFECYCLE_STAGES[activeIndex as 0 | 1 | 2 | 3]!;
    events.push({ id: eventId(contractId, stage, 1, 'started'), stage, cycle: 1, action: 'started', occurredAt: cursor, source: 'demo' });
  }

  return { schemaVersion: 1, contractId, events, updatedAt: referenceDate };
}

export function buildDemoLifecycleTrackingMap(contracts: { id: string; progress: LifecycleProgressState }[], referenceDate: string) {
  return Object.fromEntries(contracts.map(contract => [contract.id, buildDemoLifecycleTracking(contract.id, contract.progress, referenceDate)]));
}

export function recordLifecycleStageStart(
  tracking: ContractLifecycleTracking,
  stage: ContractLifecycleStage,
  occurredAt = new Date().toISOString(),
  source: ContractLifecycleSource = 'system',
  actor?: string,
): ContractLifecycleTracking {
  const stageEvents = tracking.events.filter(event => event.stage === stage);
  const latestCycle = Math.max(0, ...stageEvents.map(event => event.cycle));
  const latestStarted = stageEvents.filter(event => event.cycle === latestCycle && event.action === 'started').at(-1);
  const latestCompleted = stageEvents.some(event => event.cycle === latestCycle && event.action === 'completed');
  if (latestStarted && !latestCompleted) {
    if (source !== 'system' || latestStarted.source !== 'demo') return tracking;
    const events = tracking.events.map(event => event.id === latestStarted.id
      ? { ...event, occurredAt, source, ...(actor ? { actor } : {}) }
      : event);
    return { ...tracking, events, updatedAt: occurredAt };
  }

  const events = [...tracking.events];
  const stageIndex = CONTRACT_LIFECYCLE_STAGES.indexOf(stage);
  const precedingActive = [...events].reverse().find(event => event.action === 'started' && !events.some(completion => completion.stage === event.stage && completion.cycle === event.cycle && completion.action === 'completed'));
  if (precedingActive && CONTRACT_LIFECYCLE_STAGES.indexOf(precedingActive.stage) < stageIndex) {
    events.push({ id: eventId(tracking.contractId, precedingActive.stage, precedingActive.cycle, 'completed'), stage: precedingActive.stage, cycle: precedingActive.cycle, action: 'completed', occurredAt, source, ...(actor ? { actor } : {}) });
  }
  const cycle = latestCycle + 1;
  events.push({ id: eventId(tracking.contractId, stage, cycle, 'started'), stage, cycle, action: 'started', occurredAt, source, ...(actor ? { actor } : {}) });
  return { ...tracking, events, updatedAt: occurredAt };
}

export function recordLifecycleStageCompletion(
  tracking: ContractLifecycleTracking,
  stage: ContractLifecycleStage,
  occurredAt = new Date().toISOString(),
  source: ContractLifecycleSource = 'system',
  actor?: string,
): ContractLifecycleTracking {
  const active = [...tracking.events].reverse().find(event => event.stage === stage && event.action === 'started' && !tracking.events.some(candidate => candidate.stage === stage && candidate.cycle === event.cycle && candidate.action === 'completed'));
  const started = active ?? { id: eventId(tracking.contractId, stage, Math.max(1, ...tracking.events.filter(event => event.stage === stage).map(event => event.cycle)) + 1, 'started'), stage, cycle: Math.max(1, ...tracking.events.filter(event => event.stage === stage).map(event => event.cycle)) + 1, action: 'started' as const, occurredAt, source, ...(actor ? { actor } : {}) };
  const events = active ? [...tracking.events] : [...tracking.events, started];
  events.push({ id: eventId(tracking.contractId, stage, started.cycle, 'completed'), stage, cycle: started.cycle, action: 'completed', occurredAt, source, ...(actor ? { actor } : {}) });
  return { ...tracking, events, updatedAt: occurredAt };
}

export function lifecycleDurations(tracking: ContractLifecycleTracking): LifecycleDuration[] {
  return CONTRACT_LIFECYCLE_STAGES.flatMap(stage => {
    const cycles = [...new Set(tracking.events.filter(event => event.stage === stage).map(event => event.cycle))];
    return cycles.flatMap(cycle => {
      const started = tracking.events.find(event => event.stage === stage && event.cycle === cycle && event.action === 'started');
      const completed = tracking.events.find(event => event.stage === stage && event.cycle === cycle && event.action === 'completed');
      if (!started || !completed) return [];
      const days = Math.max(0, Math.round((Date.parse(completed.occurredAt) - Date.parse(started.occurredAt)) / MS_PER_DAY));
      return Number.isFinite(days) ? [{ stage, cycle, days, source: completed.source }] : [];
    });
  });
}

export function lifecycleTotalDays(tracking: ContractLifecycleTracking, through: ContractLifecycleStage[]): number | null {
  const durations = lifecycleDurations(tracking);
  const stageTotals = through.map(stage => durations.filter(duration => duration.stage === stage).reduce((total, duration) => total + duration.days, 0));
  if (stageTotals.some(total => total === 0)) return null;
  return stageTotals.reduce((total, days) => total + days, 0);
}

export interface LifecyclePortfolioSummary {
  sampleSize: number;
  stageMedians: Record<ContractLifecycleStage, number | null>;
  averageTimeToSignature: number | null;
  averageExecutionReadiness: number | null;
  averageSignedToReadiness: number | null;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2);
}

function average(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((total, value) => total + value, 0) / values.length) : null;
}

/** Stage medians and end-to-end averages use complete per-contract event histories. */
export function lifecyclePortfolioSummary(records: Record<string, ContractLifecycleTracking>): LifecyclePortfolioSummary {
  const completedRecords = Object.values(records).filter(record =>
    CONTRACT_LIFECYCLE_STAGES.every(stage => lifecycleDurations(record).some(duration => duration.stage === stage)),
  );
  const stageMedians = Object.fromEntries(CONTRACT_LIFECYCLE_STAGES.map(stage => [
    stage,
    median(completedRecords.flatMap(record => lifecycleDurations(record).filter(duration => duration.stage === stage).map(duration => duration.days))),
  ])) as Record<ContractLifecycleStage, number | null>;
  return {
    sampleSize: completedRecords.length,
    stageMedians,
    averageTimeToSignature: average(completedRecords.flatMap(record => {
      const value = lifecycleTotalDays(record, CONTRACT_LIFECYCLE_STAGES.slice(0, 4));
      return value === null ? [] : [value];
    })),
    averageExecutionReadiness: average(completedRecords.flatMap(record => {
      const value = lifecycleTotalDays(record, [...CONTRACT_LIFECYCLE_STAGES]);
      return value === null ? [] : [value];
    })),
    averageSignedToReadiness: average(completedRecords.flatMap(record =>
      lifecycleDurations(record).filter(duration => duration.stage === 'SAP setup').map(duration => duration.days),
    )),
  };
}

