-- Append-only lifecycle events for contract cycle-time reporting.
-- Contract records currently live in the prototype client, so contract_id is
-- intentionally not a foreign key. Add the FK when the contracts table exists.
CREATE TABLE public.contract_lifecycle_events (
  id text PRIMARY KEY,
  contract_id text NOT NULL,
  schema_version smallint NOT NULL DEFAULT 1,
  stage text NOT NULL,
  cycle integer NOT NULL DEFAULT 1,
  action text NOT NULL,
  occurred_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'system',
  actor_id text,
  actor_label text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contract_lifecycle_events_schema_version CHECK (schema_version = 1),
  CONSTRAINT contract_lifecycle_events_stage CHECK (stage IN ('Draft', 'Redlining', 'DAG', 'Sign', 'SAP setup')),
  CONSTRAINT contract_lifecycle_events_cycle CHECK (cycle > 0),
  CONSTRAINT contract_lifecycle_events_action CHECK (action IN ('started', 'completed')),
  CONSTRAINT contract_lifecycle_events_source CHECK (source IN ('system', 'demo')),
  CONSTRAINT contract_lifecycle_events_contract_stage_cycle_action UNIQUE (contract_id, stage, cycle, action)
);

CREATE INDEX contract_lifecycle_events_contract_time_idx
  ON public.contract_lifecycle_events (contract_id, occurred_at);
CREATE INDEX contract_lifecycle_events_stage_source_time_idx
  ON public.contract_lifecycle_events (stage, source, occurred_at);

ALTER TABLE public.contract_lifecycle_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contract_lifecycle_events FROM anon, authenticated;
GRANT ALL ON public.contract_lifecycle_events TO service_role;
