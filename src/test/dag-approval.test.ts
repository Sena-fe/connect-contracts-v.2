import { describe, expect, it } from 'vitest';
import { resolveDagApprovalRoles } from '../data/dag-reference-data';

describe('DAG approval rule matching', () => {
  it('routes a GPO procurement contract into sequential band approvals', () => {
    const route = resolveDagApprovalRoles({ category: 'IT Capex', subcategory: 'IT CAPEX (Regional / Local)', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 50_000, paymentDays: '30' });
    expect(route.ruleIds).toContain('Procurement_01');
    expect(route.stages).toEqual([{ step: 1, roles: ['Procurement Band VII'] }, { step: 2, roles: ['Procurement Band VI'] }]);
  });

  it('routes an India non-GPO contract through Procurement then Functional approvers', () => {
    const route = resolveDagApprovalRoles({ category: 'Raw materials', subcategory: 'Malt bought from 3rd parties', zone: 'SAZ', country: 'India', collaborationModel: 'Local', valueUsd: 20_000, paymentDays: '30' });
    expect(route.ruleIds).toContain('Proc_India_02');
    expect(route.stages).toEqual([{ step: 1, roles: ['Procurement Band VI'] }, { step: 2, roles: ['Functional Band VI'] }]);
  });

  it('routes Annual Pricing Policy Yes to Agro and matches legacy >0 payment terms', () => {
    const route = resolveDagApprovalRoles({ category: 'Raw materials', subcategory: 'Malt bought from 3rd parties', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 20_000, paymentDays: '30', approvalQuestions: { 'agro-annual-pricing-policy': 'Yes' } });
    expect(route.config).toBe('Agro & Raw Materials');
    expect(route.ruleIds).toContain('Agro_2');
    expect(route.stages).toEqual([{ step: 1, roles: ['Procurement Band VI'] }, { step: 2, roles: ['Procurement Band V'] }]);
  });

  it('keeps same-step Corporate Membership approvers parallel', () => {
    const route = resolveDagApprovalRoles({ category: 'Institutional', subcategory: 'Industry Associations', zone: 'EUR', country: 'Belgium', collaborationModel: 'GPO', valueUsd: 100_000, paymentDays: '30' });
    expect(route.ruleIds).toContain('Membership_01');
    expect(route.stages).toEqual([{ step: 1, roles: ['Function SLT', 'CCO'] }, { step: 2, roles: ['Chief Legal/CAO'] }]);
  });

  it('adds Risk Management to the matched base procurement route at the risk threshold', () => {
    const route = resolveDagApprovalRoles({ category: 'Raw materials', subcategory: 'Malt bought from 3rd parties', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 2_000_000, paymentDays: '30' });
    expect(route.roles.length).toBeGreaterThan(1);
    expect(route.ruleIds).toContain('Risk Management');
    expect(route.roles).toContain('Risk Management');
  });

  it('does not add Risk Management below USD 1M', () => {
    const route = resolveDagApprovalRoles({ category: 'Raw materials', subcategory: 'Malt bought from 3rd parties', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 999_999, paymentDays: '30' });
    expect(route.ruleIds).not.toContain('Risk Management');
    expect(route.roles).not.toContain('Risk Management');
  });

  it('keeps the base route and adds a Yes Touch-Point Vendor approver', () => {
    const route = resolveDagApprovalRoles({ category: 'IT Capex', subcategory: 'IT CAPEX (Regional / Local)', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 50_000, paymentDays: '30', approvalQuestions: { 'touch-point-vendor': 'Yes' } });
    expect(route.ruleIds).toContain('Procurement_01');
    expect(route.ruleIds).toContain('TP Vendor');
    expect(route.roles).toContain('TP Vendor');
    expect(route.roles).toContain('Procurement Band VII');
  });

  it('routes Marketing sponsorship and production through their separate rule sets', () => {
    const sponsorship = resolveDagApprovalRoles({ category: 'Marketing', subcategory: 'Global sponsorship', zone: 'NAZ', country: 'United States', collaborationModel: 'Local', valueUsd: 1_000_000, paymentDays: '30' });
    const production = resolveDagApprovalRoles({ category: 'Marketing', subcategory: 'Digital Production (Global brands)', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 1_000_000, paymentDays: '30' });
    expect(sponsorship.ruleIds).toContain('Marketing_04');
    expect(production.ruleIds).toContain('Marketing_16');
  });

  it('routes Leases & Rental and keeps overlapping UaaS rules additive', () => {
    const lease = resolveDagApprovalRoles({ category: 'Leases / Rentals', subcategory: 'Rent income', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 50_000, paymentDays: '30' });
    const uaas = resolveDagApprovalRoles({ category: 'Energy, Gasses and Water', subcategory: 'Utility as a Service', zone: 'NAZ', country: 'United States', collaborationModel: 'GPO', valueUsd: 2_000_000, paymentDays: '30' });
    expect(lease.ruleIds).toContain('Leases & Rental_01');
    expect(uaas.ruleIds).toContain('UaaS_Pre-check');
    expect(uaas.ruleIds).toContain('UaaS_ZBS_VP Approval');
    expect(uaas.roles).toContain('GPO RAU Directors (Band III)');
    expect(uaas.roles).toContain('ZBS_VP');
  });
});
