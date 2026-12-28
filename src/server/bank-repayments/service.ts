import type { PaymentMethod, Visibility } from "@prisma/client";

import { AppError } from "@/lib/errors";
import { formatInrFromPaise } from "@/lib/money";
import { actorLabel, recordAuditEvent } from "@/server/audit/record";
import {
  canViewResource,
  requireProjectPermissionBySlug,
  type VisibleResource,
} from "@/server/authorization";
import {
  classifyVariance,
  computeInstallmentExpectation,
  dueDateForPeriod,
  kolkataYmd,
  type BankRepaymentAccrualContext,
  type DisbursementCredit,
  type InstallmentExpectation,
  type RateScheduleEntry,
} from "@/server/bank-repayments/emi";

export type { BankRepaymentAccrualContext } from "@/server/bank-repayments/emi";
import {
  buildEmiScheduleGrid,
  currentPeriod,
  type ScheduleMonth,
} from "@/server/bank-repayments/schedule";
import type {
  BankProofDocument,
  BankRepaymentDetail,
  BankRepaymentListItem,
  BankRepaymentSource,
} from "@/server/bank-repayments/types";
import { prisma } from "@/server/db/prisma";
import { notDeleted } from "@/server/db/soft-delete";
import { allocateLoanNumber } from "@/server/finance/numbering";
import { resolvePaymentProofDocumentIds } from "@/server/finance/payment-proof";
import { computeLoanBalances, type LoanTxnRow } from "@/server/loans/math";
import type { LoanFacility } from "@/server/loans/types";
import { formatDateInput } from "@/lib/dates";
import {
  createBankRepaymentSchema,
  MAX_BANK_REPAYMENT_PROOFS,
  parseEmiDueDay,
  parseEmiStartMonth,
  parseEmiStartYear,
  parseOptionalNonNegativePaise,
  parseOptionalPositivePaise,
  parsePositivePaise,
  softDeleteBankRepaymentSchema,
  updateBankRepaymentSchema,
  updateEmiScheduleSchema,
} from "@/validators/bank-repayments";

type LoanTxnWrite = { id: string; loanNumber: string; amount: number };

type BankDb = {
  bankRepayment: {
    findFirst: (args?: object) => Promise<BankRepaymentDetail | null>;
    findMany: (args?: object) => Promise<BankRepaymentListItem[]>;
    create: (args: object) => Promise<{ id: string }>;
    update: (args: object) => Promise<{ id: string }>;
  };
};

type LoanDb = {
  loanFacility: {
    findFirst: (args?: object) => Promise<LoanFacility | null>;
    update: (args: object) => Promise<LoanFacility>;
  };
  loanTransaction: {
    findFirst: (args?: object) => Promise<{
      id: string;
      loanNumber: string;
      amount: number;
      type: string;
    } | null>;
    findMany: (args?: object) => Promise<
      Array<{
        id: string;
        type: string;
        amount: number;
        transactionDate?: Date;
        linkedDebitId: string | null;
        deletedAt: Date | null;
      }>
    >;
    create: (args: object) => Promise<LoanTxnWrite>;
    update: (args: object) => Promise<LoanTxnWrite>;
  };
};

const bankDb = prisma as unknown as BankDb;
const loanDb = prisma as unknown as LoanDb;

const listInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
} as const;

function paymentMethodOrNull(value?: string): PaymentMethod | null {
  if (!value || value.trim() === "") return null;
  return value as PaymentMethod;
}

function toVisibleResource(row: {
  projectId: string;
  createdById: string;
  visibility: Visibility | BankRepaymentListItem["visibility"];
  allowedUserIds: string[];
  deletedAt?: Date | null;
}): VisibleResource {
  return {
    projectId: row.projectId,
    createdById: row.createdById,
    visibility: row.visibility as Visibility,
    allowedUserIds: row.allowedUserIds,
    deletedAt: row.deletedAt ?? null,
  };
}

function readProofDocumentIds(row: unknown): string[] {
  if (!row || typeof row !== "object") return [];
  const value = (row as { proofDocumentIds?: unknown }).proofDocumentIds;
  if (!Array.isArray(value)) return [];
  return value.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
}

async function loadOrderedProofDocuments(
  projectId: string,
  row: { proofDocumentId?: string | null },
): Promise<BankProofDocument[]> {
  const proofIds = Array.from(
    new Set(
      [row.proofDocumentId, ...readProofDocumentIds(row)].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  );
  if (proofIds.length === 0) return [];

  const docs: BankProofDocument[] = await prisma.document.findMany({
    where: { id: { in: proofIds }, projectId },
    select: {
      id: true,
      title: true,
      documentNumber: true,
      fileName: true,
      mimeType: true,
    },
  });
  const byId = new Map<string, BankProofDocument>(
    docs.map((doc: BankProofDocument) => [doc.id, doc]),
  );
  return proofIds
    .map((id) => byId.get(id))
    .filter((doc): doc is BankProofDocument => Boolean(doc))
    .map(
      (doc: BankProofDocument): BankProofDocument => ({
        id: doc.id,
        title: doc.title,
        documentNumber: doc.documentNumber,
        fileName: doc.fileName,
        mimeType: doc.mimeType ?? null,
      }),
    );
}

async function loadFacilityOrThrow(projectId: string): Promise<LoanFacility> {
  const facility = await loanDb.loanFacility.findFirst({
    where: { projectId, ...notDeleted },
  });
  if (!facility) {
    throw new AppError(
      "NOT_FOUND",
      "Set up the Home Loan facility before tracking bank repayments.",
    );
  }
  return facility;
}

async function loadWalletBalances(facility: LoanFacility) {
  const rows = await loanDb.loanTransaction.findMany({
    where: { facilityId: facility.id, ...notDeleted },
  });
  const txnRows: LoanTxnRow[] = rows.map((row) => ({
    id: row.id,
    type: row.type,
    amount: row.amount,
    linkedDebitId: row.linkedDebitId,
    deletedAt: row.deletedAt,
  }));
  return computeLoanBalances(facility.sanctionedAmount, txnRows);
}

async function loadDisbursementCredits(
  facilityId: string,
): Promise<DisbursementCredit[]> {
  const rows = await loanDb.loanTransaction.findMany({
    where: { facilityId, type: "DISBURSEMENT", ...notDeleted },
  });
  return rows
    .map((row) => ({
      date: formatDateInput(row.transactionDate as unknown as Date),
      amountPaise: row.amount,
    }))
    .filter((row) => row.amountPaise > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

function moratoriumYmd(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return formatDateInput(value);
}

function parseOptionalDateInput(raw?: string): Date | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Use YYYY-MM-DD for moratorium dates.");
  }
  const date = new Date(`${value}T12:00:00+05:30`);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid moratorium date.");
  }
  return date;
}

function checkboxOn(value?: string): boolean {
  return value === "on" || value === "true" || value === "1";
}

async function loadRateSchedule(
  facilityId: string,
  fallbackBps: number | null | undefined,
): Promise<RateScheduleEntry[]> {
  try {
    const rows = await (
      prisma as unknown as {
        loanInterestRateHistory: {
          findMany: (args: object) => Promise<
            Array<{ annualRateBps: number; effectiveFrom: Date }>
          >;
        };
      }
    ).loanInterestRateHistory.findMany({
      where: { facilityId },
      orderBy: { effectiveFrom: "asc" },
    });
    return rows.map((row) => ({
      effectiveFrom: formatDateInput(row.effectiveFrom),
      annualRateBps: row.annualRateBps,
    }));
  } catch {
    if (
      fallbackBps != null &&
      Number.isInteger(fallbackBps) &&
      fallbackBps > 0
    ) {
      return [{ effectiveFrom: "1970-01-01", annualRateBps: fallbackBps }];
    }
    return [];
  }
}

function expectationForFacilityPeriod(params: {
  facility: LoanFacility;
  credits: DisbursementCredit[];
  periodYear: number;
  periodMonth: number;
  rateSchedule?: RateScheduleEntry[];
}): InstallmentExpectation | null {
  const dueDay = params.facility.emiDueDay ?? 12;
  const dueDate = dueDateForPeriod(
    params.periodYear,
    params.periodMonth,
    dueDay,
  );
  const computed = computeInstallmentExpectation({
    credits: params.credits,
    annualRateBps: params.facility.interestRateBps,
    rateSchedule: params.rateSchedule,
    tenureMonths: params.facility.tenureMonths,
    dueDate,
    dueDay,
    moratoriumEnabled: Boolean(params.facility.moratoriumEnabled),
    moratoriumStartDate: moratoriumYmd(params.facility.moratoriumStartDate),
    moratoriumEndDate: moratoriumYmd(params.facility.moratoriumEndDate),
  });
  if (!computed) return null;
  // Manual override wins when set.
  if (
    params.facility.expectedEmiAmount != null &&
    params.facility.expectedEmiAmount > 0
  ) {
    return { ...computed, expectedPaise: params.facility.expectedEmiAmount };
  }
  return computed;
}

export function expectationForPeriodFromAccrual(
  accrual: BankRepaymentAccrualContext,
  periodYear: number,
  periodMonth: number,
): InstallmentExpectation | null {
  const dueDate = dueDateForPeriod(periodYear, periodMonth, accrual.dueDay);
  const computed = computeInstallmentExpectation({
    credits: accrual.credits,
    annualRateBps: accrual.annualRateBps,
    rateSchedule: accrual.rateSchedule,
    tenureMonths: accrual.tenureMonths,
    dueDate,
    dueDay: accrual.dueDay,
    moratoriumEnabled: accrual.moratoriumEnabled,
    moratoriumStartDate: accrual.moratoriumStartDate,
    moratoriumEndDate: accrual.moratoriumEndDate,
  });
  if (!computed) return null;
  if (
    accrual.expectedOverridePaise != null &&
    accrual.expectedOverridePaise > 0
  ) {
    return { ...computed, expectedPaise: accrual.expectedOverridePaise };
  }
  return computed;
}

export async function getBankRepaymentAccrualContext(slug: string): Promise<{
  project: Awaited<
    ReturnType<typeof requireProjectPermissionBySlug>
  >["project"];
  role: Awaited<
    ReturnType<typeof requireProjectPermissionBySlug>
  >["role"];
  facility: LoanFacility;
  balances: ReturnType<typeof computeLoanBalances>;
  accrual: BankRepaymentAccrualContext;
  periodYear: number;
  periodMonth: number;
} | null> {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_VIEW");
  const facility = await loanDb.loanFacility.findFirst({
    where: { projectId: ctx.project.id, ...notDeleted },
  });
  if (!facility) return null;

  const balances = await loadWalletBalances(facility);
  const credits = await loadDisbursementCredits(facility.id);
  const rateSchedule = await loadRateSchedule(
    facility.id,
    facility.interestRateBps,
  );
  const period = currentPeriod();
  const accrual: BankRepaymentAccrualContext = {
    credits,
    annualRateBps: facility.interestRateBps,
    rateSchedule,
    tenureMonths: facility.tenureMonths,
    dueDay: facility.emiDueDay ?? 12,
    moratoriumEnabled: Boolean(facility.moratoriumEnabled),
    moratoriumStartDate: moratoriumYmd(facility.moratoriumStartDate),
    moratoriumEndDate: moratoriumYmd(facility.moratoriumEndDate),
    expectedOverridePaise: facility.expectedEmiAmount,
  };

  return {
    project: ctx.project,
    role: ctx.role,
    facility,
    balances,
    accrual,
    periodYear: period.year,
    periodMonth: period.month,
  };
}

function periodLabel(year: number, month: number): string {
  const sample = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  }).format(sample);
}

export async function getBankRepaymentOverview(slug: string) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_VIEW");
  const facility = await loanDb.loanFacility.findFirst({
    where: { projectId: ctx.project.id, ...notDeleted },
  });

  if (!facility) {
    return {
      project: ctx.project,
      role: ctx.role,
      facility: null,
      balances: null,
      repayments: [] as BankRepaymentListItem[],
      schedule: [] as ScheduleMonth[],
      missedCount: 0,
      suggestedEmiPaise: null as number | null,
      nextInstallment: null as InstallmentExpectation | null,
      reconciliation: {
        shortfallCount: 0,
        excessCount: 0,
        matchCount: 0,
        totalShortfallPaise: 0,
        totalExcessPaise: 0,
      },
      currentShortfall: null as {
        repaymentId: string;
        shortfallPaise: number;
        periodYear: number;
        periodMonth: number;
      } | null,
      currentPeriod: currentPeriod(),
    };
  }

  const balances = await loadWalletBalances(facility);
  const credits = await loadDisbursementCredits(facility.id);
  const rateSchedule = await loadRateSchedule(
    facility.id,
    facility.interestRateBps,
  );
  const repayments = await bankDb.bankRepayment.findMany({
    where: {
      projectId: ctx.project.id,
      facilityId: facility.id,
      ...notDeleted,
    },
    include: listInclude,
    orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
  });

  const viewer = { userId: ctx.user.id, role: ctx.role };
  const visible = repayments.filter((row) =>
    canViewResource(viewer, toVisibleResource(row), ctx.project.id),
  );

  const paidPeriods = new Map<string, string>();
  for (const row of visible) {
    paidPeriods.set(
      `${row.periodYear}-${String(row.periodMonth).padStart(2, "0")}`,
      row.id,
    );
  }

  const dueDay = facility.emiDueDay ?? 12;
  const schedule =
    facility.emiStartYear && facility.emiStartMonth
      ? buildEmiScheduleGrid({
          startYear: facility.emiStartYear,
          startMonth: facility.emiStartMonth,
          dueDay,
          paidPeriods,
        })
      : [];

  const missedCount = schedule.filter((row) => row.status === "MISSED").length;

  const period = currentPeriod();
  const nextInstallment = expectationForFacilityPeriod({
    facility,
    credits,
    periodYear: period.year,
    periodMonth: period.month,
    rateSchedule,
  });
  const suggestedEmiPaise = nextInstallment?.expectedPaise ?? null;

  let shortfallCount = 0;
  let excessCount = 0;
  let matchCount = 0;
  let totalShortfallPaise = 0;
  let totalExcessPaise = 0;
  for (const row of visible) {
    if (row.varianceStatus === "SHORTFALL") {
      shortfallCount += 1;
      totalShortfallPaise += Math.abs(row.variancePaise ?? 0);
    } else if (row.varianceStatus === "EXCESS") {
      excessCount += 1;
      totalExcessPaise += Math.max(row.variancePaise ?? 0, 0);
    } else if (row.varianceStatus === "MATCH") {
      matchCount += 1;
    }
  }

  const currentRow = visible.find(
    (row) =>
      row.periodYear === period.year && row.periodMonth === period.month,
  );
  const currentShortfall =
    currentRow?.varianceStatus === "SHORTFALL"
      ? {
          repaymentId: currentRow.id,
          shortfallPaise: Math.abs(currentRow.variancePaise ?? 0),
          periodYear: currentRow.periodYear,
          periodMonth: currentRow.periodMonth,
        }
      : null;

  return {
    project: ctx.project,
    role: ctx.role,
    facility,
    balances,
    repayments: visible,
    schedule,
    missedCount,
    suggestedEmiPaise,
    nextInstallment,
    reconciliation: {
      shortfallCount,
      excessCount,
      matchCount,
      totalShortfallPaise,
      totalExcessPaise,
    },
    currentShortfall,
    currentPeriod: period,
  };
}

export async function getBankRepayment(slug: string, repaymentId: string) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_VIEW");
  const facility = await loadFacilityOrThrow(ctx.project.id);

  const row = await bankDb.bankRepayment.findFirst({
    where: {
      id: repaymentId,
      projectId: ctx.project.id,
      facilityId: facility.id,
    },
    include: {
      ...listInclude,
      proofDocument: {
        select: {
          id: true,
          title: true,
          documentNumber: true,
          fileName: true,
          mimeType: true,
        },
      },
    },
  });

  if (!row || row.deletedAt) {
    throw new AppError("NOT_FOUND", "Bank repayment was not found.");
  }
  if (
    !canViewResource(
      { userId: ctx.user.id, role: ctx.role },
      toVisibleResource(row),
      ctx.project.id,
    )
  ) {
    throw new AppError("NOT_FOUND", "Bank repayment was not found.");
  }

  const proofDocuments = await loadOrderedProofDocuments(ctx.project.id, row);
  let linkedLoanTransaction: BankRepaymentDetail["linkedLoanTransaction"] =
    null;
  if (row.linkedLoanTransactionId) {
    linkedLoanTransaction = await loanDb.loanTransaction.findFirst({
      where: { id: row.linkedLoanTransactionId, projectId: ctx.project.id },
      select: { id: true, loanNumber: true, amount: true, type: true },
    });
  }

  const balances = await loadWalletBalances(facility);

  return {
    project: ctx.project,
    role: ctx.role,
    facility,
    balances,
    repayment: {
      ...row,
      proofDocument: proofDocuments[0] ?? row.proofDocument,
      proofDocuments,
      linkedLoanTransaction,
    } satisfies BankRepaymentDetail,
  };
}

export async function updateFacilityEmiSchedule(slug: string, input: unknown) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_EDIT");
  const parsed = updateEmiScheduleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Please check the EMI schedule.",
    );
  }

  const facility = await loadFacilityOrThrow(ctx.project.id);

  let expectedEmiAmount: number | null;
  let emiDueDay: number | null;
  let emiStartYear: number | null;
  let emiStartMonth: number | null;
  let moratoriumStartDate: Date | null;
  let moratoriumEndDate: Date | null;
  try {
    expectedEmiAmount = parseOptionalPositivePaise(
      parsed.data.expectedEmiRupees,
    );
    emiDueDay = parseEmiDueDay(parsed.data.emiDueDay) ?? 12;
    emiStartYear = parseEmiStartYear(parsed.data.emiStartYear);
    emiStartMonth = parseEmiStartMonth(parsed.data.emiStartMonth);
    moratoriumStartDate = parseOptionalDateInput(
      parsed.data.moratoriumStartDate,
    );
    moratoriumEndDate = parseOptionalDateInput(parsed.data.moratoriumEndDate);
  } catch (error) {
    throw new AppError(
      "VALIDATION",
      error instanceof Error ? error.message : "Invalid schedule values.",
    );
  }

  if ((emiStartYear == null) !== (emiStartMonth == null)) {
    throw new AppError(
      "VALIDATION",
      "Provide both start year and start month, or leave both empty.",
    );
  }

  let moratoriumEnabled = checkboxOn(parsed.data.moratoriumEnabled);
  if (checkboxOn(parsed.data.endMoratoriumToday)) {
    moratoriumEnabled = true;
    moratoriumEndDate = new Date(`${kolkataYmd()}T12:00:00+05:30`);
    if (!moratoriumStartDate) {
      moratoriumStartDate =
        facility.moratoriumStartDate ??
        parseOptionalDateInput(kolkataYmd());
    }
  }

  if (moratoriumEnabled) {
    if (!moratoriumStartDate || !moratoriumEndDate) {
      throw new AppError(
        "VALIDATION",
        "Set moratorium start and end dates (or end moratorium today).",
      );
    }
    if (moratoriumEndDate.getTime() < moratoriumStartDate.getTime()) {
      throw new AppError(
        "VALIDATION",
        "Moratorium end must be on or after the start date.",
      );
    }
  }

  const updated = await loanDb.loanFacility.update({
    where: { id: facility.id },
    data: {
      expectedEmiAmount,
      emiDueDay,
      emiStartYear,
      emiStartMonth,
      moratoriumEnabled,
      moratoriumStartDate: moratoriumEnabled ? moratoriumStartDate : null,
      moratoriumEndDate: moratoriumEnabled ? moratoriumEndDate : null,
    },
  });

  await recordAuditEvent({
    projectId: ctx.project.id,
    actorId: ctx.user.id,
    action: "UPDATE",
    entityType: "LoanFacility",
    entityId: facility.id,
    metadata: {
      kind: "emi_schedule",
      expectedEmiAmount,
      emiDueDay,
      emiStartYear,
      emiStartMonth,
      moratoriumEnabled,
      moratoriumStartDate: moratoriumYmd(moratoriumStartDate),
      moratoriumEndDate: moratoriumYmd(moratoriumEndDate),
    },
    activity: {
      message: `${actorLabel(ctx.user)} updated the bank EMI schedule.`,
      href: `/p/${slug}/bank-repayments`,
    },
  });

  return updated;
}

export async function createBankRepayment(slug: string, input: unknown) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_CREATE");
  const parsed = createBankRepaymentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Please check the repayment details.",
    );
  }

  const facility = await loadFacilityOrThrow(ctx.project.id);
  const source = parsed.data.source as BankRepaymentSource;
  let amount: number;
  let principalPortion: number | null;
  let interestPortion: number | null;
  let bankDemandPaise: number | null;
  try {
    amount = parsePositivePaise(parsed.data.amountRupees);
    principalPortion = parseOptionalNonNegativePaise(
      parsed.data.principalPortionRupees,
    );
    interestPortion = parseOptionalNonNegativePaise(
      parsed.data.interestPortionRupees,
    );
    bankDemandPaise = parseOptionalPositivePaise(parsed.data.bankDemandRupees);
  } catch (error) {
    throw new AppError(
      "VALIDATION",
      error instanceof Error ? error.message : "Invalid amount.",
    );
  }

  const transactionDate = new Date(parsed.data.transactionDate);
  if (Number.isNaN(transactionDate.getTime())) {
    throw new AppError("VALIDATION", "Invalid payment date.");
  }

  const existing = await bankDb.bankRepayment.findFirst({
    where: {
      facilityId: facility.id,
      periodYear: parsed.data.periodYear,
      periodMonth: parsed.data.periodMonth,
      ...notDeleted,
    },
  });
  if (existing) {
    throw new AppError(
      "CONFLICT",
      `${periodLabel(parsed.data.periodYear, parsed.data.periodMonth)} already has a bank repayment. Edit that entry instead.`,
    );
  }

  const balances = await loadWalletBalances(facility);
  if (source === "LOAN_WALLET" && amount > balances.available) {
    throw new AppError(
      "VALIDATION",
      `Only ${formatInrFromPaise(balances.available)} is available in the Home Loan wallet.`,
    );
  }

  const paymentMethod = paymentMethodOrNull(parsed.data.paymentMethod);
  const periodText = periodLabel(parsed.data.periodYear, parsed.data.periodMonth);
  const credits = await loadDisbursementCredits(facility.id);
  const rateSchedule = await loadRateSchedule(
    facility.id,
    facility.interestRateBps,
  );
  const expectation = expectationForFacilityPeriod({
    facility,
    credits,
    periodYear: parsed.data.periodYear,
    periodMonth: parsed.data.periodMonth,
    rateSchedule,
  });
  const variance = classifyVariance(
    amount,
    expectation?.expectedPaise ?? facility.expectedEmiAmount,
  );

  const proofDocumentIds = await resolvePaymentProofDocumentIds({
    actor: {
      projectId: ctx.project.id,
      projectSlug: ctx.project.slug,
      userId: ctx.user.id,
      userName: ctx.user.name,
      userEmail: ctx.user.email,
    },
    paymentMethod,
    proof: parsed.data,
    visibility: parsed.data.visibility,
    title: `Bank EMI proof · ${periodText}`,
    description: parsed.data.description?.trim() || null,
    maxProofs: MAX_BANK_REPAYMENT_PROOFS,
  });

  let linkedLoanTransactionId: string | null = null;
  if (source === "LOAN_WALLET") {
    const loanNumber = await allocateLoanNumber({
      projectId: ctx.project.id,
      projectSlug: ctx.project.slug,
    });
    const debit = await loanDb.loanTransaction.create({
      data: {
        projectId: ctx.project.id,
        facilityId: facility.id,
        loanNumber,
        type: "DEBIT_BANK_REPAYMENT",
        amount,
        transactionDate,
        paidTo: facility.lenderName || "Bank EMI",
        paymentMethod,
        referenceNumber: parsed.data.referenceNumber?.trim() || null,
        description:
          parsed.data.description?.trim() ||
          `Bank EMI · ${periodText}`,
        notes: parsed.data.notes?.trim() || null,
        visibility: parsed.data.visibility,
        allowedUserIds: [],
        createdById: ctx.user.id,
        proofDocumentId: proofDocumentIds[0] ?? null,
        proofDocumentIds,
      },
    });
    linkedLoanTransactionId = debit.id;

    await recordAuditEvent({
      projectId: ctx.project.id,
      actorId: ctx.user.id,
      action: "CREATE",
      entityType: "LoanTransaction",
      entityId: debit.id,
      metadata: {
        type: "DEBIT_BANK_REPAYMENT",
        amount,
        loanNumber,
        periodYear: parsed.data.periodYear,
        periodMonth: parsed.data.periodMonth,
      },
      activity: {
        message: `${actorLabel(ctx.user)} paid bank EMI ${formatInrFromPaise(amount)} from the loan wallet (${loanNumber}).`,
        href: `/p/${slug}/loans/${debit.id}`,
      },
    });
  }

  const created = await bankDb.bankRepayment.create({
    data: {
      projectId: ctx.project.id,
      facilityId: facility.id,
      periodYear: parsed.data.periodYear,
      periodMonth: parsed.data.periodMonth,
      amount,
      transactionDate,
      source,
      paymentMethod,
      referenceNumber: parsed.data.referenceNumber?.trim() || null,
      description: parsed.data.description?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      principalPortion,
      interestPortion,
      expectedAmount: variance.expectedAmount,
      variancePaise: variance.variancePaise,
      varianceStatus: variance.varianceStatus,
      bankDemandPaise,
      proofDocumentId: proofDocumentIds[0] ?? null,
      proofDocumentIds,
      linkedLoanTransactionId,
      visibility: parsed.data.visibility,
      allowedUserIds: [],
      createdById: ctx.user.id,
    },
  });

  await recordAuditEvent({
    projectId: ctx.project.id,
    actorId: ctx.user.id,
    action: "CREATE",
    entityType: "BankRepayment",
    entityId: created.id,
    metadata: {
      source,
      amount,
      periodYear: parsed.data.periodYear,
      periodMonth: parsed.data.periodMonth,
      linkedLoanTransactionId,
      proofCount: proofDocumentIds.length,
      varianceStatus: variance.varianceStatus,
      variancePaise: variance.variancePaise,
    },
    activity: {
      message: `${actorLabel(ctx.user)} recorded bank EMI ${formatInrFromPaise(amount)} for ${periodText} (${source === "LOAN_WALLET" ? "loan wallet" : "own funds"}).`,
      href: `/p/${slug}/bank-repayments/${created.id}`,
    },
  });

  return created;
}

export async function updateBankRepayment(
  slug: string,
  repaymentId: string,
  input: unknown,
) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_EDIT");
  const parsed = updateBankRepaymentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Please check the repayment details.",
    );
  }

  const facility = await loadFacilityOrThrow(ctx.project.id);
  const existing = await bankDb.bankRepayment.findFirst({
    where: {
      id: repaymentId,
      projectId: ctx.project.id,
      facilityId: facility.id,
      ...notDeleted,
    },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Bank repayment was not found.");
  }

  // Source and period stay locked on edit to keep wallet link invariants simple.
  const source = existing.source;
  let amount: number;
  let principalPortion: number | null;
  let interestPortion: number | null;
  let bankDemandPaise: number | null;
  try {
    amount = parsePositivePaise(parsed.data.amountRupees);
    principalPortion = parseOptionalNonNegativePaise(
      parsed.data.principalPortionRupees,
    );
    interestPortion = parseOptionalNonNegativePaise(
      parsed.data.interestPortionRupees,
    );
    bankDemandPaise = parseOptionalPositivePaise(parsed.data.bankDemandRupees);
  } catch (error) {
    throw new AppError(
      "VALIDATION",
      error instanceof Error ? error.message : "Invalid amount.",
    );
  }

  const transactionDate = new Date(parsed.data.transactionDate);
  if (Number.isNaN(transactionDate.getTime())) {
    throw new AppError("VALIDATION", "Invalid payment date.");
  }

  if (
    parsed.data.periodYear !== existing.periodYear ||
    parsed.data.periodMonth !== existing.periodMonth
  ) {
    throw new AppError(
      "VALIDATION",
      "Period cannot be changed. Delete and recreate for another month.",
    );
  }
  if (parsed.data.source !== source) {
    throw new AppError(
      "VALIDATION",
      "Payment source cannot be changed after create.",
    );
  }

  const balances = await loadWalletBalances(facility);
  if (source === "LOAN_WALLET") {
    const linkedAmount = existing.amount;
    const headroom = balances.available + linkedAmount;
    if (amount > headroom) {
      throw new AppError(
        "VALIDATION",
        `Only ${formatInrFromPaise(headroom)} can be paid from the Home Loan wallet for this edit.`,
      );
    }
  }

  const paymentMethod = paymentMethodOrNull(parsed.data.paymentMethod);
  const credits = await loadDisbursementCredits(facility.id);
  const rateSchedule = await loadRateSchedule(
    facility.id,
    facility.interestRateBps,
  );
  const expectation = expectationForFacilityPeriod({
    facility,
    credits,
    periodYear: existing.periodYear,
    periodMonth: existing.periodMonth,
    rateSchedule,
  });
  const variance = classifyVariance(
    amount,
    expectation?.expectedPaise ?? facility.expectedEmiAmount,
  );
  const existingProofIds = Array.from(
    new Set(
      [existing.proofDocumentId, ...readProofDocumentIds(existing)].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  );
  const remainingSlots = Math.max(
    0,
    MAX_BANK_REPAYMENT_PROOFS - existingProofIds.length,
  );
  const newProofIds =
    remainingSlots > 0
      ? await resolvePaymentProofDocumentIds({
          actor: {
            projectId: ctx.project.id,
            projectSlug: ctx.project.slug,
            userId: ctx.user.id,
            userName: ctx.user.name,
            userEmail: ctx.user.email,
          },
          paymentMethod,
          proof: parsed.data,
          visibility: parsed.data.visibility,
          title: `Bank EMI proof · ${periodLabel(existing.periodYear, existing.periodMonth)}`,
          description: parsed.data.description?.trim() || null,
          maxProofs: remainingSlots,
          optional: true,
        })
      : [];
  const proofDocumentIds = [...existingProofIds, ...newProofIds].slice(
    0,
    MAX_BANK_REPAYMENT_PROOFS,
  );

  if (source === "LOAN_WALLET" && existing.linkedLoanTransactionId) {
    await loanDb.loanTransaction.update({
      where: { id: existing.linkedLoanTransactionId },
      data: {
        amount,
        transactionDate,
        paymentMethod,
        referenceNumber: parsed.data.referenceNumber?.trim() || null,
        description:
          parsed.data.description?.trim() ||
          `Bank EMI · ${periodLabel(existing.periodYear, existing.periodMonth)}`,
        notes: parsed.data.notes?.trim() || null,
        proofDocumentId: proofDocumentIds[0] ?? null,
        proofDocumentIds,
      },
    });
  }

  const updated = await bankDb.bankRepayment.update({
    where: { id: existing.id },
    data: {
      amount,
      transactionDate,
      paymentMethod,
      referenceNumber: parsed.data.referenceNumber?.trim() || null,
      description: parsed.data.description?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      principalPortion,
      interestPortion,
      expectedAmount: variance.expectedAmount,
      variancePaise: variance.variancePaise,
      varianceStatus: variance.varianceStatus,
      bankDemandPaise,
      proofDocumentId: proofDocumentIds[0] ?? null,
      proofDocumentIds,
      visibility: parsed.data.visibility,
    },
  });

  await recordAuditEvent({
    projectId: ctx.project.id,
    actorId: ctx.user.id,
    action: "UPDATE",
    entityType: "BankRepayment",
    entityId: updated.id,
    metadata: {
      amount,
      source,
      periodYear: existing.periodYear,
      periodMonth: existing.periodMonth,
      varianceStatus: variance.varianceStatus,
      variancePaise: variance.variancePaise,
    },
    activity: {
      message: `${actorLabel(ctx.user)} updated bank EMI for ${periodLabel(existing.periodYear, existing.periodMonth)}.`,
      href: `/p/${slug}/bank-repayments/${updated.id}`,
    },
  });

  return updated;
}

export async function softDeleteBankRepayment(
  slug: string,
  repaymentId: string,
  input: unknown,
) {
  const ctx = await requireProjectPermissionBySlug(slug, "LOAN_DELETE");
  const parsed = softDeleteBankRepaymentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION", "Invalid deletion request.");
  }

  const facility = await loadFacilityOrThrow(ctx.project.id);
  const existing = await bankDb.bankRepayment.findFirst({
    where: {
      id: repaymentId,
      projectId: ctx.project.id,
      facilityId: facility.id,
      ...notDeleted,
    },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Bank repayment was not found.");
  }

  if (existing.linkedLoanTransactionId) {
    await loanDb.loanTransaction.update({
      where: { id: existing.linkedLoanTransactionId },
      data: {
        deletedAt: new Date(),
        deletedById: ctx.user.id,
        deletionReason:
          parsed.data.deletionReason?.trim() ||
          "Deleted with bank repayment record.",
      },
    });
  }

  await bankDb.bankRepayment.update({
    where: { id: existing.id },
    data: {
      deletedAt: new Date(),
      deletedById: ctx.user.id,
      deletionReason: parsed.data.deletionReason?.trim() || null,
    },
  });

  await recordAuditEvent({
    projectId: ctx.project.id,
    actorId: ctx.user.id,
    action: "DELETE",
    entityType: "BankRepayment",
    entityId: existing.id,
    metadata: {
      periodYear: existing.periodYear,
      periodMonth: existing.periodMonth,
      amount: existing.amount,
      source: existing.source,
    },
    activity: {
      message: `${actorLabel(ctx.user)} deleted bank EMI for ${periodLabel(existing.periodYear, existing.periodMonth)}.`,
      href: `/p/${slug}/bank-repayments`,
    },
  });
}
