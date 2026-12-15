import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { CLAUSES, LEGAL_ENTITIES } from "@/data/contracts";
import { CONTRACT_CATEGORY_GROUPS } from "@/data/contract-setup-options";
import { createCurrentLegalTemplateWorkbook, legalTemplateWorkbookVersion } from "@/lib/legal-template-workbook";

describe("Legal template workbook export", () => {
  it("exports ordered template clauses, fixed-choice questions, mapping rules, and the current version", async () => {
    const library = CLAUSES.map(clause => ({
      ...clause,
      contractTypes: ["MSA"],
      jurisdiction: "Global",
      guidance: "",
      createdByTeam: "Legal" as const,
      status: "Approved" as const,
      versions: [],
      activity: [],
      reviewNote: "",
    }));
    const data = await createCurrentLegalTemplateWorkbook(library);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);

    const templates = workbook.getWorksheet("Templates");
    expect(templates?.getCell("N1").text).toBe(legalTemplateWorkbookVersion);
    expect(templates?.getRow(3).values).toEqual(expect.arrayContaining(["Clause IDs"]));
    expect(templates?.getRow(3).values).toEqual(expect.arrayContaining(["Buyer Legal Entities"]));
    expect(templates?.getColumn(12).values).toEqual(expect.arrayContaining([expect.stringMatching(/^CL-/)]));
    expect(templates?.getColumn(3).values).toContain("Answer type");
    expect(templates?.getColumn(4).values).toContain("Options");
    expect(templates?.getColumn(5).values).toContain("Clause wording");
    expect(workbook.getWorksheet("AI Instructions")?.getColumn(2).values.join(" ")).toContain("Checkboxes");
    expect(workbook.getWorksheet("Master Data")?.getColumn(16).values).toContain("Dropdown");
    expect(workbook.getWorksheet("Master Data")?.getColumn(18).values).toEqual(expect.arrayContaining(LEGAL_ENTITIES));
    expect(workbook.getWorksheet("AI Instructions")?.getColumn(2).values.join(" ")).toContain("Buyer Legal Entities");

    const categoryRows = CONTRACT_CATEGORY_GROUPS.flatMap(group => group.items.flatMap(item => item.children?.length
      ? item.children.map(leaf => [group.label, item.label, leaf.label])
      : [[group.label, item.label, ""]]));
    const masterData = workbook.getWorksheet("Master Data");
    const exportedCategories = Array.from({ length: categoryRows.length }, (_, index) => [1, 2, 3].map(column => masterData?.getCell(index + 2, column).text ?? ""));
    expect(exportedCategories).toEqual(categoryRows);
    expect(workbook.getWorksheet("AI Instructions")?.getColumn(2).values.join(" ")).toContain("current Contract Creation category selector");

    const instructions = workbook.getWorksheet("AI Instructions");
    const instructionsText = instructions?.getColumn(2).values.join(" ") ?? "";
    expect(legalTemplateWorkbookVersion).toBe("2.4.0");
    expect(instructionsText).toContain("Attach this latest workbook to any Microsoft Copilot Chat");
    expect(instructionsText).toContain("This Copilot Chat workflow supports workbook version **2.4.0**");
    expect(instructionsText).toContain("Use Microsoft Copilot Chat; no published or dedicated agent is required.");
    expect(instructions?.getColumn(1).values).toContain("Copilot Chat prompt, version 2.4.0");
  });
});
