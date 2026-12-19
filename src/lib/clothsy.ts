import crypto from "crypto";

export const DEFAULT_CLOTHSY_BASE = "https://api.clothsyai.fabricvton.com/api/v1";
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB Clothsy limit

export function getClothsyConfig() {
  const apiKey = (process.env.CLOTHSY_API_KEY || "").trim();
  const baseUrl = (process.env.CLOTHSY_API_BASE_URL || DEFAULT_CLOTHSY_BASE).replace(/\/+$/, "");
  return {
    apiKey,
    baseUrl,
    mode: apiKey.length > 0 ? ("live" as const) : ("demo" as const),
  };
}

export class ClothsyApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;
  hint: string;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "ClothsyApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.hint = mapErrorHint(code, status, message);
  }
}

function mapErrorHint(code: string, status: number, message: string): string {
  switch (code) {
    case "INVALID_API_KEY":
      return "Check CLOTHSY_API_KEY in your server .env.local file.";
    case "INSUFFICIENT_CREDITS":
      return "Your Clothsy account has 0 credits left. Add credits or switch to demo preview.";
    case "CONSENT_REQUIRED":
      return "Confirm that the photo shows a consenting adult before running try-on.";
    case "IMAGE_TOO_LARGE":
      return "Image exceeds Clothsy's 4 MB limit. Our client optimizer compresses it automatically.";
    case "PERSON_PHOTO_REJECTED":
      return "Use a well-lit, front-facing photo clearly showing one adult (no minors, heavy occlusion, or cropped torso).";
    case "GARMENT_REJECTED":
      return "Use a clean product or flat-lay photo showing a single garment with minimal background clutter.";
    case "IMAGE_REJECTED":
      return "Try a clearer JPEG or PNG under 4 MB with even lighting.";
    case "RATE_LIMITED":
      return "Clothsy limits try-on starts to 12/min. Wait a few seconds and retry automatically.";
    case "MISSING_IDEMPOTENCY_KEY":
      return "Internal error: Idempotency-Key header missing. Please retry.";
    default:
      if (status === 429) {
        return "Rate limit reached (12 starts/min). Queued request will retry shortly.";
      }
      if (status >= 500) {
        return "Clothsy API returned a temporary server error. Failed try-ons are auto-refunded.";
      }
      return message || "Unable to complete the Clothsy API request.";
  }
}

// In-memory server-side cache & telemetry (survives across requests in a running Node process)
interface CachedTryOn {
  id: string;
  resultUrl: string;
  title: string;
  cachedAt: number;
  originalLatencyMs: number;
}

interface TelemetryState {
  liveStarts: number;
  completed: number;
  failedRefunded: number;
  cacheHits: number;
  totalLatencyMs: number;
  latencySamples: number;
}

interface GlobalStore {
  __drapeiq_cache?: Map<string, CachedTryOn>;
  __drapeiq_telemetry?: TelemetryState;
  __drapeiq_job_started?: Map<string, { startedAt: number; cacheKey: string; title: string }>;
}

const g = globalThis as unknown as GlobalStore;

if (!g.__drapeiq_cache) g.__drapeiq_cache = new Map();
if (!g.__drapeiq_telemetry) {
  g.__drapeiq_telemetry = {
    liveStarts: 0,
    completed: 0,
    failedRefunded: 0,
    cacheHits: 0,
    totalLatencyMs: 0,
    latencySamples: 0,
  };
}
if (!g.__drapeiq_job_started) g.__drapeiq_job_started = new Map();

export function getTryOnCache() {
  return g.__drapeiq_cache!;
}

export function getJobRegistry() {
  return g.__drapeiq_job_started!;
}

export function getTelemetry() {
  const t = g.__drapeiq_telemetry!;
  return {
    ...t,
    avgLatencyMs: t.latencySamples > 0 ? Math.round(t.totalLatencyMs / t.latencySamples) : null,
    cacheEntries: g.__drapeiq_cache!.size,
  };
}

export function recordCacheHit() {
  g.__drapeiq_telemetry!.cacheHits += 1;
}

export function recordLiveStart(jobId: string, cacheKey: string, title: string) {
  g.__drapeiq_telemetry!.liveStarts += 1;
  g.__drapeiq_job_started!.set(jobId, { startedAt: Date.now(), cacheKey, title });
}

export function recordJobOutcome(jobId: string, status: "success" | "failed", resultUrl?: string | null) {
  const meta = g.__drapeiq_job_started!.get(jobId);
  if (!meta) return null;
  g.__drapeiq_job_started!.delete(jobId);
  const latencyMs = Math.max(100, Date.now() - meta.startedAt);
  if (status === "success" && resultUrl) {
    g.__drapeiq_telemetry!.completed += 1;
    g.__drapeiq_telemetry!.totalLatencyMs += latencyMs;
    g.__drapeiq_telemetry!.latencySamples += 1;
    g.__drapeiq_cache!.set(meta.cacheKey, {
      id: jobId,
      resultUrl,
      title: meta.title,
      cachedAt: Date.now(),
      originalLatencyMs: latencyMs,
    });
  } else if (status === "failed") {
    g.__drapeiq_telemetry!.failedRefunded += 1;
  }
  return latencyMs;
}

export function computeTryOnCacheKey(personRef: string, garmentRef: string, title: string): string {
  return crypto
    .createHash("sha256")
    .update(`${personRef}::${garmentRef}::${title.trim().toLowerCase()}`)
    .digest("hex");
}

/**
 * Clothsy AI uses `title` (max 120 chars) instead of a separate `category` field
 * to guide garment placement and fit. Build a clean, descriptive title.
 */
export function buildRichGarmentTitle(input: {
  rawTitle?: string;
  category?: string;
  fit?: string;
  fabric?: string;
}): string {
  const parts = [
    input.fit?.trim(),
    input.fabric?.trim(),
    input.rawTitle?.trim() || input.category?.trim() || "Apparel garment",
  ].filter(Boolean);
  const combined = parts.join(" ").replace(/\s+/g, " ").trim();
  return combined.slice(0, 120);
}

export function makeIdempotencyKey(clientRequestId?: string): string {
  if (clientRequestId && /^[A-Za-z0-9_-]{8,128}$/.test(clientRequestId)) {
    return clientRequestId;
  }
  return `drapeiq_${crypto.randomUUID().replace(/-/g, "")}`;
}

export function isSameOriginRequest(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return true; // allow non-browser curl/health checks
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function clothsyFetchWithRetry(
  path: string,
  init: RequestInit = {},
  timeoutMs = 25000,
  maxRetries = 1
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await clothsyFetch(path, init, timeoutMs);
    const retryable = res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503;
    if (!retryable || attempt >= maxRetries) {
      return res;
    }
    const retryHeader = res.headers.get("retry-after");
    const delayMs = retryHeader
      ? Math.min(4000, Math.max(500, (Number(retryHeader) || 1) * 1000))
      : 1000 * (attempt + 1);
    await new Promise((r) => setTimeout(r, delayMs));
    attempt += 1;
  }
}

export async function clothsyFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 25000
): Promise<Response> {
  const { apiKey, baseUrl } = getClothsyConfig();
  if (!apiKey) {
    throw new ClothsyApiError(401, "INVALID_API_KEY", "CLOTHSY_API_KEY is not configured.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);

  try {
    return await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function parseClothsyError(res: Response): Promise<ClothsyApiError> {
  const retryAfterHeader = res.headers.get("retry-after");
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) || undefined : undefined;
  let code = `HTTP_${res.status}`;
  let message = res.statusText || "Request failed";
  try {
    const data = (await res.json()) as { code?: string; error?: string; message?: string };
    if (data.code) code = data.code;
    if (data.error) message = data.error;
    else if (data.message) message = data.message;
  } catch {
    // Non-JSON error body
  }
  return new ClothsyApiError(res.status, code, message, retryAfterSeconds);
}

export function isValidClothsyId(value: string): boolean {
  // Real Clothsy image IDs use signed base64url tokens (e.g. img_<payload>.<sig>)
  return (
    value.length >= 4 &&
    value.length <= 512 &&
    !value.includes("..") &&
    /^[A-Za-z0-9_.-]+$/.test(value)
  );
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.port === "" || u.port === "443");
  } catch {
    return false;
  }
}
