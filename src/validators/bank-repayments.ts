import { z } from "zod";

import { paiseFromRupeeString } from "@/lib/money";
import { paymentMethodSchema, visibilitySchema } from "@/validators/finance";
import {
  paymentProofUploadSchema,
  refineRequirePaymentProofUnlessCash,
} from "@/validators/payment-proof";

/** Screenshots per bank EMI installment. */
export const MAX_BANK_REPAYMENT_PROOFS = 3;

export const bankRepaymentSourceSchema = z.enum(["LOAN_WALLET", "OWN_FUNDS"]);

export const updateEmiScheduleSchema = z.object({
  expectedEmiRupees: z.string().trim().max(40).optional().or(z.literal("")),
  emiDueDay: z.string().trim().max(2).optional().or(z.literal("")),
  emiStartYear: z.string().trim().max(4).optional().or(z.literal("")),
  emiStartMonth: z.string().trim().max(2).optional().or(z.literal("")),
  moratoriumEnabled: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
    .optional(),
  moratoriumStartDate: z.string().trim().max(10).optional().or(z.literal("")),
  moratoriumEndDate: z.string().trim().max(10).optional().or(z.literal("")),
  endMoratoriumToday: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
    .optional(),
});

export const createBankRepaymentSchema = z
  .object({
    periodYear: z.coerce.number().int().min(2000).max(2100),
    periodMonth: z.coerce.number().int().min(1).max(12),
    amountRupees: z.string().trim().min(1, "Enter the EMI amount."),
    transactionDate: z.string().trim().min(1, "Enter a payment date."),
    source: bankRepaymentSourceSchema.default("OWN_FUNDS"),
    paymentMethod: z.union([paymentMethodSchema, z.literal("")]).optional(),
    referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
    description: z.string().trim().max(500).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    principalPortionRupees: z
      .string()
      .trim()
      .max(40)
      .optional()
      .or(z.literal("")),
    interestPortionRupees: z
      .string()
      .trim()
      .max(40)
      .optional()
      .or(z.literal("")),
    bankDemandRupees: z.string().trim().max(40).optional().or(z.literal("")),
    visibility: visibilitySchema.default("PROJECT_SHARED"),
  })
  .merge(paymentProofUploadSchema)
  .superRefine((data, ctx) => {
    refineRequirePaymentProofUnlessCash(data, ctx, MAX_BANK_REPAYMENT_PROOFS);
    try {
      const amount = parsePositivePaise(data.amountRupees);
      const principal = parseOptionalNonNegativePaise(
        data.principalPortionRupees,
      );
      const interest = parseOptionalNonNegativePaise(
        data.interestPortionRupees,
      );
      if (principal != null && interest != null && principal + interest > amount) {
        ctx.addIssue({
          code: "custom",
          message: "Principal + interest cannot exceed the EMI amount.",
          path: ["principalPortionRupees"],
        });
      }
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message:
          error instanceof Error ? error.message : "Enter a valid amount.",
        path: ["amountRupees"],
      });
    }
  });

export const updateBankRepaymentSchema = createBankRepaymentSchema;

export const softDeleteBankRepaymentSchema = z.object({
  deletionReason: z.string().trim().max(500).optional().or(z.literal("")),
});

export function parsePositivePaise(rupees: string): number {
  const amount = paiseFromRupeeString(rupees);
  if (amount <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  return amount;
}

export function parseOptionalNonNegativePaise(
  rupees?: string | null,
): number | null {
  const value = rupees?.trim() ?? "";
  if (!value) return null;
  const amount = paiseFromRupeeString(value);
  if (amount < 0) {
    throw new Error("Portion amounts cannot be negative.");
  }
  return amount;
}

export function parseOptionalPositivePaise(
  rupees?: string | null,
): number | null {
  const value = rupees?.trim() ?? "";
  if (!value) return null;
  return parsePositivePaise(value);
}

export function parseEmiDueDay(raw?: string): number | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if (!/^\d+$/.test(value)) {
    throw new Error("Due day must be a whole number.");
  }
  const day = Number.parseInt(value, 10);
  if (day < 1 || day > 28) {
    throw new Error("Due day must be between 1 and 28.");
  }
  return day;
}

export function parseEmiStartYear(raw?: string): number | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if (!/^\d{4}$/.test(value)) {
    throw new Error("Start year must be a 4-digit year.");
  }
  const year = Number.parseInt(value, 10);
  if (year < 2000 || year > 2100) {
    throw new Error("Start year must be between 2000 and 2100.");
  }
  return year;
}

export function parseEmiStartMonth(raw?: string): number | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if (!/^\d+$/.test(value)) {
    throw new Error("Start month must be a whole number.");
  }
  const month = Number.parseInt(value, 10);
  if (month < 1 || month > 12) {
    throw new Error("Start month must be between 1 and 12.");
  }
  return month;
}
