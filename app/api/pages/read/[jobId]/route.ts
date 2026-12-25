import { NextResponse } from "next/server";
import { SarvamError } from "@/lib/sarvam/client";
import { getParseJobOutcome, isValidJobId } from "@/lib/sarvam/doc-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await context.params;
  if (!isValidJobId(jobId)) {
    return NextResponse.json({ error: "Invalid job id." }, { status: 400 });
  }

  try {
    const outcome = await getParseJobOutcome(jobId);
    return NextResponse.json(outcome, { status: 200 });
  } catch (err) {
    if (err instanceof SarvamError) {
      const httpStatus = err.status >= 400 && err.status < 600 ? err.status : 502;
      return NextResponse.json({ error: err.message }, { status: httpStatus });
    }
    return NextResponse.json(
      { error: "Unexpected server error while checking page reading." },
      { status: 500 },
    );
  }
}
