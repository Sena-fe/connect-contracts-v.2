import { DEMO_AS_OF, newRepositoryState, renewalAssessmentErrors, type Contract, type ObligationRecord, type RenewalRecord, type RepositoryRow, type RepositoryState } from '@/data/contracts';
import { changeTerms, type ChangeTerms } from './contract-changes';

export interface RenewalActivation { id:string; baseVersion:number; before:ChangeTerms; terms:ChangeTerms; at:string; reviewVersion:number; owner:string; rationale:string }
export function extendTerm(end:string,months:number):string {
  if(!Number.isInteger(months)||months<1||months>1200||!Number.isFinite(Date.parse(end)))return end;
  const date=new Date(`${end}T12:00:00Z`);const day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+months);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last));return date.toISOString().slice(0,10);
}
export function renewalTerms(c:Contract,r:RenewalRecord):ChangeTerms {
  return r.assessment.terms??{...changeTerms({...c,contract:c,draft:null}),value:Number(r.assessment.proposedValue),end:extendTerm(c.end,Number(r.assessment.termMonths)||12),renewalTermMonths:Number(r.assessment.termMonths)||12};
}
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function renewalWorkspaceErrors(r:RenewalRecord,c:Contract):string[] {
  const errors=renewalAssessmentErrors(c,r.assessment);
  if(r.baseVersion!==undefined&&r.baseVersion!==c.version)errors.push('Contract version changed. Refresh the proposal before submitting again.');
  if(r.assessment.decision==='Exit')return errors;
  if(c.extensionOption&&c.extensionDurationDefined&&c.extensionMonths!=null&&Number(r.assessment.termMonths)>c.extensionMonths)errors.push(`The proposed extension exceeds the contract's maximum of ${c.extensionMonths} months.`);
  const t=renewalTerms(c,r);
  if(!validDate(t.end)||t.end<=c.end||t.start!==c.start)errors.push('The renewed end date must extend the current term; the original start date stays unchanged.');
  if(![t.value,t.paymentTerms,t.noticeDays,t.terminationNoticeDays,t.renewalTermMonths].every(n=>Number.isFinite(n)&&n>=0)||!Number.isInteger(t.renewalTermMonths)||t.renewalTermMonths<1||t.renewalTermMonths>1200)errors.push('Enter non-negative commercial values and a whole-month renewal term from 1 to 1,200.');
  if(t.value!==Number(r.assessment.proposedValue)||t.renewalTermMonths!==Number(r.assessment.termMonths))errors.push('Commercial terms must match the submitted value and renewal period.');
  if(!t.law.trim()||!t.liabilityCap.trim())errors.push('Governing law and liability cap are required.');
  return errors;
}
export function signRenewal(r:RenewalRecord,c:Contract):RenewalRecord {
  if(r.status!=='Approved'||r.signature||r.activation||r.requestId||r.assessment.decision==='Exit'||renewalWorkspaceErrors(r,c).length||!r.reviews.length||!r.reviews.every(v=>v.status==='Approved'))return r;
  return {...r,signature:{version:r.version,at:DEMO_AS_OF},events:[{sequence:r.events.length+1,at:DEMO_AS_OF,actor:r.assessment.owner,action:'Renewal signatures recorded · simulated',note:`Buyer and supplier · locked review v${r.version}`},...r.events]};
}
export function activateRenewal(r:RenewalRecord,row:RepositoryRow,state:RepositoryState,obligations:ObligationRecord[]):{renewal:RenewalRecord;state:RepositoryState;obligations:ObligationRecord[]}|null {
  const c=row.contract;
  if(!c||state.id!==row.id||state.archived||r.baseVersion!==row.version||r.contractId!==row.id||r.status!=='Approved'||r.activation||r.requestId||r.assessment.decision==='Exit'||!r.signature||r.signature.version!==r.version||!r.reviews.length||!r.reviews.every(v=>v.status==='Approved')||renewalWorkspaceErrors(r,{...c,stage:row.stage,version:row.version}).length)return null;
  const snapshot=r.snapshots.find(s=>s.version===r.version);
  if(!snapshot||JSON.stringify(snapshot.assessment)!==JSON.stringify(r.assessment))return null;
  const terms=structuredClone(renewalTerms(c,r));
  const activation:RenewalActivation={id:`${row.id}-REN-${r.version}`,baseVersion:row.version,before:changeTerms(row),terms,at:DEMO_AS_OF,reviewVersion:r.version,owner:r.assessment.owner,rationale:r.assessment.rationale};
  return {renewal:{...r,status:'Closed',activation:{version:r.version,at:DEMO_AS_OF,contractVersion:row.version+1},events:[{sequence:r.events.length+1,at:DEMO_AS_OF,actor:r.assessment.owner,action:'Renewal activated · simulated',note:`Contract v${row.version+1} · term extended to ${terms.end}`},...r.events]},state:{...state,renewalActivations:[...(state.renewalActivations??[]),activation],activity:[`Renewal activated · simulated · ${activation.id} · ${terms.end}`,...state.activity]},obligations:obligations.map(o=>o.contract.id===row.id?{...o,contract:{...o.contract,end:terms.end,stage:'Active'},events:[{sequence:o.events.length+1,at:DEMO_AS_OF,actor:r.assessment.owner,action:'Renewal activated · simulated',note:'Contract term extended; obligation due date, evidence and completion retained'},...o.events]}:o)};
}
export const renewalState=(row:RepositoryRow,states:RepositoryState[])=>states.find(s=>s.id===row.id)??newRepositoryState(row);