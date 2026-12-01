import { LIBRARY_CLAUSES, type NegotiationSession, type SupplierReviewChange, type SupplierReviewComment, type SupplierReviewRecipient, type SupplierReviewState } from '@/data/contracts';

type Review = SupplierReviewState;

export function saveSupplierChange(session: NegotiationSession, input: Omit<SupplierReviewChange, 'id' | 'round' | 'status' | 'pendingAtClosure'>): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || !['Supplier review', 'Awaiting supplier'].includes(review.phase)) return session;
  const id = `${review.round}-${input.reviewerId}-${input.clauseId}`;
  const current = review.changes.find(change => change.id === id);
  const otherChanges = review.changes.filter(change => change.round === review.round && change.clauseId === input.clauseId && change.reviewerId !== input.reviewerId && !['Accepted', 'Rejected', 'Confirmed'].includes(change.status));
  const conflict = otherChanges.some(change => change.kind !== input.kind || change.proposed.trim() !== input.proposed.trim());
  const nextChange: SupplierReviewChange = { ...input, id, round: review.round, status: conflict ? 'Conflict' : 'Needs buyer' };
  const changes = current ? review.changes.map(change => change.id === id ? nextChange : conflict && otherChanges.some(other => other.id === change.id) ? { ...change, status: 'Conflict' as const } : change) : [...review.changes.map(change => conflict && otherChanges.some(other => other.id === change.id) ? { ...change, status: 'Conflict' as const } : change), nextChange];
  const recipients = review.recipients.map(person => person.id === input.reviewerId ? { ...person, status: 'Reviewing' as const } : person);
  return withReview(session, { ...review, phase: 'Supplier review', closed: false, recipients, changes, activity: [`${input.reviewerName} saved a ${input.kind.toLowerCase()} proposal · round ${review.round}`, ...review.activity] });
}

export function addSupplierReviewComment(session: NegotiationSession, comment: Omit<SupplierReviewComment, 'id' | 'round' | 'audience'>): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase !== 'Supplier review' || !comment.text.trim()) return session;
  const next: SupplierReviewComment = { ...comment, id: `comment-${Date.now()}`, round: review.round, audience: 'Supplier-visible' };
  return withReview(session, { ...review, comments: [...review.comments, next], recipients: review.recipients.map(person => person.id === comment.authorId ? { ...person, status: 'Reviewing' as const } : person), activity: [`${comment.authorName} commented on ${comment.clauseName} · round ${review.round}`, ...review.activity] });
}

export function addInternalReviewNote(session: NegotiationSession, authorName: string, text: string, clauseId = 'general', clauseName = 'Internal review'): NegotiationSession {
  const review = session.supplierReview;
  if (!review || !text.trim()) return session;
  const note: SupplierReviewComment = { id: `internal-${Date.now()}`, round: review.round, clauseId, clauseName, authorId: 'internal', authorName, audience: 'Internal', text: text.trim() };
  return withReview(session, { ...review, comments: [...review.comments, note], activity: [`Internal note added by ${authorName}`, ...review.activity] });
}

export function submitSupplierContribution(session: NegotiationSession, reviewerId: string): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase !== 'Supplier review') return session;
  const person = review.recipients.find(item => item.id === reviewerId);
  if (!person) return session;
  return withReview(session, { ...review, recipients: review.recipients.map(item => item.id === reviewerId ? { ...item, status: 'Submitted' as const } : item), activity: [`${person.name} submitted their review · round ${review.round}`, ...review.activity] });
}

export function closeSupplierReviewRound(session: NegotiationSession): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || review.closed || review.phase !== 'Supplier review') return session;
  const submitted = new Set(review.recipients.filter(person => person.status === 'Submitted').map(person => person.id));
  const changes = review.changes.map(change => change.round === review.round ? { ...change, pendingAtClosure: !submitted.has(change.reviewerId) } : change);
  const pendingNames = review.recipients.filter(person => !submitted.has(person.id)).map(person => person.name);
  return withReview(session, { ...review, phase: 'Buyer review', closed: true, changes, recipients: review.recipients.map(person => submitted.has(person.id) ? person : { ...person, status: 'Pending submission' as const }), activity: [`Buyer closed round ${review.round}${pendingNames.length ? ` · saved contributions from ${pendingNames.join(', ')} kept as pending` : ''}`, ...review.activity] });
}

export function reopenSupplierReviewRound(session: NegotiationSession): NegotiationSession {
  const review = session.supplierReview;
  if (!review?.inviteActive || !review.closed || review.phase === 'In DAG') return session;
  const nextRound = review.round + 1;
  return withReview(session, { ...review, phase: 'Supplier review', closed: false, round: nextRound, recipients: review.recipients.map(person => ({ ...person, status: 'Invited' as const })), activity: [`Buyer reopened supplier review · round ${nextRound}`, ...review.activity] });
}

export function sendSupplierChangeToLegal(session: NegotiationSession, changeId: string, note: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || !review.closed || !['Buyer review', 'Legal review'].includes(review.phase) || !change || !note.trim()) return session;
  return withReview(session, { ...review, phase: 'Legal review', changes: review.changes.map(item => item.id === changeId ? { ...item, status: 'Legal review', legalNote: note.trim(), legalReviewed: false, legalApproved: false } : item), activity: [`${change.clauseName} sent to Legal for a contract-specific exception review`, ...review.activity] });
}

export function decideSupplierException(session: NegotiationSession, changeId: string, approved: boolean, note: string, legalWording?: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || change?.status !== 'Legal review' || !note.trim()) return session;
  const status: SupplierReviewChange['status'] = approved ? 'Legal approved' : 'Needs buyer';
  const changes = review.changes.map(item => item.id === changeId ? { ...item, status, legalNote: note.trim(), legalReviewed: true, legalApproved: approved, ...(legalWording?.trim() ? { buyerReply: legalWording.trim() } : {}) } : item);
  const phase = changes.some(item => ['Awaiting supplier', 'Countered'].includes(item.status)) ? 'Awaiting supplier' : changes.some(item => item.status === 'Legal review') ? 'Legal review' : 'Buyer review';
  return withReview(session, { ...review, phase, changes, activity: [`Legal ${approved ? 'approved an exception for this contract' : 'returned guidance to Buyer'} · ${change.clauseName}`, ...review.activity] });
}

export function decideSupplierChange(session: NegotiationSession, changeId: string, decision: 'accept' | 'reject' | 'counter', buyerReply = ''): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  if (!review || !review.closed || !['Buyer review', 'Legal review', 'Awaiting supplier'].includes(review.phase) || !change || ['Conflict', 'Legal review'].includes(change.status)) return session;
  if (decision === 'counter' && !buyerReply.trim()) return session;
  if (decision === 'accept' && change.legalReviewed && !change.legalApproved) return session;
  if (decision === 'accept' && change.status === 'Legal approved' && !change.legalNote) return session;
  const status = decision === 'accept' ? 'Accepted' : decision === 'reject' ? 'Awaiting supplier' : 'Countered';
  const reply = decision === 'accept' ? change.proposed : decision === 'reject' ? change.original : buyerReply.trim();
  const remaining = review.changes.filter(item => item.id !== changeId);
  const phase = decision !== 'accept' ? 'Awaiting supplier' : remaining.some(item => ['Awaiting supplier', 'Countered'].includes(item.status)) ? 'Awaiting supplier' : remaining.some(item => item.status === 'Legal review') ? 'Legal review' : 'Buyer review';
  const acceptedText = decision === 'accept' ? change.proposed : undefined;
  const clauses = acceptedText === undefined ? session.clauses : session.clauses.map(clause => clause.id === change.clauseId && change.kind !== 'Remove' ? { ...clause, resolved: acceptedText } : clause);
  const resolvedTerms = decision === 'accept' && change.target === 'Term' && change.termKey ? { ...review.resolvedTerms, [change.termKey]: change.proposed } : review.resolvedTerms;
  return { ...session, clauses, supplierReview: { ...review, phase, changes: review.changes.map(item => item.id === changeId ? { ...item, status, buyerReply: reply } : item), ...(resolvedTerms ? { resolvedTerms } : {}), activity: [`Buyer ${decision === 'accept' ? 'accepted' : decision === 'reject' ? 'rejected' : 'countered'} ${change.clauseName}`, ...review.activity] } };
}

export function selectSupplierConflictProposal(session: NegotiationSession, changeId: string): NegotiationSession {
  const review = session.supplierReview;
  const chosen = review?.changes.find(item => item.id === changeId && item.status === 'Conflict');
  if (!review || !review.closed || review.phase !== 'Buyer review' || !chosen) return session;
  const changes = review.changes.map(item => item.round === chosen.round && item.clauseId === chosen.clauseId && item.status === 'Conflict'
    ? { ...item, status: item.id === changeId ? 'Needs buyer' as const : 'Superseded' as const, buyerReply: item.id === changeId ? 'Selected by Buyer for triage' : 'Not selected due to conflicting supplier proposals' }
    : item);
  return withReview(session, { ...review, changes, activity: [`Buyer selected ${chosen.reviewerName}'s proposal for ${chosen.clauseName}`, ...review.activity] });
}

export function confirmBuyerResponse(session: NegotiationSession, reviewerId: string, changeId: string): NegotiationSession {
  const review = session.supplierReview;
  const change = review?.changes.find(item => item.id === changeId);
  const reviewer = review?.recipients.find(item => item.id === reviewerId);
  if (!review?.inviteActive || review.phase !== 'Awaiting supplier' || !change || !reviewer || !['Awaiting supplier', 'Countered'].includes(change.status)) return session;
  const allConfirmed = review.changes.filter(item => ['Awaiting supplier', 'Countered'].includes(item.status)).every(item => item.id === changeId || item.status === 'Confirmed');
  const status = allConfirmed ? 'Ready for DAG' : 'Awaiting supplier';
  const agreedText = change.status === 'Countered' ? (change.buyerReply ?? change.original) : change.original;
  const clauses = change.target === 'Term' ? session.clauses : session.clauses.map(clause => clause.id === change.clauseId ? { ...clause, resolved: agreedText } : clause);
  const resolvedTerms = change.target === 'Term' && change.termKey ? { ...review.resolvedTerms, [change.termKey]: agreedText } : review.resolvedTerms;
  const changes = review.changes.map(item => item.id === changeId ? { ...item, status: 'Confirmed' as const } : item);
  const phase = status === 'Ready for DAG' ? (changes.some(item => item.status === 'Legal review') ? 'Legal review' : 'Buyer review') : status;
  return { ...session, clauses, supplierReview: { ...review, phase, changes, ...(resolvedTerms ? { resolvedTerms } : {}), activity: [`${reviewer.name} confirmed the Buyer response for ${change.clauseName}`, ...review.activity] } };
}

export function legalControlledChange(change: SupplierReviewChange): boolean {
  if (change.target === 'Term' && change.termKey !== 'law') return false;
  if (change.kind === 'Add') return true;
  const clause = LIBRARY_CLAUSES.find(item => item.id === change.clauseId || item.name.toLowerCase() === change.clauseName.toLowerCase());
  if (!clause) return true;
  if (change.kind === 'Remove') return true;
  const approved = [clause.standard, ...clause.fallbacks].map(text => text.trim());
  if (change.target === 'Term' && change.termKey === 'law') return !approved.some(wording => wording.toLowerCase().includes(change.proposed.trim().toLowerCase()));
  return !approved.includes(change.proposed.trim());
}

export function supplierReviewCanGoToDag(session: NegotiationSession): boolean {
  const review = session.supplierReview;
  if (!review?.inviteActive || !review.closed || !['Buyer review', 'Ready for DAG'].includes(review.phase)) return false;
  return review.changes.every(change => ['Accepted', 'Confirmed', 'Superseded'].includes(change.status));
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
