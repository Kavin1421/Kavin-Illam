"use server";

import { redirect } from "next/navigation";

import { AppError, toUserMessage } from "@/lib/errors";
import {
  createBankRepayment,
  softDeleteBankRepayment,
  updateBankRepayment,
  updateFacilityEmiSchedule,
} from "@/server/bank-repayments/service";

export type BankRepaymentActionState = {
  error?: string;
  success?: string;
};

function formObject(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function updateEmiScheduleAction(
  slug: string,
  _prev: BankRepaymentActionState,
  formData: FormData,
): Promise<BankRepaymentActionState> {
  try {
    await updateFacilityEmiSchedule(slug, formObject(formData));
    return { success: "EMI schedule saved." };
  } catch (error) {
    return { error: toUserMessage(error) };
  }
}

export async function createBankRepaymentAction(
  slug: string,
  _prev: BankRepaymentActionState,
  formData: FormData,
): Promise<BankRepaymentActionState> {
  try {
    const row = await createBankRepayment(slug, formObject(formData));
    redirect(`/p/${slug}/bank-repayments/${row.id}`);
  } catch (error) {
    if (error instanceof AppError) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function updateBankRepaymentAction(
  slug: string,
  repaymentId: string,
  _prev: BankRepaymentActionState,
  formData: FormData,
): Promise<BankRepaymentActionState> {
  try {
    await updateBankRepayment(slug, repaymentId, formObject(formData));
    redirect(`/p/${slug}/bank-repayments/${repaymentId}`);
  } catch (error) {
    if (error instanceof AppError) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function softDeleteBankRepaymentAction(
  slug: string,
  repaymentId: string,
  formData: FormData,
): Promise<void> {
  await softDeleteBankRepayment(slug, repaymentId, formObject(formData));
  redirect(`/p/${slug}/bank-repayments`);
}
