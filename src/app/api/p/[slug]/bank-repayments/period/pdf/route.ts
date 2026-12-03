import { NextResponse } from "next/server";

import { AppError, toUserMessage } from "@/lib/errors";
import { generateAdhocBankEmiPdf } from "@/server/pdf/generate-bank-emi";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const year = Number.parseInt(url.searchParams.get("year") ?? "", 10);
    const month = Number.parseInt(url.searchParams.get("month") ?? "", 10);
    if (
      !Number.isFinite(year) ||
      !Number.isFinite(month) ||
      month < 1 ||
      month > 12
    ) {
      return NextResponse.json(
        { error: "Provide a valid year and month." },
        { status: 400 },
      );
    }
    const includeDerivation = url.searchParams.get("derivation") !== "0";
    const includeProofs = url.searchParams.get("proofs") === "1";
    const pdf = await generateAdhocBankEmiPdf(
      slug,
      year,
      month,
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
