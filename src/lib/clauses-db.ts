// Clause library is saved in the database (open demo policies, no sign-in); drafts and reviews stay session-only and copy wording from it.
import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { LibraryClause, Risk } from '@/data/contracts';

type Row = {
  id: string; name: string; family: string; risk: string; owner: string; standard: string; fallbacks: unknown; never_accept: string;
  usage: number; deviation_rate: number; contract_types: unknown; jurisdiction: string; guidance: string; status: string;
  versions: unknown; activity: unknown; review_note: string; created_by_team?: string; category_scope?: unknown;
};
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function clauseFromRow(r: Row): LibraryClause {
  return {
    id: r.id, name: r.name, family: r.family, risk: r.risk as Risk, owner: r.owner, standard: r.standard,
    fallbacks: arr<string>(r.fallbacks), neverAccept: r.never_accept, usage: r.usage, deviationRate: r.deviation_rate,
    contractTypes: arr<string>(r.contract_types), jurisdiction: r.jurisdiction, guidance: r.guidance,
    status: r.status as LibraryClause['status'], versions: arr<LibraryClause['versions'][number]>(r.versions),
    activity: arr<string>(r.activity), reviewNote: r.review_note,
    createdByTeam: r.created_by_team === 'Procurement' ? 'Procurement' : 'Legal',
    categoryScope: arr<NonNullable<LibraryClause['categoryScope']>[number]>(r.category_scope),
  };
}
export function clauseToRow(c: LibraryClause) {
  return {
    id: c.id, name: c.name, family: c.family, risk: c.risk, owner: c.owner, standard: c.standard, fallbacks: c.fallbacks,
    never_accept: c.neverAccept, usage: c.usage, deviation_rate: c.deviationRate, contract_types: c.contractTypes,
    jurisdiction: c.jurisdiction, guidance: c.guidance, status: c.status, versions: c.versions, activity: c.activity, review_note: c.reviewNote,
    created_by_team: c.createdByTeam ?? (c.status === 'Personal' ? 'Procurement' : 'Legal'), category_scope: c.categoryScope ?? [],
  };
}

export const clausesQuery = queryOptions({
  queryKey: ['clauses'],
  queryFn: async () => {
    const { data, error } = await supabase.from('clauses').select('*').order('id');
    if (error) throw error;
    return (data as Row[]).map(clauseFromRow);
  },
});

export async function persistClause(c: LibraryClause) {
  const { error } = await supabase.from('clauses').upsert(clauseToRow(c) as never);
  if (error) throw new Error(error.message);
}
