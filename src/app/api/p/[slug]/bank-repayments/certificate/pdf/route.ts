import { NextResponse } from "next/server";

import { AppError, toUserMessage } from "@/lib/errors";
import { generateBankInterestCertificate } from "@/server/pdf/generate-bank-interest-certificate";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const fyStartYear = Number.parseInt(
      new URL(request.url).searchParams.get("fyStartYear") ?? "",
      10,
    );
    const pdf = await generateBankInterestCertificate(slug, fyStartYear);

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
