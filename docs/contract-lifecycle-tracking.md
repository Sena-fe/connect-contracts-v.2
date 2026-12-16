# Contract lifecycle tracking

## Purpose

The My Work lifecycle panel uses per-contract stage events instead of fixed durations. Demo histories are seeded per contract in memory; the same schema accepts authoritative events from a future workflow backend.

## Version 1 record

The in-memory record is keyed by contract ID:

```ts
interface ContractLifecycleTracking {
  schemaVersion: 1;
  contractId: string;
  updatedAt: string; // ISO 8601 timestamp
  events: Array<{
    id: string;
    stage: 'Draft' | 'Redlining' | 'DAG' | 'Sign' | 'SAP setup';
    cycle: number; // increments when a stage is restarted
    action: 'started' | 'completed';
    occurredAt: string; // ISO 8601 timestamp
    source: 'demo' | 'system';
    actor?: string;
  }>;
}
```

Each stage has a start and completion event. A stage still in progress has only a start event and is excluded from completed-duration medians. Re-entering a completed stage creates a new cycle, preserving prior history. Stage transitions close the preceding active stage when appropriate.

## Demo seeding and dashboard calculations

Seed histories are deterministic per contract ID and remain session-only. They are marked `source: 'demo'`. The dashboard calculates the median duration for each stage, median time to signature (Draft through Sign), and median execution readiness (Draft through SAP setup) from completed histories only. The displayed sample size counts complete histories used in those calculations.

The database event table is defined in `supabase/migrations/0003_contract_lifecycle_tracking.sql`. It stores one row per event, with a uniqueness constraint on contract, stage, cycle, and action so retries are idempotent. Demo histories are not written to the database.

## Connecting production workflow events

The request context exposes `recordLifecycleStageStart(contractId, stage, occurredAt?, actor?)` and `recordLifecycleStageCompletion(...)`. Production workflow handlers should emit events at the authoritative transition boundary, with server timestamps and authenticated actor IDs. Persist event history using the migration table and enforce contract access in the server/API layer before exposing rows to a user. Exclude all `source: 'demo'` records from production analytics; authoritative imports should use `source: 'system'`. The current table is service-role only until the real contracts permissions model is connected.

## Current prototype event hooks

- Saving a new draft records Draft start.
- Entering negotiation records Redlining start.
- Saving an approval records DAG start.
- Preparing a signature packet records Sign start.
- Executing a packet records Sign completion and SAP setup start.

SAP setup completion is intentionally left for future workflow integration because the prototype does not currently model that operational milestone.
