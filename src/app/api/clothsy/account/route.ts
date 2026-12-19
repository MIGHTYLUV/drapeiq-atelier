import { NextResponse } from "next/server";
import {
  clothsyFetch,
  getClothsyConfig,
  getTelemetry,
  parseClothsyError,
} from "@/lib/clothsy";

export const dynamic = "force-dynamic";

export async function GET() {
  const { mode } = getClothsyConfig();
  const telemetry = getTelemetry();

  if (mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      credits: null,
      scope: null,
      telemetry,
      message: "Running in Demo Mode. Set CLOTHSY_API_KEY in .env.local to enable live Clothsy AI try-ons.",
    });
  }

  try {
    const res = await clothsyFetch("/account", { method: "GET" }, 12000);
    if (!res.ok) {
      const err = await parseClothsyError(res);
      return NextResponse.json(
        {
          mode: "live",
          credits: null,
          scope: null,
          telemetry,
          error: err.message,
          code: err.code,
          hint: err.hint,
        },
        { status: err.status }
      );
    }
    const data = (await res.json()) as { credits: number; scope: string };
    return NextResponse.json({
      mode: "live",
      credits: data.credits,
      scope: data.scope,
      telemetry,
    });
  } catch (error) {
    return NextResponse.json(
      {
        mode: "live",
        credits: null,
        scope: null,
        telemetry,
        error: error instanceof Error ? error.message : "Failed to reach Clothsy API.",
        code: "NETWORK_ERROR",
        hint: "Verify outbound HTTPS access to api.clothsyai.fabricvton.com.",
      },
      { status: 502 }
    );
  }
}
