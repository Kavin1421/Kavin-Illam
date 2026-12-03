import { describe, expect, it } from "vitest";

import {
  createBankRepaymentSchema,
  MAX_BANK_REPAYMENT_PROOFS,
  parseEmiDueDay,
  parseEmiStartMonth,
  parseEmiStartYear,
} from "./bank-repayments";

function proofItem(index: number) {
  return {
    cloudinaryPublicId: `proofs/bank-emi-${index}`,
    cloudinaryResourceType: "image",
    cloudinaryDeliveryType: "authenticated",
    proofFileName: `Bank-EMI-${index + 1}.jpg`,
    proofMimeType: "image/jpeg",
    proofFileSize: 12_000,
    proofFormat: "jpg",
  };
}

describe("bank repayment validators", () => {
  it("defaults source to OWN_FUNDS", () => {
    const parsed = createBankRepaymentSchema.safeParse({
      periodYear: 2026,
      periodMonth: 3,
      amountRupees: "45000",
      transactionDate: "2026-03-05",
      paymentMethod: "CASH",
      visibility: "PROJECT_SHARED",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.source).toBe("OWN_FUNDS");
    }
  });

  it("accepts LOAN_WALLET with proofs", () => {
    const parsed = createBankRepaymentSchema.safeParse({
      periodYear: 2026,
      periodMonth: 3,
      amountRupees: "45000",
      transactionDate: "2026-03-05",
      source: "LOAN_WALLET",
      paymentMethod: "UPI",
      paymentProofsJson: JSON.stringify([proofItem(0)]),
      visibility: "PROJECT_SHARED",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects principal + interest above amount", () => {
    const parsed = createBankRepaymentSchema.safeParse({
      periodYear: 2026,
      periodMonth: 3,
      amountRupees: "10000",
      transactionDate: "2026-03-05",
      paymentMethod: "CASH",
      principalPortionRupees: "7000",
      interestPortionRupees: "4000",
      visibility: "PROJECT_SHARED",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects more than three screenshots", () => {
    expect(MAX_BANK_REPAYMENT_PROOFS).toBe(3);
    const parsed = createBankRepaymentSchema.safeParse({
      periodYear: 2026,
      periodMonth: 3,
      amountRupees: "45000",
      transactionDate: "2026-03-05",
      paymentMethod: "UPI",
      paymentProofsJson: JSON.stringify([
        proofItem(0),
        proofItem(1),
        proofItem(2),
        proofItem(3),
      ]),
      visibility: "PROJECT_SHARED",
    });
    expect(parsed.success).toBe(false);
  });

  it("requires proof for non-cash methods", () => {
    const parsed = createBankRepaymentSchema.safeParse({
      periodYear: 2026,
      periodMonth: 3,
      amountRupees: "45000",
      transactionDate: "2026-03-05",
      paymentMethod: "NEFT",
      visibility: "PROJECT_SHARED",
    });
    expect(parsed.success).toBe(false);
  });

  it("parses EMI schedule fields", () => {
    expect(parseEmiDueDay("5")).toBe(5);
    expect(parseEmiDueDay("")).toBeNull();
    expect(() => parseEmiDueDay("29")).toThrow(/1 and 28/);
    expect(parseEmiStartYear("2026")).toBe(2026);
    expect(parseEmiStartMonth("12")).toBe(12);
    expect(() => parseEmiStartMonth("13")).toThrow(/1 and 12/);
  });
});
