import type { AuthoringDraft } from '@/data/contracts';
import { NegotiationDetailWorkspace } from './NegotiationDetailWorkspace';
export function DraftNegotiationWorkspace({draft,onAuthor,initialView}:{draft:AuthoringDraft;onAuthor:()=>void;initialView?:string|undefined}) {return <NegotiationDetailWorkspace source={draft} onAuthor={onAuthor} initialView={initialView}/>;}
