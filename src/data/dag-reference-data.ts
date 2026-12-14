import reference from './dag-reference-data.json';
import dagCategoryMapping from './dag-category-mapping.json';
import { dagRuleSheetForClassification } from './dag-category-config';

// Executable rule catalogue: dag-reference-data.json contains each current
// DAG condition, spend band, geography, collaboration model, question, entity,
// and approver step. See docs/dag-approval-logic.md for how matching and
// additive overlays are interpreted; keep scenario coverage in dag-approval.test.ts.

const mappedCategoryPairs = new Set(dagCategoryMapping.map(item => `${item.category.toLocaleLowerCase()}|${item.subcategory.toLocaleLowerCase()}`));
export const PROCUREMENT_CATEGORY_PACKAGES = reference.procurementPackages.map(item => ({
  ...item,
  subcategories: [...new Set(item.subcategories.filter(subcategory => mappedCategoryPairs.has(`${item.package.toLocaleLowerCase()}|${subcategory.toLocaleLowerCase()}`)))],
})).filter(item => item.subcategories.length > 0);

const zoneAliases: Record<string,string> = { AFRICA: 'AFR', EUROPE: 'EUR' };
export const DAG_COUNTRIES_BY_ZONE = Object.fromEntries(Object.entries(reference.countryZones).map(([zone,countries])=>[zoneAliases[zone]??zone,countries]));

export const COLLABORATION_MODELS = ['GPO', 'GPO-Led', 'RPO', 'Local', 'Not Addressable'] as const;
export type CollaborationModel = typeof COLLABORATION_MODELS[number];

export function collaborationModelFor(country: string | undefined, subcategory: string | undefined): CollaborationModel | undefined {
  if (!country || !subcategory) return undefined;
  const found = (reference.collaborationByCountrySubcategory as Record<string,string>)[`${country.trim().toLocaleLowerCase()}|${subcategory.trim().toLocaleLowerCase()}`];
  return COLLABORATION_MODELS.find(model => model.toLocaleLowerCase() === found?.toLocaleLowerCase());
}

type DagRule = typeof reference.dagApprovalRules[number];
export type DagRouteInput = { category:string; subcategory:string; zone:string; country:string; collaborationModel:string; valueUsd:number; paymentDays?:string; contractEntity?:string; hierarchicalType?:string; procurementOrganization?:string; templateAnswers?:Record<string,string>; approvalQuestions?:Record<string,string> };
export type DagApprovalStage = { step:number; roles:string[] };
const marketingSponsorshipSubcategories=new Set(['global sponsorship','local sponsorship']);
const marketingProductionSubcategories=new Set(['ad. production local campaigns','ad. production global campaigns','digital production (local brands)','digital production (global brands)']);
export function approvalConfigFor(category:string,subcategory:string):string|undefined {
  const sheet=dagRuleSheetForClassification(category, subcategory);
  if(sheet==='Marketing'){
    const normalized=subcategory.trim().toLocaleLowerCase();
    if(marketingSponsorshipSubcategories.has(normalized))return 'Marketing Sponsorship';
    if(marketingProductionSubcategories.has(normalized))return 'Marketing Production';
  }
  return sheet;
}
const asRuleSheet=(config:string|undefined)=>config;
const amountValue=(value:string):{amount:number;exclusive:boolean}|undefined=>{
  if(!value)return undefined;
  const normalized=value.replace(/,/g,'').replace(/\s/g,'').replace(/Mio/ig,'M');
  const match=normalized.match(/^(>?)(\d+(?:\.\d+)?)([KM])?$/i);
  if(!match)return undefined;
  const factor=match[3]?.toUpperCase()==='M'?1_000_000:match[3]?.toUpperCase()==='K'?1_000:1;
  return {amount:Number(match[2]??0)*factor,exclusive:match[1]==='>'};
};
const regionTokens=(input:DagRouteInput)=>new Set([input.zone.toUpperCase(),input.zone.toUpperCase()==='EUR'?'EU':input.zone.toUpperCase(),input.country.toUpperCase(),['RUSSIA','RUSSIAN FEDERATION'].includes(input.country.toUpperCase())?'RU':input.country.toUpperCase()]);
const regionMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  const values=regionTokens(input);const normalized=condition.toUpperCase().replace(/&/g,',').replace(/\bAND\b/g,',').replace(/\s+/g,' ');
  const tokens=['SAZ','INDIA','EU','EUR','MAZ','RU','BRAZIL','NAZ','APAC','AFR','LATAM'];
  const listed=tokens.filter(token=>new RegExp(`\\b${token}\\b`).test(normalized));
  const includes=(token:string)=>values.has(token)||(token==='EU'&&values.has('EUR'))||(token==='SAZ'&&values.has('SAZ'));
  if(/OTHER THAN/i.test(normalized))return !listed.some(includes);
  return listed.length===0||listed.some(includes);
};
const collaborationMatches=(condition:string,model:string)=>{
  if(!condition)return true;
  const normalize=(value:string)=>value.toLocaleLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
  const normalized=normalize(condition);const selected=normalize(model);
  const known=['GPO-Led','GPO','RPO','Local','Not Addressable'].map(normalize);
  const excluded=known.filter(value=>normalized.includes(value));
  if(/other than/i.test(condition))return !excluded.includes(selected);
  return excluded.length===0||excluded.includes(selected);
};
const roleLabels=(value:string)=>{
  const band=value.match(/^(.*?\bBand)\s+([0IVX, &]+)(.*)$/i);
  if(!band||!/[,&]/.test(band[2]??''))return [value.trim()];
  const levels=(band[2]??'').split(/[,&]/).map(level=>level.trim()).filter(Boolean);
  return levels.map(level=>`${band[1]??''} ${level}${band[3]??''}`.trim());
};
const ruleAmountMatches=(rule:DagRule,input:DagRouteInput)=>{
  const from=amountValue(rule.amountFrom);const to=amountValue(rule.amountTo);
  if(from&&(input.valueUsd<from.amount||from.exclusive&&input.valueUsd<=from.amount))return false;
  if(to&&(rule.amountToInclusive?input.valueUsd>to.amount:input.valueUsd>=to.amount))return false;
  return true;
};
const ruleTemplateMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  const text=condition.toLocaleLowerCase();
  if(text.includes('abi_risk_yes'))return isRiskAssessmentApplicable({subcategory:input.subcategory,collaborationModel:input.collaborationModel,valueUsd:input.valueUsd});
  if(text.includes('data privacy relevant'))return input.approvalQuestions?.['dataPrivacy']==='Yes';
  if(text.includes('touch-point vendor'))return input.approvalQuestions?.['touch-point-vendor']==='Yes';
  if(text.includes('annual pricing policy'))return input.approvalQuestions?.['agro-annual-pricing-policy']==='Yes';
  return false;
};
const rulePaymentTermMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  const days=Number(input.paymentDays);
  if(!Number.isFinite(days)||days<0)return false;
  const ranges=[...condition.matchAll(/(\d+)\s*[-–]\s*(\d+)\s*days?/ig)].map(match=>[Number(match[1]),Number(match[2])] as const);
  if(ranges.length)return ranges.some(([min,max])=>days>=min&&days<=max);
  // Legacy rule rows use both `>0` and `>0 Days`; the day suffix is optional.
  const threshold=condition.match(/(?:>|above)\s*(\d+)(?:\s*days?)?/i);
  if(threshold)return days>Number(threshold[1]);
  return false;
};
const ruleEntityMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  const selected=input.contractEntity?.toLocaleLowerCase()??'';
  const required=condition.toLocaleLowerCase();
  if(/other than/i.test(required)&&/collaboration non-compliant/i.test(required)){
    const bioTechEntity=['1134','1090'].some(id=>selected.includes(id));
    const exception=selected.includes('ind04')&&input.collaborationModel.toLocaleLowerCase().replace(/[-_]/g,' ').trim()==='not addressable'&&bioTechEntity;
    return !exception;
  }
  if(/other than/i.test(required)){
    const ids=[...required.matchAll(/\b[A-Z]{2,4}\d{2}\b/ig)].map(match=>match[0].toLocaleLowerCase());
    return !ids.some(id=>selected.includes(id));
  }
  if(/bees entity/i.test(required))return /\bbees\b/i.test(selected);
  if(/^[A-Z]{2,4}\d{2}\b/i.test(condition)||/entity/i.test(condition))return selected.includes(required.replace(/contracting entity\s*[–:-]?/i,'').trim());
  return true;
};
const ruleProcurementOrganizationMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  if(/gpo when gpo-led/i.test(condition)){
    const model=input.collaborationModel.toLocaleLowerCase().replace(/[-_]/g,' ').trim();
    return model!=='gpo led'||input.procurementOrganization?.toLocaleLowerCase().trim()==='gpo';
  }
  return input.procurementOrganization?.toLocaleLowerCase().trim()===condition.toLocaleLowerCase().trim();
};
const ruleHierarchicalTypeMatches=(condition:string,input:DagRouteInput)=>{
  if(!condition)return true;
  const selected=input.hierarchicalType?.toLocaleLowerCase().trim()??'';
  const isMasterAgreement=['master agreement','msa','master services agreement'].includes(selected);
  if(/standalone agreement/i.test(condition))return Boolean(selected)&&!isMasterAgreement;
  if(/other than/i.test(condition))return !isMasterAgreement;
  return /master agreement/i.test(condition)?isMasterAgreement:selected===condition.toLocaleLowerCase().trim();
};
/**
 * Resolve the selected DAG from category/subcategory, then match rule criteria
 * conjunctively (USD spend, geography, collaboration model, payment, entity,
 * contract type and applicable question). Select the narrowest matching base
 * spend route; append every matching `routeMode: additive` rule. Within one
 * numbered step, roles are parallel; different step numbers are sequential.
 * Agro Annual Pricing Policy = Yes routes the raw-material purchase to Agro.
 * Payment rules may be written as `>0` or `>0 Days` and both mean payment days
 * must be strictly greater than zero.
 */
export function resolveDagApprovalRoles(input:DagRouteInput):{config?:string;roles:string[];stages:DagApprovalStage[];ruleIds:string[];unresolved:string[]} {
  const config=input.approvalQuestions?.['agro-annual-pricing-policy']==='Yes'?'Agro & Raw Materials':approvalConfigFor(input.category,input.subcategory);
  const sheet=asRuleSheet(config);
  if(!sheet)return {roles:[],stages:[],ruleIds:[],unresolved:[]};
  const candidates=(reference.dagApprovalRules as DagRule[]).filter(rule=>rule.sheet===sheet
    &&ruleAmountMatches(rule,input)
    &&regionMatches(rule.region,input)
    &&collaborationMatches(rule.collaboration,input.collaborationModel)
    &&rulePaymentTermMatches(rule.paymentTerms,input)
    &&ruleEntityMatches(rule.contractEntity,input)
    &&ruleProcurementOrganizationMatches(rule.procurementOrganization,input)
    &&ruleHierarchicalTypeMatches(rule.hierarchicalType,input)
    &&(!rule.dagCategory||`${input.category} ${input.subcategory}`.toLocaleLowerCase().includes(rule.dagCategory.toLocaleLowerCase()))
    &&(!rule.templateQuestions||ruleTemplateMatches(rule.templateQuestions,input)));
  // Legacy replace rows provide a complete route when configured;
  // additive rows join the selected route without displacing its approvers.
  const unresolved:string[]=[];
  const applicable=candidates;
  const base=applicable.filter(rule=>!['replace','fallback','additive'].includes(rule.routeMode??'')&&rule.steps.some(step=>/^step[12]$/i.test(step.step)));
  const isAny=(value:string)=>!value||/^any$/i.test(value.trim());
  const specificity=(rule:DagRule)=>Number(Boolean(rule.dagCategory))+Number(!isAny(rule.region))+Number(!isAny(rule.collaboration))+Number(Boolean(rule.amountFrom))+Number(Boolean(rule.amountTo));
  const width=(rule:DagRule)=>{const from=amountValue(rule.amountFrom)?.amount??0;const to=amountValue(rule.amountTo)?.amount??Number.POSITIVE_INFINITY;return to-from;};
  const sortedBase=base.sort((a,b)=>specificity(b)-specificity(a)||width(a)-width(b));
  const replacementRoutes=applicable.filter(rule=>rule.routeMode==='replace');
  const fallbackRoutes=applicable.filter(rule=>rule.routeMode==='fallback');
  const selectedBase=replacementRoutes.length?replacementRoutes:sortedBase.length?sortedBase.filter(rule=>specificity(rule)===specificity(sortedBase[0]!)&&width(rule)===width(sortedBase[0]!)):fallbackRoutes;
  const selected=[...selectedBase,...applicable.filter(rule=>rule.routeMode==='additive'||(!selectedBase.includes(rule)&&rule.steps.some(step=>!/^step[12]$/i.test(step.step))))];
  const ordered=selected.flatMap(rule=>rule.steps.map(step=>({order:Number(step.step.replace(/\D/g,''))||99,role:step.role,rule:rule.condition}))).sort((a,b)=>a.order-b.order);
  const grouped=new Map<number,string[]>();
  for(const item of ordered){const step=item.order;const values=grouped.get(step)??[];for(const role of roleLabels(item.role))if(!values.includes(role))values.push(role);grouped.set(step,values);}
  const stages=[...grouped].sort((a,b)=>a[0]-b[0]).map(([step,stageRoles])=>({step,roles:stageRoles}));
  const roles=[...new Set(stages.flatMap(stage=>stage.roles))];
  return {...(config?{config}:{}),roles,stages,ruleIds:[...new Set(selected.map(rule=>rule.condition))],unresolved:[...unresolved]};
}

export type FxRateSnapshot = { usdPerUnit: number; marketPair: string; marketRate: number; asOf: string; quoteTime: string; url: string };
export const FX_SNAPSHOT_DATE = '2026-12-08';
export const FX_SNAPSHOT_TIME = '11:14 (source display time)';
export const FX_SNAPSHOT_SOURCE = 'Investing.com';
/** USD per 1 unit of contract currency. Reverse quoted pairs are converted as 1 / marketRate. */
export const DAG_FX_USD_PER_UNIT: Record<string, FxRateSnapshot> = {
  USD: { usdPerUnit: 1, marketPair: 'USD/USD', marketRate: 1, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  BRL: { usdPerUnit: 1 / 5.7669, marketPair: 'USD/BRL', marketRate: 5.7669, asOf: '2026-12-08', quoteTime: '11:11', url: 'https://www.investing.com/currencies/live-currency-cross-rates/' },
  CAD: { usdPerUnit: 1 / 1.4252, marketPair: 'USD/CAD', marketRate: 1.4252, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  CHF: { usdPerUnit: 1 / 0.854, marketPair: 'USD/CHF', marketRate: 0.854, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  CNY: { usdPerUnit: 1 / 6.6746, marketPair: 'USD/CNY', marketRate: 6.6746, asOf: '2026-12-08', quoteTime: '10:51', url: 'https://www.investing.com/currencies/live-currency-cross-rates/' },
  EUR: { usdPerUnit: 1.087, marketPair: 'EUR/USD', marketRate: 1.087, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  GBP: { usdPerUnit: 1.3007, marketPair: 'GBP/USD', marketRate: 1.3007, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  JPY: { usdPerUnit: 1 / 160.63, marketPair: 'USD/JPY', marketRate: 160.63, asOf: '2026-12-08', quoteTime: '11:14', url: 'https://www.investing.com/currencies/' },
  MXN: { usdPerUnit: 1 / 19.90325, marketPair: 'USD/MXN', marketRate: 19.90325, asOf: '2026-12-08', quoteTime: '11:11 · bid/ask midpoint', url: 'https://www.investing.com/currencies/live-currency-cross-rates/' },
};

export const COMPLIANCE_QUESTIONS = [
  { id: 'volume-commitment', label: 'Does this contract contain volume commitment?', auto: 'never' },
  { id: 'success-fee', label: 'Is Success Fee Applicable and higher than 1Mio usd?', auto: 'never' },
  { id: 'rebate', label: 'Does the contract / deal contain rebated clauses?', auto: 'rebate' },
  { id: 'sign-on-bonus', label: 'Does the contract / deal contain sign-on bonus clauses?', auto: 'never' },
  { id: 'asset-disposal', label: 'Does this contract include the sale, transfer, or disposal of any AB InBev-owned assets or equipment?', auto: 'never' },
  { id: 'generative-ai', label: 'Does this contract involve the use, development, licensing, or integration of Generative Artificial Intelligence (Generative AI) solutions or services?', auto: 'never' },
  { id: 'government-interaction', label: 'Does this contract involve any direct or indirect interaction with government entities or government officials, including obtaining or managing licenses, permits, approvals, inspections, or regulatory interactions, on behalf of the company?', auto: 'never' },
  { id: 'tariffs-customs', label: 'Does the contract cover goods subject to tariffs, customs duties, or quotas, where a third party pays or manages the related import charges on behalf of the company?', auto: 'never' },
  { id: 'agro-annual-pricing-policy', label: 'Is this Purchase belongs to Agro Raw Materials under Annual Pricing Policy?', auto: 'never' },
  { id: 'touch-point-vendor', label: 'Is this a Touch-Point Vendor?', description: 'Any spent and/or relationship with vendors that may interact with a public official on ABI’s behalf, including, but not limited to law firms, political or government affairs consultants, turnkey contractors, customs agents, event planners and security contractors.', auto: 'never' },
  { id: 'data-privacy-relevant', label: 'Is this contract data privacy relevant?', auto: 'never' },
] as const;

const normalizeCommodity = (value:string) => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—-]/g,' ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const RISK_COMMODITIES = new Set([
  'Cans & canlids bought from 3rd parties','Cans & canlids bought from own production plant','Aluminum bottles from 3rd parties','Malt','Malt bought from 3rd parties','Adjuncts - Barley','OW glass bottles','OW glass bottles bought from own Bottle plant','Electricity',
].map(normalizeCommodity));
export function isRiskAssessmentApplicable(input:{subcategory:string;collaborationModel:string;valueUsd:number}):boolean {
  const model=input.collaborationModel.toLocaleLowerCase().replace(/[-_]/g,' ').trim();
  return input.valueUsd>=1_000_000 && ['gpo','gpo led'].includes(model) && RISK_COMMODITIES.has(normalizeCommodity(input.subcategory));
}
export function isComplianceQuestionApplicable(id:string,input:{zone:string;country:string}):boolean {
  if((id==='data-privacy-relevant'||id==='touch-point-vendor')&&!input.zone&&!input.country)return false;
  if(id==='data-privacy-relevant')return regionMatches('EU', {...input,category:'',subcategory:'',collaborationModel:'',valueUsd:0});
  if(id==='touch-point-vendor')return regionMatches('Other than SAZ, EU, MAZ', {...input,category:'',subcategory:'',collaborationModel:'',valueUsd:0});
  return true;
}

export const RISK_MANAGEMENT_QUESTIONS = [
  'Underlying index is clearly & precisely defined',
  'Underlying index is underpinned by a liquid futures market',
  'Access to underlying index to validate invoices',
  'Freight, conversion, & carry costs clearly split out',
  'Pricing mechanism (PAFs) is clear & easy to understand',
  'Embedded exposure is identified and consolidated if possible',
  'Contract in local currency to avoid FX exposure',
  'Contract avoids inconsistent risks shifts and not linked to supplier exposure (no time lagged exposure)',
  'No supplier volume tolerance and ABI volume tolerance is maximized, specifically linked to commodity exposure',
  'No PPI included (CPI favored above PPI)',
] as const;

export function durationMonthsRounded(start: string, end: string): number {
  if (!start || !end) return 0;
  const days = (new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime() + 86400000) / 86400000;
  return Math.max(0, Math.round(days / (365.2425 / 12)));
}

export function normalizeDagSpendToUsd(amount: number, currency: string, valueBasis: 'Annual value' | 'Total value' | undefined, start: string, end: string): number {
  const rate = DAG_FX_USD_PER_UNIT[currency]?.usdPerUnit ?? DAG_FX_USD_PER_UNIT['USD']!.usdPerUnit;
  const totalValue = valueBasis === 'Annual value' ? amount * durationMonthsRounded(start, end) / 12 : amount;
  return totalValue * rate;
}
