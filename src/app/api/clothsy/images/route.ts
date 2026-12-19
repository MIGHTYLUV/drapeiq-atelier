import { NextRequest, NextResponse } from "next/server";
import {
  clothsyFetchWithRetry,
  getClothsyConfig,
  isSameOriginRequest,
  MAX_IMAGE_BYTES,
  parseClothsyError,
} from "@/lib/clothsy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req.headers.get("origin"), req.headers.get("host"))) {
    return NextResponse.json({ error: "Cross-origin request blocked.", code: "FORBIDDEN_ORIGIN" }, { status: 403 });
  }
  const { mode } = getClothsyConfig();
  if (mode === "demo") {
    return NextResponse.json(
      {
        error: "CLOTHSY_API_KEY is not configured.",
        code: "DEMO_MODE",
        hint: "Demo Mode handles previews locally without uploading photos.",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with a 'file' field.", code: "INVALID_REQUEST" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Missing image file.", code: "MISSING_FILE" },
      { status: 400 }
    );
  }

  if (file.type !== "image/jpeg" && file.type !== "image/png") {
    return NextResponse.json(
      {
        error: "Only JPEG and PNG images are accepted by Clothsy AI.",
        code: "INVALID_MIME",
        hint: "Upload a JPEG or PNG image (our client optimizer converts other formats automatically).",
      },
      { status: 415 }
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        error: "Image exceeds 4 MB limit.",
        code: "IMAGE_TOO_LARGE",
        hint: "Compress the image under 4 MB before uploading.",
      },
      { status: 413 }
    );
  }

  const outbound = new FormData();
  outbound.append("file", file, file.name || "upload.jpg");

  try {
    const res = await clothsyFetchWithRetry("/images", { method: "POST", body: outbound }, 25000, 1);
    if (!res.ok) {
      const err = await parseClothsyError(res);
      return NextResponse.json(
        { error: err.message, code: err.code, hint: err.hint, retryAfterSeconds: err.retryAfterSeconds },
        { status: err.status }
      );
    }
    const data = (await res.json()) as { id: string; expiresAt: string };
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Upload failed.",
        code: "NETWORK_ERROR",
        hint: "Check network connectivity and retry.",
      },
      { status: 502 }
    );
  }
}
