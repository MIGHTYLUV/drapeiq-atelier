import { NextRequest, NextResponse } from "next/server";
import { GARMENT_PRESETS } from "@/lib/catalog";
import {
  buildRichGarmentTitle,
  clothsyFetchWithRetry,
  computeTryOnCacheKey,
  getClothsyConfig,
  getTryOnCache,
  isSameOriginRequest,
  isValidClothsyId,
  isValidHttpsUrl,
  makeIdempotencyKey,
  parseClothsyError,
  recordCacheHit,
  recordLiveStart,
} from "@/lib/clothsy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface TryOnRequestBody {
  personImageId?: string;
  personImageUrl?: string;
  garmentImageId?: string;
  garmentImageUrl?: string;
  productId?: string;
  requestId?: string;
  title?: string;
  category?: string;
  fit?: string;
  fabric?: string;
  consent?: boolean;
  bypassCache?: boolean;
}

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req.headers.get("origin"), req.headers.get("host"))) {
    return NextResponse.json({ error: "Cross-origin request blocked.", code: "FORBIDDEN_ORIGIN" }, { status: 403 });
  }

  let body: TryOnRequestBody;
  try {
    body = (await req.json()) as TryOnRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload.", code: "INVALID_JSON" }, { status: 400 });
  }

  // Enforce adult consent server-side (mandatory Clothsy compliance rule)
  if (body.consent !== true) {
    return NextResponse.json(
      {
        error: "Explicit adult consent is required before running try-on.",
        code: "CONSENT_REQUIRED",
        hint: "Confirm that the person photo shows a consenting adult and you have rights to both images.",
      },
      { status: 403 }
    );
  }

  const { mode } = getClothsyConfig();
  if (mode === "demo") {
    return NextResponse.json(
      {
        error: "Live Clothsy API key not configured.",
        code: "DEMO_MODE",
        hint: "Add CLOTHSY_API_KEY in .env.local to run real virtual try-on jobs.",
      },
      { status: 503 }
    );
  }

  const hasPersonId = typeof body.personImageId === "string" && body.personImageId.length > 0;
  const hasPersonUrl = typeof body.personImageUrl === "string" && body.personImageUrl.length > 0;
  if (hasPersonId === hasPersonUrl) {
    return NextResponse.json(
      { error: "Provide exactly one of personImageId or personImageUrl.", code: "INVALID_PERSON_REF" },
      { status: 400 }
    );
  }

  const hasGarmentId = typeof body.garmentImageId === "string" && body.garmentImageId.length > 0;
  const hasGarmentUrl = typeof body.garmentImageUrl === "string" && body.garmentImageUrl.length > 0;
  if (hasGarmentId === hasGarmentUrl) {
    return NextResponse.json(
      { error: "Provide exactly one of garmentImageId or garmentImageUrl.", code: "INVALID_GARMENT_REF" },
      { status: 400 }
    );
  }

  if (hasPersonId && !isValidClothsyId(body.personImageId!)) {
    return NextResponse.json({ error: "Invalid personImageId format.", code: "INVALID_PERSON_ID" }, { status: 400 });
  }
  if (hasGarmentId && !isValidClothsyId(body.garmentImageId!)) {
    return NextResponse.json({ error: "Invalid garmentImageId format.", code: "INVALID_GARMENT_ID" }, { status: 400 });
  }
  if (hasPersonUrl && !isValidHttpsUrl(body.personImageUrl!)) {
    return NextResponse.json({ error: "personImageUrl must be a public HTTPS URL.", code: "INVALID_PERSON_URL" }, { status: 400 });
  }
  if (hasGarmentUrl && !isValidHttpsUrl(body.garmentImageUrl!)) {
    return NextResponse.json({ error: "garmentImageUrl must be a public HTTPS URL.", code: "INVALID_GARMENT_URL" }, { status: 400 });
  }

  // Server-side catalog resolution prevents client tampering of preset metadata
  const resolvedProduct = body.productId
    ? GARMENT_PRESETS.find((g) => g.id === body.productId)
    : undefined;

  const richTitle = buildRichGarmentTitle({
    rawTitle: resolvedProduct?.name ?? body.title,
    category: resolvedProduct?.category ?? body.category,
    fit: resolvedProduct?.fit ?? body.fit,
    fabric: resolvedProduct?.fabric ?? body.fabric,
  });

  const personRef = hasPersonId ? `id:${body.personImageId}` : `url:${body.personImageUrl}`;
  const garmentRef = hasGarmentId ? `id:${body.garmentImageId}` : `url:${body.garmentImageUrl}`;
  const cacheKey = computeTryOnCacheKey(personRef, garmentRef, richTitle);

  // Instant 0-credit cache hit (protects user's credits & showcases latency optimization)
  if (!body.bypassCache) {
    const cached = getTryOnCache().get(cacheKey);
    if (cached) {
      const ageMs = Date.now() - cached.cachedAt;
      if (ageMs < 20 * 60 * 60 * 1000) { // Keep below Clothsy's 24h resultUrl expiry
        recordCacheHit();
        return NextResponse.json(
          {
            id: cached.id,
            status: "success",
            resultUrl: cached.resultUrl,
            title: cached.title,
            cached: true,
            latencyMs: 1,
            savedCredits: 1,
          },
          { status: 200 }
        );
      }
      getTryOnCache().delete(cacheKey);
    }
  }

  const payload: Record<string, unknown> = {
    title: richTitle,
    consent: true,
  };
  if (hasPersonId) payload.personImageId = body.personImageId;
  else payload.personImageUrl = body.personImageUrl;
  if (hasGarmentId) payload.garmentImageId = body.garmentImageId;
  else payload.garmentImageUrl = body.garmentImageUrl;

  const idempotencyKey = makeIdempotencyKey(body.requestId);

  try {
    const res = await clothsyFetchWithRetry(
      "/tryons",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
      },
      25000,
      1
    );

    if (!res.ok) {
      const err = await parseClothsyError(res);
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          hint: err.hint,
          retryAfterSeconds: err.retryAfterSeconds,
        },
        { status: err.status }
      );
    }

    const data = (await res.json()) as { id: string; status: string; pollUrl?: string };
    recordLiveStart(data.id, cacheKey, richTitle);

    return NextResponse.json(
      {
        id: data.id,
        status: data.status || "pending",
        pollUrl: `/api/clothsy/tryons/${encodeURIComponent(data.id)}`,
        title: richTitle,
        cached: false,
      },
      { status: 202 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to start try-on.",
        code: "NETWORK_ERROR",
        hint: "Unable to reach Clothsy API. No credits were spent.",
      },
      { status: 502 }
    );
  }
}
