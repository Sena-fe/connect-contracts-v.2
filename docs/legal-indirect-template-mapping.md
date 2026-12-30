# Indirect Legal Template Mapping

Status: implemented prototype seed mapping, approved by the product owner for use in the prototype. Legal can review and edit the category scopes in Legal Template settings. The template names come from the supplied screenshot.

## Spend-driven agreement selection

Connect normalizes the committed value to USD using the selected currency, value basis and contract duration. Below USD 200,000 suggests SOW; USD 200,000 through USD 500,000 suggests Short Form; above USD 500,000 suggests MSA. Spend recommends an agreement type; the buyer can choose another type. Changing spend recalculates the suggestion. Above USD 500,000, Framework coverage remains required by the current setup rule. The type threshold does not prevent a buyer from selecting MSA.

| Normalized contract spend | Suggested agreement type | Current behavior |
| --- | --- | --- |
| Below USD 200,000 | SOW | Suggested by spend. The buyer may select another agreement type. |
| USD 200,000 through USD 500,000 | Short Form | Suggested by spend. The buyer may select another agreement type. |
| Above USD 500,000 | MSA | Suggested by spend. Framework coverage is required by the current setup rule. The buyer may select another agreement type. |

Amounts at the boundaries are assigned once: exactly USD 200,000 maps to Short Form; exactly USD 500,000 maps to Short Form. Annual value is duration-normalized before comparing against these thresholds.

## Indirects mapping applied in the prototype

All seeded variants below are scoped to Collaboration Model **GPO**. They are generated for MSA, SOW and Short Form so changing the spend suggestion does not remove the category mapping.

### BEES SaaS

**Legal entities:** Brazil · BEES operating entity (prototype)

- Applications Saas (Global / Cross Region)
- Applications Saas (Regional/Local)

### SaaS

**Legal entities:** All legal entities except Brazil · BEES operating entity (prototype). BEES SaaS takes precedence for that entity.

- Applications Saas (Global / Cross Region)
- Applications Saas (Regional/Local)

### Marketing Agency

**Legal entities:** All legal entities

- Ad. Production Global Campaigns
- Ad. Production Local Campaigns
- Agency Fees Global Agencies
- Agency Fees Local Agencies
- Digital Production (Global brands)
- Digital production (Local brands)
- Global Experiential Agency / Platform
- Local Experiential Agency / Platform

### Goods and Associated Services

**Legal entities:** All legal entities

**Comm Capex**
- BEER DISPENSE MATERIALS
- Fridges & Coolers-New (Global Supplier+Over $1M)

**IT Capex**
- IT CAPEX (Global / Cross Region)
- IT CAPEX (Regional / Local)

**Ind Capex**
- INDUSTRIAL CAPEX - GLOBAL - ABOVE 500K
- INDUSTRIAL CAPEX - LOCAL

**Maintenance**
- Commercial Equipment and Machinery Maintenance Income
- Commercial Equipment and Machinery Maintenance Materia
- Commercial Equipment and Machinery Maintenance Materials
- Equipment Related Cost
- Industrial Equip & Machinery Maint. Materials (C&E)
- Industrial Equip & Machinery Maint. Materials (P&M)
- Laboratory Equipment Repair and Maintenance Materials
- Production Supplies

### General Services

**Legal entities:** All legal entities

**Fees**
- Audit - other suppliers
- Audit Financial
- Audit other
- Consulting (Advisory Global Suppliers)
- Consulting (Advisory Local Suppliers)
- Consulting (project-based) Global Suppliers
- Consulting (project-based) Local Suppliers
- Insurance
- Investment Banking

**Institutional**
- Corporate Affairs Fees
- Corporate Events
- Corporate Sponsorship
- Donations and Gifts
- External Communication
- Industry Associations
- Internal Communication
- Internal Events
- Legally Required Communication
- Memberships
- Other Institutional
- Political Donations
- Subscriptions
- Translation

**Leases / Rentals**
- Lease of Equipment
- Lease of Real Estate
- Lease of Sales Vehicle
- Lease of Utility / Business Vehicle
- Other Leases/Rentals
- Rent income

**Legal**
- Legal Income - Other Legal
- Legal fees - Global Suppliers
- Legal fees - Local Suppliers
- Other Legal
- Outside Counsel Fees - Global suppliers
- Outside Counsel Fees - Local suppliers
- Pvpp, Silica Gel

**Maintenance**
- 3rd Party Labor (P&M)
- Other Maintenance

**Marketing**
- Credits
- Global sponsorship
- Incentives - Own Personnel
- Intercompany reinvoicing
- Local Sponsorship
- Market Research - Local Studies
- Market Research - Mandatory Studies
- Media Buying
- Other Marketing - Global Addressable
- Other Marketing - Local Addressable

**People**
- Domestic Mobility
- Facility Benefit (exclude catering/cafeteria/vending)
- Facility Benefit (include Catering / Cafeteria / Vending)
- Health Benefits & Life Insurance
- Health Benefits & Life Insurance - other suppliers
- Individual Benefits
- International Mobility
- Other People
- Overtime
- PPE(Personal Protective Equipment) & Uniforms
- Pension & Savings Benefit
- Recruitment Global Suppliers
- Recruitment Other Suppliers
- Salary
- Sales Commission
- Severances
- Social charges
- Temps non payroll - Global suppliers
- Temps non payroll - other suppliers
- Training - Global Programs
- Training - Local Programs
- Workers compensation

**Sales**
- Commercial Agreements
- Commercial Capex Maintenance
- Event Materials Transport - 3rd Party Costs
- Franchising
- Indirect Trade Marketing - Distributors and Associations
- Merchandiser
- Non-Beverage Sales Income
- Rent of Pubs
- Rent of Pubs Income/Sales Credits
- Sales Events
- Sales Hostesses
- Sales Incentives - Own Personnel
- Trade Marketing materials Global brands
- Trade Marketing materials Local brands

**Services**
- Administrative Support
- Cleaning and Gardening
- Digital Security
- Intercompany service cost
- Laboratory Services
- Recycling / Waste Cost
- Recycling / Waste Income
- Security

**Technology**
- Application Licenses Global suppliers
- Application Licenses Local suppliers
- Application Support  Global suppliers
- Application Support Local Suppliers
- DC - Data Communications (global/cross region)
- DC - Data Communications (regional/local region)
- DC - Facilities
- DC - Fixed Cost
- DC - Retained Equipment
- DC - Security Services
- DC - Service Management
- Other Technology
- Telecom (Mobile)
- Telecom - Data Communication (global/cross region)
- Telecom - Data Communication (regional/local region)
- Telecom - Governance (global/cross region)
- Telecom - Governance (regional/local region)
- Telecom Services
- Workplace

**Travel**
- Aircraft
- Business Travel - Airfare
- Business Travel - Airfare (Other Rates)
- Business Travel - Local Transportation
- Business Travel - Lodging (Negotiated Rates)
- Business Travel - Lodging (Other Rates)
- Business Travel - Other Travel Costs
- Business Travel - Other Travel Costs - Rental Car
- Corporate Credit Card
- Internal Events - Airfare (Other Rates)
- Internal Events - Local Transportation
- Internal Events - Other Travel Costs
- Internal Events - Other Travel Costs - Rental Car
- Internal Events Travel - Airfare
- Internal Events Travel - Lodging (Negotiated Rates)
- Internal Events Travel - Lodging (Other Rates)
- International Mobility - Local Transportation
- International Mobility - Other Travel Costs
- International Mobility - Other Travel Costs - Rental Car
- International Mobility - Travel
- Sales Travel - Airfare
- Sales Travel - Lodging (Negotiated Rates)
- Sales Travel - Lodging (Other Rates)
- Sales travel - Airfare (Other Rates)
- Sales travel - Local Transportation
- Sales travel - Other Travel Costs
- Sales travel - Other Travel Costs - Rental Car
- Training Travel - Airfare
- Training Travel - Airfare (Other Rates)
- Training Travel - Local Transportation
- Training Travel - Lodging (Negotiated Rates)
- Training Travel - Lodging (Other Rates)
- Training Travel - Other Travel Costs
- Training Travel - Other Travel Costs - Rental Car
- Travel Provider (TMC)

### Required matching behavior

- Match the exact category/subcategory pair from Master Data, not a fuzzy text match.
- Apply the most specific named template when both a broad and specific template could match.
- Treat BEES SaaS and SaaS as alternatives, not additive template clause sets. Entity-scoped BEES SaaS is a more specific match, so it wins when the BEES entity is selected; the general SaaS template applies otherwise.
- Keep Framework / Direct Buying and spend thresholds as independent scopes. A specific template should not silently override the spend-driven agreement type.
- Show the selected legal template name in Setup and in the contract preview so buyers and reviewers can see which Legal paper was selected.
- This is the product-approved prototype mapping, not a statement that Legal has formally approved the underlying legal wording. Legal can edit template wording and scopes in the application.

## Procurement references

Public procurement references support using distinct templates for materially different purchase types and keeping framework terms separate from transaction-specific work. They do not determine Connect Contracts’ internal spend thresholds or category mapping:

- [UK Government Framework Practice Guide](https://www.gov.uk/government/publications/the-framework-practice-guide/the-framework-practice-guide) describes a framework as a structure for future awards and calls, which supports requiring Framework coverage for the higher value band when that is the company rule.
- [Buying for Victoria — Goods and services standard contract templates](https://www.buyingfor.vic.gov.au/goods-and-services-standard-contract-templates) distinguishes service contracts from goods and recommends a contract form based on the purchase and scope.
- [NCC SaaS procurement terms](https://www.nccuk.com/media/wubdk1sd/ncc-procurement-it-saas-solutions-terms-and-conditions-ncc-as-contracting-party-new.pdf) uses terms designed for one-off SaaS/cloud procurement and separates commercial details and service requirements into schedules/appendices.
