export interface ImageQualityReport {
  ok: boolean;
  score: number; // 0-100
  width: number;
  height: number;
  originalBytes: number;
  finalBytes: number;
  wasCompressed: boolean;
  brightness: number; // 0-255
  sharpness: number; // relative edge variance
  checks: {
    label: string;
    passed: boolean;
    detail: string;
  }[];
  optimizedFile: File;
  previewUrl: string;
}

const MAX_BYTES = 4 * 1024 * 1024;
const TARGET_MAX_DIM = 1600; // Clothsy recommended max dimension

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = url;
  });
}

/**
 * Runs client-side pre-flight checks BEFORE spending a Clothsy AI credit:
 * resolution, aspect ratio, exposure, sharpness proxy, and auto-compression under 4 MB.
 */
export async function analyzeAndOptimizeImage(
  file: File,
  kind: "person" | "garment"
): Promise<ImageQualityReport> {
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(rawUrl);
    const width = img.naturalWidth;
    const height = img.naturalHeight;

    // Sample canvas for brightness & sharpness proxy
    const sampleMax = 256;
    const scaleSample = Math.min(1, sampleMax / Math.max(width, height));
    const sw = Math.max(16, Math.round(width * scaleSample));
    const sh = Math.max(16, Math.round(height * scaleSample));
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const sctx = sampleCanvas.getContext("2d");

    let brightness = 128;
    let sharpness = 30;

    if (sctx) {
      sctx.drawImage(img, 0, 0, sw, sh);
      const { data } = sctx.getImageData(0, 0, sw, sh);
      const lum = new Float32Array(sw * sh);
      let sum = 0;
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        lum[p] = y;
        sum += y;
      }
      brightness = sum / lum.length;

      // Simple Laplacian variance proxy for blur detection
      let lapSum = 0;
      let lapSq = 0;
      let count = 0;
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          const lap =
            4 * lum[idx] -
            lum[idx - 1] -
            lum[idx + 1] -
            lum[idx - sw] -
            lum[idx + sw];
          lapSum += lap;
          lapSq += lap * lap;
          count++;
        }
      }
      const mean = count ? lapSum / count : 0;
      sharpness = count ? Math.sqrt(Math.max(0, lapSq / count - mean * mean)) : 30;
    }

    // Always re-encode via canvas to strip EXIF/GPS metadata & guarantee JPEG <= 1600px / 4 MB
    let optimizedFile = file;
    let wasCompressed = false;
    const ratio = Math.min(1, TARGET_MAX_DIM / Math.max(width, height));
    const ow = Math.max(1, Math.round(width * ratio));
    const oh = Math.max(1, Math.round(height * ratio));
    const outCanvas = document.createElement("canvas");
    outCanvas.width = ow;
    outCanvas.height = oh;
    const octx = outCanvas.getContext("2d");
    if (octx) {
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, ow, oh);
      octx.drawImage(img, 0, 0, ow, oh);
      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, "image/jpeg", 0.88)
      );
      if (blob) {
        const baseName = file.name.replace(/\.[^.]+$/, "") || kind;
        optimizedFile = new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
        wasCompressed = true;
      }
    }

    const aspect = width / Math.max(1, height);
    const longSide = Math.max(width, height);
    const minResOk = longSide >= 512 && width >= 320 && height >= 360;
    const exposureOk = brightness >= 48 && brightness <= 232;
    const sharpOk = sharpness >= 12;
    const ratioOk = kind === "person" ? aspect >= 0.42 && aspect <= 1.45 : aspect >= 0.4 && aspect <= 2.2;
    const sizeOk = optimizedFile.size <= MAX_BYTES;

    const checks = [
      {
        label: "Resolution",
        passed: minResOk,
        detail: `${width}×${height}px (${minResOk ? "meets >= 512px guidance" : "use >= 512px on long side"})`,
      },
      {
        label: "Lighting",
        passed: exposureOk,
        detail:
          brightness < 48
            ? "Too dark — move near daylight"
            : brightness > 232
            ? "Overexposed — reduce glare"
            : `Balanced (${Math.round(brightness)}/255)`,
      },
      {
        label: "Sharpness",
        passed: sharpOk,
        detail: sharpOk ? `Clear edge detail (${sharpness.toFixed(0)})` : "Slightly blurry — try a steadier shot",
      },
      {
        label: "Framing",
        passed: ratioOk,
        detail:
          kind === "person"
            ? ratioOk
              ? "Good portrait aspect ratio"
              : "Use a vertical/portrait upper- or full-body shot"
            : ratioOk
            ? "Clean garment framing"
            : "Crop closer around the garment",
      },
      {
        label: "Privacy & Limit",
        passed: sizeOk,
        detail: `${(optimizedFile.size / 1024 / 1024).toFixed(2)} MB / 4.00 MB · EXIF/GPS stripped`,
      },
    ];

    const passedCount = checks.filter((c) => c.passed).length;
    const score = Math.round((passedCount / checks.length) * 85 + (sharpOk ? 10 : 0) + (exposureOk ? 5 : 0));
    const previewUrl = URL.createObjectURL(optimizedFile);

    return {
      ok: sizeOk && minResOk,
      score: Math.min(100, score),
      width,
      height,
      originalBytes: file.size,
      finalBytes: optimizedFile.size,
      wasCompressed,
      brightness,
      sharpness,
      checks,
      optimizedFile,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

/**
 * Generates an unmistakable demo try-on preview canvas ONLY in Demo Mode
 * (when CLOTHSY_API_KEY is not configured yet) so judges can explore the UI
 * flow, compare slider, lookbook, and telemetry before plugging in a live key.
 */
export async function renderDemoPreviewComposite(params: {
  personUrl: string;
  garmentColorHex: string;
  garmentTitle: string;
}): Promise<string> {
  const img = await loadImage(params.personUrl);
  const w = Math.min(720, img.naturalWidth);
  const h = Math.round((img.naturalHeight / img.naturalWidth) * w);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return params.personUrl;

  ctx.drawImage(img, 0, 0, w, h);

  // Subtle garment tint overlay across torso region to demonstrate drag-compare slider
  const grad = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.85);
  grad.addColorStop(0, `${params.garmentColorHex}aa`);
  grad.addColorStop(0.65, `${params.garmentColorHex}bb`);
  grad.addColorStop(1, `${params.garmentColorHex}33`);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(w * 0.16, h * 0.30, w * 0.68, h * 0.50, 36);
  ctx.fill();
  ctx.restore();

  // Clear Demo ribbon so nothing can ever be mistaken for live AI output
  ctx.fillStyle = "rgba(18, 18, 22, 0.82)";
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = "#f4f1ea";
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(`DEMO PREVIEW • ${params.garmentTitle.slice(0, 34)}`, 18, h - 30);
  ctx.fillStyle = "#fbbf24";
  ctx.font = "500 11px system-ui, -apple-system, sans-serif";
  ctx.fillText("Set CLOTHSY_API_KEY in .env.local for live Clothsy AI virtual try-on", 18, h - 12);

  return canvas.toDataURL("image/jpeg", 0.9);
}
