import { z } from "zod";

import { paiseFromRupeeString } from "@/lib/money";
import { paymentMethodSchema, visibilitySchema } from "@/validators/finance";
import {
  extractPaymentProofs,
  paymentProofUploadSchema,
  refineRequirePaymentProofUnlessCash,
} from "@/validators/payment-proof";

/** Screenshots per Home Loan transaction (stricter than Finance). */
export const MAX_LOAN_PAYMENT_PROOFS = 3;

export const loanTransactionTypeSchema = z.enum([
  "DISBURSEMENT",
  "DEBIT_CONSTRUCTION",
  "DEBIT_OTHER",
  "CREDIT_REPAYMENT",
]);

export const createLoanFacilitySchema = z.object({
  lenderName: z.string().trim().max(120).optional().or(z.literal("")),
  bankCustomerId: z.string().trim().max(40).optional().or(z.literal("")),
  loanAccountNumber: z.string().trim().max(40).optional().or(z.literal("")),
  bankBranch: z.string().trim().max(120).optional().or(z.literal("")),
  sanctionedRupees: z.string().trim().min(1, "Enter the sanctioned amount."),
  interestRatePercent: z.string().trim().max(20).optional().or(z.literal("")),
  /** When rate changes on update, optional effective-from (YYYY-MM-DD). */
  rateEffectiveFrom: z.string().trim().max(12).optional().or(z.literal("")),
  tenureMonths: z.string().trim().max(10).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const updateLoanFacilitySchema = createLoanFacilitySchema;

export const createLoanTransactionSchema = z
  .object({
    type: loanTransactionTypeSchema,
    amountRupees: z.string().trim().min(1, "Enter an amount."),
    transactionDate: z.string().trim().min(1, "Enter a date."),
    paidTo: z.string().trim().max(200).optional().or(z.literal("")),
    paymentMethod: z
      .union([paymentMethodSchema, z.literal("")])
      .optional(),
    referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
    description: z.string().trim().max(500).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    linkedDebitId: z.string().trim().max(40).optional().or(z.literal("")),
    visibility: visibilitySchema.default("PROJECT_SHARED"),
  })
  .merge(paymentProofUploadSchema)
  .superRefine((data, ctx) => {
    if (data.type === "CREDIT_REPAYMENT" && !data.linkedDebitId?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Choose which diversion this repayment closes.",
        path: ["linkedDebitId"],
      });
    }
    refineRequirePaymentProofUnlessCash(data, ctx, MAX_LOAN_PAYMENT_PROOFS);
  });

export const updateLoanTransactionSchema = z
  .object({
    amountRupees: z.string().trim().min(1, "Enter an amount."),
    transactionDate: z.string().trim().min(1, "Enter a date."),
    paidTo: z.string().trim().max(200).optional().or(z.literal("")),
    paymentMethod: z.union([paymentMethodSchema, z.literal("")]).optional(),
    referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
    description: z.string().trim().max(500).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    visibility: visibilitySchema.default("PROJECT_SHARED"),
  })
  .merge(paymentProofUploadSchema)
  .superRefine((data, ctx) => {
    // Additional screenshots on edit are optional; still validate payload shape/cap.
    try {
      extractPaymentProofs(data, MAX_LOAN_PAYMENT_PROOFS);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message:
          error instanceof Error
            ? error.message
            : "Upload valid payment screenshots.",
        path: ["paymentProofsJson"],
      });
    }
  });

/** Days before an open rotational diversion is treated as overdue for reminders. */
export const OPEN_DIVERSION_REMINDER_DAYS = 7;

/** Max diversions closable in one multi-return batch. */
export const MAX_MULTI_REPAY_ALLOCATIONS = 20;

export const multiRepayAllocationSchema = z.object({
  linkedDebitId: z.string().trim().min(1).max(40),
  amountRupees: z.string().trim().min(1, "Enter an amount for each selected diversion."),
});

/**
 * One bank/UPI return that closes multiple open rotational diversions.
 * Creates one CREDIT_REPAYMENT row per allocation, sharing repaymentBatchId.
 */
export const createMultiLoanRepaymentSchema = z
  .object({
    transactionDate: z.string().trim().min(1, "Enter a date."),
    paidTo: z.string().trim().max(200).optional().or(z.literal("")),
    paymentMethod: z.union([paymentMethodSchema, z.literal("")]).optional(),
    referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
    description: z.string().trim().max(500).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    allocationsJson: z.string().trim().min(2, "Select at least one diversion to repay."),
    visibility: visibilitySchema.default("PROJECT_SHARED"),
  })
  .merge(paymentProofUploadSchema)
  .superRefine((data, ctx) => {
    let allocations: unknown;
    try {
      allocations = JSON.parse(data.allocationsJson) as unknown;
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "Invalid repayment allocation payload.",
        path: ["allocationsJson"],
      });
      return;
    }
    if (!Array.isArray(allocations) || allocations.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Select at least one open diversion to repay.",
        path: ["allocationsJson"],
      });
      return;
    }
    if (allocations.length > MAX_MULTI_REPAY_ALLOCATIONS) {
      ctx.addIssue({
        code: "custom",
        message: `You can close at most ${MAX_MULTI_REPAY_ALLOCATIONS} diversions in one return.`,
        path: ["allocationsJson"],
      });
      return;
    }
    const seen = new Set<string>();
    for (let index = 0; index < allocations.length; index += 1) {
      const parsed = multiRepayAllocationSchema.safeParse(allocations[index]);
      if (!parsed.success) {
        ctx.addIssue({
          code: "custom",
          message:
            parsed.error.issues[0]?.message ??
            "Each selected diversion needs a valid amount.",
          path: ["allocationsJson"],
        });
        return;
      }
      if (seen.has(parsed.data.linkedDebitId)) {
        ctx.addIssue({
          code: "custom",
          message: "Each diversion can appear only once in a multi-return.",
          path: ["allocationsJson"],
        });
        return;
      }
      seen.add(parsed.data.linkedDebitId);
      try {
        parsePositivePaise(parsed.data.amountRupees);
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          message:
            error instanceof Error
              ? error.message
              : "Enter a valid amount for each diversion.",
          path: ["allocationsJson"],
        });
        return;
      }
    }
    refineRequirePaymentProofUnlessCash(data, ctx, MAX_LOAN_PAYMENT_PROOFS);
  });

export const softDeleteLoanTransactionSchema = z.object({
  deletionReason: z.string().trim().max(500).optional().or(z.literal("")),
});

export function parseInterestRateBps(raw?: string): number | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  const normalized = value.replace(/%/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Interest rate must be a number like 8.5.");
  }
  const [whole, fraction = ""] = normalized.split(".");
  const bps =
    Number.parseInt(whole, 10) * 100 +
    Number.parseInt((fraction + "00").slice(0, 2), 10);
  if (bps < 0 || bps > 100_00) {
    throw new Error("Interest rate must be between 0 and 100%.");
  }
  return bps;
}

export function parseTenureMonths(raw?: string): number | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if (!/^\d+$/.test(value)) {
    throw new Error("Tenure must be a whole number of months.");
  }
  const months = Number.parseInt(value, 10);
  if (months <= 0 || months > 600) {
    throw new Error("Tenure must be between 1 and 600 months.");
  }
  return months;
}

export function parsePositivePaise(rupees: string): number {
  const amount = paiseFromRupeeString(rupees);
  if (amount <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  return amount;
}
