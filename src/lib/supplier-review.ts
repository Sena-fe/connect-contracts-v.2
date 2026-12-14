import { LIBRARY_CLAUSES, type NegotiationSession, type SupplierReviewChange, type SupplierReviewComment, type SupplierReviewRecipient, type SupplierReviewState } from '@/data/contracts';

type Review = SupplierReviewState;

export function saveSupplierChange(session: NegotiationSession, input: Omit<SupplierReviewChange, 'id' | 'round' | 'status' | 'pendingAtClosure'>): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase === 'In DAG') return session;
  const id = `${review.round}-${input.reviewerId}-${input.clauseId}`;
  const current = review.changes.find(change => change.id === id);
  const otherChanges = review.changes.filter(change => change.round === review.round && change.clauseId === input.clauseId && change.reviewerId !== input.reviewerId && !['Accepted', 'Rejected', 'Confirmed'].includes(change.status));
  const conflict = otherChanges.some(change => change.kind !== input.kind || change.proposed.trim() !== input.proposed.trim());
  const nextChange: SupplierReviewChange = { ...input, ...(current?.sourceWordImportId?{sourceWordImportId:current.sourceWordImportId}:{}), ...(current?.sourceWordChangeId?{sourceWordChangeId:current.sourceWordChangeId}:{}), ...(current?.structuredField?{structuredField:current.structuredField}:{}), id, round: review.round, status: conflict ? 'Conflict' : 'Needs buyer' };
  const changes = current ? review.changes.map(change => change.id === id ? nextChange : conflict && otherChanges.some(other => other.id === change.id) ? { ...change, status: 'Conflict' as const } : change) : [...review.changes.map(change => conflict && otherChanges.some(other => other.id === change.id) ? { ...change, status: 'Conflict' as const } : change), nextChange];
  const recipients = review.recipients.map(person => person.id === input.reviewerId ? { ...person, status: 'Reviewing' as const } : person);
  return withReview(session, { ...review, phase: review.phase === 'Legal review' ? 'Legal review' : 'Supplier review', closed: false, recipients, changes, activity: [`${input.reviewerName} saved a ${input.kind.toLowerCase()} proposal · round ${review.round}`, ...review.activity] });
}

export function addSupplierReviewComment(session: NegotiationSession, comment: Omit<SupplierReviewComment, 'id' | 'round' | 'audience'> & { audience?: SupplierReviewComment['audience'] }): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase === 'In DAG' || !comment.text.trim()) return session;
  const next: SupplierReviewComment = { ...comment, id: `comment-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, round: review.round, audience: comment.audience ?? 'Supplier-visible' };
  return withReview(session, { ...review, comments: [...review.comments, next], recipients: review.recipients.map(person => person.id === comment.authorId && person.status !== 'Submitted' ? { ...person, status: 'Reviewing' as const } : person), activity: [`${comment.authorName} commented on ${comment.clauseName} · round ${review.round}`, ...review.activity] });
}

export function assignSupplierChange(session: NegotiationSession, changeId: string, assignedTo: SupplierReviewChange['assignedTo']): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || !change || review.closed || review.phase === 'In DAG') return session;
  const changes = review.changes.map(item => {
    if (item.id !== changeId) return item;
    const { assignmentStatus: _assignmentStatus, ...unassigned } = item;
    return assignedTo ? { ...item, assignedTo, assignmentStatus: 'Open' as const } : { ...unassigned, assignedTo: null };
  });
  return withReview(session, {
    ...review,
    changes,
    activity: [`${change.clauseName} ${assignedTo ? `assigned to ${assignedTo}` : 'assignment cleared'}`, ...review.activity],
  });
}

export function resolveSupplierChangeAssignment(session: NegotiationSession, changeId: string, resolved: boolean): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || !change?.assignedTo || review.closed || review.phase === 'In DAG') return session;
  return withReview(session, {
    ...review,
    changes: review.changes.map(item => item.id === changeId ? { ...item, assignmentStatus: resolved ? 'Resolved' as const : 'Open' as const } : item),
    activity: [`${change.clauseName} ${resolved ? 'marked resolved' : 'reopened'} · ${change.assignedTo}`, ...review.activity],
  });
}

export function addInternalReviewNote(session: NegotiationSession, authorName: string, text: string, clauseId = 'general', clauseName = 'Internal review'): NegotiationSession {
  const review = session.supplierReview;
  if (!review || !text.trim()) return session;
  const note: SupplierReviewComment = { id: `internal-${Date.now()}`, round: review.round, clauseId, clauseName, authorId: 'internal', authorName, audience: 'Internal', text: text.trim() };
  return withReview(session, { ...review, comments: [...review.comments, note], activity: [`Internal note added by ${authorName}`, ...review.activity] });
}

export function submitSupplierContribution(session: NegotiationSession, reviewerId: string): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase === 'In DAG') return session;
  const person = review.recipients.find(item => item.id === reviewerId);
  if (!person) return session;
  return withReview(session, { ...review, recipients: review.recipients.map(item => item.id === reviewerId ? { ...item, status: 'Submitted' as const } : item), activity: [`${person.name} submitted their review · round ${review.round}`, ...review.activity] });
}

export function sendSupplierChangeToLegal(session: NegotiationSession, changeId: string, note: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || !review.inviteActive || review.phase === 'In DAG' || !change || !note.trim()) return session;
  return withReview(session, { ...review, phase: 'Legal review', changes: review.changes.map(item => item.id === changeId ? { ...item, status: 'Legal review', legalNote: note.trim(), legalReviewed: false, legalApproved: false } : item), activity: [`${change.clauseName} sent to Legal for a contract-specific exception review`, ...review.activity] });
}

export function decideSupplierException(session: NegotiationSession, changeId: string, approved: boolean, note: string, legalWording?: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || change?.status !== 'Legal review' || !note.trim()) return session;
  const status: SupplierReviewChange['status'] = approved ? 'Legal approved' : 'Needs buyer';
  const changes = review.changes.map(item => item.id === changeId ? { ...item, status, legalNote: note.trim(), legalReviewed: true, legalApproved: approved, ...(legalWording?.trim() ? { buyerReply: legalWording.trim() } : {}) } : item);
  const phase = changes.some(item => item.status === 'Legal review') ? 'Legal review' : 'Supplier review';
  return withReview(session, { ...review, phase, changes, activity: [`Legal ${approved ? 'approved an exception for this contract' : 'returned guidance to Buyer'} · ${change.clauseName}`, ...review.activity] });
}

export function decideSupplierChange(session: NegotiationSession, changeId: string, decision: 'accept' | 'reject' | 'counter', buyerReply = ''): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review?.inviteActive || review.phase === 'In DAG' || !change || ['Conflict', 'Legal review'].includes(change.status)) return session;
  if (decision === 'counter' && !buyerReply.trim()) return session;
  if (decision === 'accept' && legalControlledChange(change) && !change.legalApproved) return session;
  if (decision === 'accept' && change.legalReviewed && !change.legalApproved) return session;
  const status = decision === 'accept' ? 'Accepted' : decision === 'reject' ? 'Awaiting supplier' : 'Countered';
  const reply = decision === 'accept' ? change.proposed : decision === 'reject' ? change.original : buyerReply.trim();
  const changes: SupplierReviewChange[] = review.changes.map(item => item.id === changeId ? { ...item, status, buyerReply: reply } : item);
  const phase = changes.some(item => item.status === 'Legal review') ? 'Legal review' : 'Supplier review';
  const acceptedText = decision === 'accept' ? change.proposed : undefined;
  const clauses = acceptedText === undefined ? session.clauses : session.clauses.map(clause => clause.id === change.clauseId && change.kind !== 'Remove' ? { ...clause, resolved: acceptedText } : clause);
  const resolvedTerms = decision === 'accept' && change.target === 'Term' && change.termKey ? { ...review.resolvedTerms, [change.termKey]: change.proposed } : review.resolvedTerms;
  return { ...session, clauses, supplierReview: { ...review, phase, changes, ...(resolvedTerms ? { resolvedTerms } : {}), activity: [`Buyer ${decision === 'accept' ? 'accepted' : decision === 'reject' ? 'rejected' : 'countered'} ${change.clauseName}`, ...review.activity] } };
}

export function selectSupplierConflictProposal(session: NegotiationSession, changeId: string): NegotiationSession {
  const review = session.supplierReview;
  const chosen = review?.changes.find(item => item.id === changeId && item.status === 'Conflict');
  if (!review?.inviteActive || review.phase === 'In DAG' || !chosen) return session;
  const changes = review.changes.map(item => item.round === chosen.round && item.clauseId === chosen.clauseId && item.status === 'Conflict'
    ? { ...item, status: item.id === changeId ? 'Needs buyer' as const : 'Superseded' as const, buyerReply: item.id === changeId ? 'Selected by Buyer for triage' : 'Not selected due to conflicting supplier proposals' }
    : item);
  return withReview(session, { ...review, changes, activity: [`Buyer selected ${chosen.reviewerName}'s proposal for ${chosen.clauseName}`, ...review.activity] });
}

export function confirmBuyerResponse(session: NegotiationSession, reviewerId: string, changeId: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  const reviewer = review?.recipients.find(item => item.id === reviewerId);
  if (!review?.inviteActive || review.phase === 'In DAG' || !change || !reviewer || !['Awaiting supplier', 'Countered'].includes(change.status)) return session;
  const agreedText = change.status === 'Countered' ? (change.buyerReply ?? change.original) : change.original;
  const clauses = change.target === 'Term' ? session.clauses : session.clauses.map(clause => clause.id === change.clauseId ? { ...clause, resolved: agreedText } : clause);
  const resolvedTerms = change.target === 'Term' && change.termKey ? { ...review.resolvedTerms, [change.termKey]: agreedText } : review.resolvedTerms;
  const changes = review.changes.map(item => item.id === changeId ? { ...item, status: 'Confirmed' as const } : item);
  const phase = changes.some(item => item.status === 'Legal review') ? 'Legal review' : 'Supplier review';
  return { ...session, clauses, supplierReview: { ...review, phase, changes, ...(resolvedTerms ? { resolvedTerms } : {}), activity: [`${reviewer.name} confirmed the Buyer response for ${change.clauseName}`, ...review.activity] } };
}

export function legalControlledChange(change: SupplierReviewChange): boolean {
  if (change.target === 'Term' && change.termKey !== 'law') return false;
  if (change.kind === 'Add') return true;
  const normalize = (value: string) => value.replace(/^\s*\d+\.\s*/, '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const clauseName = normalize(change.clauseName);
  const clause = LIBRARY_CLAUSES.find(item => item.id === change.clauseId || normalize(item.name) === clauseName);
  if (!clause) return true;
  if (clause.family === 'Commercial') return false;
  if (change.kind === 'Remove') return true;
  const approved = [clause.standard, ...clause.fallbacks].map(text => text.trim());
  if (change.target === 'Term' && change.termKey === 'law') return !approved.some(wording => wording.toLowerCase().includes(change.proposed.trim().toLowerCase()));
  return !approved.includes(change.proposed.trim());
}

export function supplierReviewCanGoToDag(session: NegotiationSession): boolean {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.phase === 'In DAG') return false;
  if (!review.recipients.length || !review.recipients.every(person => person.status === 'Submitted')) return false;
  return review.changes.every(change => ['Accepted', 'Confirmed', 'Superseded', 'Reviewed'].includes(change.status));
}

export function supplierReviewReadyForDag(session: NegotiationSession): NegotiationSession {
  const review = session.supplierReview;
  if (!review || !supplierReviewCanGoToDag(session)) return session;
  const resolved = new Map<string, string>();
  const removed = new Set<string>();
  for (const change of review.changes) {
    if (change.status === 'Accepted' && change.kind === 'Remove') removed.add(change.clauseId);
    else if (change.status === 'Accepted') resolved.set(change.clauseId, change.proposed);
  }
  const clauses = session.clauses.filter(clause => !removed.has(clause.id)).map(clause => ({ ...clause, resolved: resolved.get(clause.id) ?? clause.resolved ?? clause.original, decision: 'Accepted' as const }));
  const nextReview = { ...review, phase: 'In DAG' as const, inviteActive: false, closed: true, activity: ['Agreed version sent to DAG · simulated', ...review.activity] };
  return { ...session, status: 'Agreed', clauses, exceptionNote: session.exceptionNote || 'Supplier review complete; no unresolved Legal exceptions.', supplierReview: nextReview, activity: ['Supplier review handed off to DAG · simulated', ...session.activity] };
}

export function withSupplierReview(session: NegotiationSession, review: Review): NegotiationSession { return withReview(session, review); }

function withReview(session: NegotiationSession, review: Review): NegotiationSession {
  const additions = review.activity.filter(item => !session.supplierReview?.activity.includes(item));
  return { ...session, supplierReview: review, activity: [...additions, ...session.activity] };
}
