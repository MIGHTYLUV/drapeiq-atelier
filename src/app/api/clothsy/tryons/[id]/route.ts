import { NextRequest, NextResponse } from "next/server";
import {
  clothsyFetch,
  getClothsyConfig,
  isValidClothsyId,
  parseClothsyError,
  recordJobOutcome,
} from "@/lib/clothsy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidClothsyId(id)) {
    return NextResponse.json(
      { error: "Invalid try-on job ID.", code: "INVALID_ID" },
      { status: 400 }
    );
  }

  const { mode } = getClothsyConfig();
  if (mode === "demo") {
    return NextResponse.json(
      { error: "CLOTHSY_API_KEY is not configured.", code: "DEMO_MODE" },
      { status: 503 }
    );
  }

  try {
    const res = await clothsyFetch(`/tryons/${encodeURIComponent(id)}`, { method: "GET" }, 15000);
    if (!res.ok) {
      const err = await parseClothsyError(res);
      return NextResponse.json(
        { error: err.message, code: err.code, hint: err.hint, retryAfterSeconds: err.retryAfterSeconds },
        { status: err.status }
      );
    }

    const data = (await res.json()) as {
      id: string;
      status: "pending" | "success" | "failed";
      resultUrl: string | null;
      message?: string | null;
    };

    let latencyMs: number | null = null;
    if (data.status === "success" || data.status === "failed") {
      latencyMs = recordJobOutcome(data.id, data.status, data.resultUrl);
    }

    return NextResponse.json({
      id: data.id,
      status: data.status,
      resultUrl: data.resultUrl,
      message: data.message ?? null,
      latencyMs,
      creditRefunded: data.status === "failed",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to poll try-on status.",
        code: "NETWORK_ERROR",
      },
      { status: 502 }
    );
  }
}
