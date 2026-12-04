ALTER TABLE public.clauses
  ADD COLUMN IF NOT EXISTS created_by_team text NOT NULL DEFAULT 'Legal',
  ADD COLUMN IF NOT EXISTS category_scope jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.clauses
SET created_by_team = 'Procurement'
WHERE status = 'Personal';
