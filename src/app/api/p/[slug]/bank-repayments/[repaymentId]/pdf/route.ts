import { NextResponse } from "next/server";

import { AppError, toUserMessage } from "@/lib/errors";
import { generatePaidBankEmiPdf } from "@/server/pdf/generate-bank-emi";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string; repaymentId: string }> },
) {
  try {
    const { slug, repaymentId } = await context.params;
    const params = new URL(request.url).searchParams;
    const includeDerivation = params.get("derivation") !== "0";
    const includeProofs = params.get("proofs") !== "0";
    const pdf = await generatePaidBankEmiPdf(
      slug,
      repaymentId,
      includeDerivation,
      includeProofs,
    );

    return new NextResponse(new Uint8Array(pdf.bytes), {
      status: 200,
      headers: {
        "Content-Type": pdf.contentType,
        "Content-Disposition": `attachment; filename="${pdf.fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    return NextResponse.json({ error: toUserMessage(error) }, { status });
  }
}
