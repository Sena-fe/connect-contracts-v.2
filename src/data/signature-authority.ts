/** Demo signer roster transcribed from the March 2026 authorised signatories workbook.
 * Emails are prototype placeholders because the source workbook provides names only. */
import { DAG_FX_USD_PER_UNIT } from '@/data/dag-reference-data';
export interface EntitySignatoryProfile { name: string; email: string; tier?: string }

const profile = (name: string, tier?: string): EntitySignatoryProfile => ({
  name,
  email: `${name.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '')}@signatory.example`,
  ...(tier ? { tier } : {}),
});

const GPO_PRIMARY = ['Jan CLYSNER', 'Erik NOVAES', 'Svetlana PANKRATOVA'].map(name => profile(name, 'GPO · primary*'));
const GPO_BACKUP = ['Bernardo Fragoso Pires Adão', 'Michelle WAFER', 'Liesbet VERHULST', 'Camila VIANA', 'David Hauxwell'].map(name => profile(name, 'GPO · backup'));
const GPO_UNDER_15M = [
  'Abelardo MOCTEZUMA', 'Alessandra PICCHIO', 'Angie Slaughter', 'Ekaterina KARGOPOLTSEVA',
  'Juan Francisco Caminos', 'Keshav Banarji', 'Leonardo Coelho', 'Serge DEBOOT', 'William FANG', 'Willy BUHOLZER',
].map(name => profile(name, 'GPO · up to USD 15M'));
const GPO_NDA_ONLY = [
  'Alexander GULCHER', 'Andrew WHITENER', 'Antonio Fernando Melo Neto', 'Blanc Huang', 'Christian Ferrari',
  'Danny De WINTER', 'Fernanda CUNHA', 'Gabriela Gularte', 'Ira JOSHI', 'João Dias Carneiro',
  'Martijn KAMPINGA', 'Martha Avila', 'Matthias BEYER', 'Natalia Kaczmarek', 'Otavio ZEM',
  'Renan Bertonseli Gaiad', 'Rodrigo Antonio De Oliveira Batista', 'Sophia Zhang', 'Tamar Weiss', 'Yassi Liu',
].map(name => profile(name, 'GPO · NDA'));
const BEES = ['Juliana Rodrigues', 'Angela Sanchez', 'Brian Murray', 'Michelle Wafer', 'Daniel Ingram'].map(name => profile(name, 'BEES Global'));
const GHQ_GROUP_1 = ['Cybelle -Royce BUYCK', 'Ingrid DE RYCK', 'Alexandre POUILLE', 'Ann RANDON', 'Jason WARNER'].map(name => profile(name, 'GHQ · Group 1'));
const GHQ_GROUP_2 = ['Pieter BRUYLAND', 'David DE SCHUTTER', 'Goran DJURIC', 'Mariya GLUKHOVA', 'Katie HOARD', 'Victor KORTENHAUS', 'Adrien MAHIEU', 'Roberto MATTOS FILHO', 'Saulo MARANHA RODRIGUES', 'Daniela RODRIGUES', 'Minouk SCHMITZ', 'Chris VANBROEKHOVEN', 'Jan VANDERMEERSCH'].map(name => profile(name, 'GHQ · Group 2'));
const GHQ_GROUP_3 = ['Ekaterina BAILLIE', 'Flavia GOMES ARAGOA', 'Natalie BOMANS', 'Gert BOULANGE', 'Lenny CONIL', 'Luk DAENEN', 'Wim DEKOCKER', 'Noah FAASE', 'Antonio FRASCOGNA', 'Ben GRAHAM', 'Simon GERDESMANN', 'Isabela GERJOI', 'Claire HIDRIO', 'Luciano HORN', 'Alexis KLEIN', 'Yulia LYUBAVINA', 'Esteban MARTINEZ-KUMPEL', 'Sofie Meus', 'Steffen MUENCH', 'Bryan OLTHOF', 'Juan RODRIGUEZ', 'Steven ROOS', 'Eduardo SOARES', 'Debora SONKSEN', 'Sandra STEYLEMANS', 'François UYTTENHOVE', 'Ruben VAESSEN', 'Willem VAN BEIRENDONCK', 'Bert VAN BOXEL', 'Bart VERVOORT', 'Mathias VAN DEN BOSCH'].map(name => profile(name, 'GHQ · Group 3'));

const US_SERVICES = ['Winn, Tyler', 'Larson, Thomas'].map(name => profile(name, 'US Services · recommended'));

/** Returns eligible names for a selected entity. Category leadership mapping is intentionally
 * left for the business owner to supply; the signing screen tells the buyer which role to include. */
export function entitySignatories(entity: string, valueUsd = 0, contractType = '', dagApprovers: string[] = []): EntitySignatoryProfile[] {
  const normalized = entity.toLocaleLowerCase();
  if (normalized.includes('worldwide investments')) return [];
  if (normalized.includes('services, llc')) return [...US_SERVICES];
  if (normalized.includes('companies, llc')) return [...new Map(dagApprovers.filter(name => name && name !== 'Approver to be assigned').map(name => { const item = profile(name, 'DAG approver'); return [item.email, item]; })).values()];
  if (normalized.includes('sa/nv') || normalized.includes('ghq leuven')) {
    // Workbook thresholds are in EUR; convert the contract's USD total with the prototype FX table.
    const usdPerEur = DAG_FX_USD_PER_UNIT['EUR']?.usdPerUnit ?? 1;
    if (valueUsd > 5_000_000 * usdPerEur) return [...GHQ_GROUP_1, ...GHQ_GROUP_2];
    if (valueUsd >= 2_500_000 * usdPerEur) return [...GHQ_GROUP_2];
    return [...GHQ_GROUP_3];
  }
  if (normalized.includes('bees global')) return [...BEES];
  if (normalized.includes('international gmbh') || normalized.includes('luxembourg')) {
    return [...GPO_PRIMARY, ...GPO_BACKUP, ...(contractType.toLocaleLowerCase() === 'nda' ? GPO_NDA_ONLY : GPO_UNDER_15M)];
  }
  return [];
}

export const LEGAL_SIGNATORY = profile('Legal signatory', 'Legal · select for this contract');
