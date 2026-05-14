import { legalServicesFields } from "@conserige/shared";

describe("legalServicesFields (Zod)", () => {
  it("parses a minimal valid legal intake payload", () => {
    const data = legalServicesFields.parse({
      issue_type: "contract_review",
      urgency: "normal",
      jurisdiction: "Qatar",
      preferred_language: "both",
      confidentiality_acknowledged: true,
      documents: [{ name: "draft.pdf", ref: "s3://stub" }],
    });
    expect(data.issue_type).toBe("contract_review");
    expect(data.confidentiality_acknowledged).toBe(true);
  });

  it("rejects invalid issue_type", () => {
    expect(() =>
      legalServicesFields.parse({
        issue_type: "not_a_real_enum",
      }),
    ).toThrow();
  });
});
