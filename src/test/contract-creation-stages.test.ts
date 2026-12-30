import { describe, expect, it } from "vitest";
import {
  authoringErrors,
  newAuthoringDraft,
  saveDraftVersion,
  sendAuthoringDraft,
  sendDraftToLegal,
  validateDraftByLegal,
  type AuthoringDraft,
} from "@/data/contracts";
import { isComplianceQuestionApplicable, isRiskAssessmentApplicable } from "@/data/dag-reference-data";
import { directAssessmentScore } from "@/lib/direct-procurement-assessment";

function completedMsaDraft(patch: Partial<AuthoringDraft> = {}) {
  return {
    ...newAuthoringDraft("CW-TEST-CREATION"),
    businessNeed: "Support the regional procurement program.",
    businessOwnerName: "Taylor Chen",
    businessOwnerEmail: "taylor.chen@example.com",
    zone: "EUR",
    country: "Germany",
    scope: "Provide implementation and support services for the regional teams.",
    ...patch,
  };
}

describe("contract creation stages", () => {
  describe("Contract Setup", () => {
    it("requires category, subcategory, zone, business context, owner, and legal entity", () => {
      const draft = completedMsaDraft({
        category: "",
        subcategory: "",
        zone: "",
        businessNeed: "",
        businessOwnerName: "",
        businessOwnerEmail: "",
        legalEntities: [],
        entity: "",
      });

      const errors = authoringErrors(draft);

      expect(errors).toContain("Select a contract category and subcategory.");
      expect(errors).toContain("Select a zone.");
      expect(errors).toContain("Explain why the business needs this agreement.");
      expect(errors).toContain("Select at least one Business Owner.");
      expect(errors).toContain("Select at least one buying legal entity.");
    });

    it("rejects invalid agreement dates and invalid committed spend", () => {
      const draft = completedMsaDraft({ end: "2020-01-01", value: "-1" });

      const errors = authoringErrors(draft);

      expect(errors).toContain("Contract end date must be after its effective date, or choose Perpetual.");
      expect(errors).toContain("Enter a valid non-negative Contract Spend.");
    });

    it("requires a supplier or a parent supplier, depending on agreement coverage", () => {
      const directBuying = completedMsaDraft({ supplier: "", sapOutlineAgreement: true });
      const framework = completedMsaDraft({ supplier: "", parentSupplier: "", sapOutlineAgreement: false });

      expect(authoringErrors(directBuying)).toContain("Select a supplier.");
      expect(authoringErrors(framework)).toContain("Select a parent supplier or group for this agreement.");
    });
  });

  describe("Commercial Terms", () => {
    it("requires a valid payment term for a commercial agreement with spend", () => {
      const draft = completedMsaDraft({ paymentDays: "150.5" });

      expect(authoringErrors(draft)).toContain(
        "Payment terms must be a positive whole number of days unless a matching payment-term exception rule allows zero days.",
      );
    });
  });

  describe("Template Generation", () => {
    it("does not block DAG on the retired Scope & Deliverables field", () => {
      expect(authoringErrors(completedMsaDraft({ scope: "  " }))).toEqual([]);
    });

    it("blocks empty clause wording and missing required clauses", () => {
      const draft = completedMsaDraft({
        clauses: newAuthoringDraft("CW-TEST-CLAUSES").clauses
          .filter((clause) => clause.name !== "Governing Law")
          .map((clause, index) => index === 0 ? { ...clause, text: "  " } : clause),
      });

      const errors = authoringErrors(draft);

      expect(errors).toContain("Include at least one complete clause.");
      expect(errors).toContain("The required Governing Law clause must be included.");
    });

    it("requires every Sample SoW section when the MSA includes an SoW", () => {
      const draft = completedMsaDraft({
        sowSections: {
          serviceLevels: "Service support and service levels.",
          deliverables: "",
          chargesPayment: "Charges follow the Commercial Terms.",
          other: "Local terms: not applicable.",
        },
      });

      expect(authoringErrors(draft)).toContain(
        "Complete every Sample SoW section before starting DAG. Enter “Not applicable” where a section does not apply.",
      );
    });
  });

  describe("Compliance and assessment stages", () => {
    it("shows the privacy question for EU contracts and hides it for US contracts", () => {
      expect(isComplianceQuestionApplicable("data-privacy-relevant", { zone: "EUR", country: "Germany" })).toBe(true);
      expect(isComplianceQuestionApplicable("data-privacy-relevant", { zone: "NAZ", country: "United States" })).toBe(false);
    });

    it("only requires the commodity risk assessment for qualifying GPO spend", () => {
      const qualifying = { subcategory: "Malt bought from 3rd parties", collaborationModel: "GPO", valueUsd: 1_000_000 };

      expect(isRiskAssessmentApplicable(qualifying)).toBe(true);
      expect(isRiskAssessmentApplicable({ ...qualifying, valueUsd: 999_999 })).toBe(false);
      expect(isRiskAssessmentApplicable({ ...qualifying, collaborationModel: "Local" })).toBe(false);
    });

    it("uses selected clauses to answer Direct Procurement assessment rows", () => {
      const draft = completedMsaDraft({
        clauses: [
          { id: "CL-MFN-TEST", name: "Most Favoured Nation (MFN)", text: "The MFN clause applies.", position: "Standard", comments: [] },
          { id: "CL-REBATE-TEST", name: "Rebate", text: "A quarterly rebate applies.", position: "Standard", comments: [] },
        ],
        directAssessment: { mfn: "Not included", rebateAssessment: "No" },
      });

      const result = directAssessmentScore(draft);

      expect(result.score).toBeGreaterThan(0);
      expect(result.count).toBeGreaterThan(0);
    });
  });

  describe("Review and supplier handoff", () => {
    it("does not share an unsaved or incomplete draft", () => {
      const incomplete = completedMsaDraft({ scope: "" });
      const unsavedComplete = completedMsaDraft();

      expect(sendAuthoringDraft(incomplete).status).toBe("Draft");
      expect(sendAuthoringDraft(unsavedComplete).status).toBe("Draft");
    });

    it("records Legal review for the saved version, then starts supplier negotiation", () => {
      const saved = saveDraftVersion(completedMsaDraft(), "Creation stage baseline");
      expect(authoringErrors(saved)).toEqual([]);
      const sentToLegal = sendDraftToLegal(saved);

      expect(sentToLegal.legal?.status).toBe("In review");

      const legalValidated = validateDraftByLegal(sentToLegal);
      expect(legalValidated.legal?.status).toBe("Validated");
      expect(sendAuthoringDraft(legalValidated).status).toBe("Negotiation");
    });
  });
});
