"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bookmark,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  AlertCircle,
  Shirt,
  Trash2,
} from "lucide-react";
import {
  FIT_PREFERENCES,
  GARMENT_PRESETS,
  OCCASION_OPTIONS,
  SEASON_OPTIONS,
  type GarmentPreset,
} from "@/lib/catalog";
import { analyzeFitAndReturnRisk } from "@/lib/fit-score";
import {
  analyzeAndOptimizeImage,
  renderDemoPreviewComposite,
  type ImageQualityReport,
} from "@/lib/image-gate";
import { CompareSlider } from "./CompareSlider";
import { QualityChecklist } from "./QualityChecklist";
import { CameraModal } from "./CameraModal";
import { BagDrawer, type BagItem } from "./BagDrawer";
import { LookCompareModal } from "./LookCompareModal";

interface TelemetrySnapshot {
  liveStarts: number;
  completed: number;
  failedRefunded: number;
  cacheHits: number;
  avgLatencyMs: number | null;
  cacheEntries: number;
}

interface AccountState {
  mode: "live" | "demo";
  credits: number | null;
  scope: string | null;
  telemetry: TelemetrySnapshot;
  error?: string;
  hint?: string;
}

interface LookbookEntry {
  id: string;
  garmentName: string;
  garmentBrand: string;
  colorHex: string;
  beforeUrl: string;
  afterUrl: string;
  isLive: boolean;
  cached: boolean;
  latencyMs: number | null;
  matchScore: number;
  returnRisk: "Low" | "Moderate" | "Elevated";
  returnRiskPct: number;
  richTitle: string;
  createdAt: number;
}

interface ActiveError {
  code?: string;
  message: string;
  hint?: string;
}

const LOOKBOOK_STORAGE_KEY = "drapeiq_lookbook_v1";
const BAG_STORAGE_KEY = "drapeiq_bag_v1";
const CATEGORY_FILTERS = ["all", "outerwear", "top", "formal", "ethnic", "knitwear"] as const;

async function presetUrlToJpegFile(url: string, fileName: string): Promise<File> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load garment product photo.");
  const blob = await res.blob();
  return new File([blob], `${fileName}.jpg`, { type: blob.type || "image/jpeg" });
}

export function DrapeStudio() {
  const personInputRef = useRef<HTMLInputElement>(null);
  const garmentInputRef = useRef<HTMLInputElement>(null);

  const [account, setAccount] = useState<AccountState>({
    mode: "demo",
    credits: null,
    scope: null,
    telemetry: {
      liveStarts: 0,
      completed: 0,
      failedRefunded: 0,
      cacheHits: 0,
      avgLatencyMs: null,
      cacheEntries: 0,
    },
  });
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountInitialized, setAccountInitialized] = useState(false);

  // Person photo state & cached Clothsy imageId
  const [personReport, setPersonReport] = useState<ImageQualityReport | null>(null);
  const [personImageId, setPersonImageId] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  // Preferences for Fit & Return-Risk analyzer
  const [occasion, setOccasion] = useState<string>("Casual");
  const [season, setSeason] = useState<string>("Winter");
  const [preferredFit, setPreferredFit] = useState<(typeof FIT_PREFERENCES)[number]>("Regular");

  // Garment selection: preset or custom upload
  const [garmentMode, setGarmentMode] = useState<"preset" | "custom">("preset");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(GARMENT_PRESETS[0].id);
  const [presetImageIds, setPresetImageIds] = useState<Record<string, string>>({});

  const [customGarmentReport, setCustomGarmentReport] = useState<ImageQualityReport | null>(null);
  const [customGarmentImageId, setCustomGarmentImageId] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customFit, setCustomFit] = useState<(typeof FIT_PREFERENCES)[number]>("Regular");
  const [customFabric, setCustomFabric] = useState("Cotton");

  // Try-on execution state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<(typeof CATEGORY_FILTERS)[number]>("all");
  const [selectedSize, setSelectedSize] = useState("M");
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagNotice, setBagNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeError, setActiveError] = useState<ActiveError | null>(null);
  const [activeResult, setActiveResult] = useState<LookbookEntry | null>(null);
  const [lookbook, setLookbook] = useState<LookbookEntry[]>([]);

  const selectedPreset: GarmentPreset = useMemo(
    () => GARMENT_PRESETS.find((g) => g.id === selectedPresetId) || GARMENT_PRESETS[0],
    [selectedPresetId]
  );

  const filteredPresets = useMemo(
    () =>
      categoryFilter === "all"
        ? GARMENT_PRESETS
        : GARMENT_PRESETS.filter((g) => g.category === categoryFilter),
    [categoryFilter]
  );

  const fitAnalysis = useMemo(() => {
    const garmentForScore =
      garmentMode === "preset"
        ? selectedPreset
        : {
            category: "top" as const,
            fit: customFit,
            fabric: customFabric || "Cotton",
            colorName: "Custom",
            occasions: ["Casual", "Work", "College", "Travel"],
            seasons: ["Spring", "Summer", "Autumn", "Winter", "Monsoon"],
          };
    return analyzeFitAndReturnRisk({
      garment: garmentForScore,
      targetOccasion: occasion,
      targetSeason: season,
      preferredFit,
      qualityScore: personReport?.score ?? 75,
    });
  }, [garmentMode, selectedPreset, customFit, customFabric, occasion, season, preferredFit, personReport]);

  async function refreshAccount() {
    setAccountLoading(true);
    try {
      const res = await fetch("/api/clothsy/account", { cache: "no-store" });
      const data = (await res.json()) as AccountState;
      setAccount(data);
    } catch {
      // keep previous state
    } finally {
      setAccountLoading(false);
      setAccountInitialized(true);
    }
  }

  useEffect(() => {
    refreshAccount();
    try {
      const savedBag = localStorage.getItem(BAG_STORAGE_KEY);
      if (savedBag) setBag(JSON.parse(savedBag) as BagItem[]);
      const savedLooks = localStorage.getItem(LOOKBOOK_STORAGE_KEY);
      if (savedLooks) {
        const parsed = JSON.parse(savedLooks) as LookbookEntry[];
        const fresh = parsed.filter(
          (l) =>
            Date.now() - l.createdAt < 20 * 60 * 60 * 1000 &&
            l.afterUrl.startsWith("https://")
        );
        setLookbook(fresh);
      }
    } catch {
      // Ignore corrupt localStorage entries
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // Ignore storage quota errors
    }
  }, [bag]);

  useEffect(() => {
    try {
      const persistable = lookbook
        .filter((l) => l.afterUrl.startsWith("https://"))
        .map((l) => ({ ...l, beforeUrl: l.beforeUrl.startsWith("https://") ? l.beforeUrl : "/samples/demo-model.jpg" }));
      localStorage.setItem(LOOKBOOK_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [lookbook]);

  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [running]);

  async function handlePersonUpload(file: File | undefined) {
    if (!file) return;
    setActiveError(null);
    try {
      const report = await analyzeAndOptimizeImage(file, "person");
      setPersonReport(report);
      setPersonImageId(null); // reset cached upload ID for new photo
    } catch (err) {
      setActiveError({
        message: err instanceof Error ? err.message : "Could not analyze photo.",
        hint: "Upload a valid JPEG or PNG photo.",
      });
    }
  }

  async function handleLoadSampleModel() {
    setActiveError(null);
    try {
      const file = await presetUrlToJpegFile("/samples/demo-model.jpg", "sample-adult-model");
      await handlePersonUpload(file);
    } catch (err) {
      setActiveError({
        message: err instanceof Error ? err.message : "Could not load sample model photo.",
      });
    }
  }

  async function handleCustomGarmentUpload(file: File | undefined) {
    if (!file) return;
    setActiveError(null);
    try {
      const report = await analyzeAndOptimizeImage(file, "garment");
      setCustomGarmentReport(report);
      setCustomGarmentImageId(null);
      if (!customTitle) {
        setCustomTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 60));
      }
    } catch (err) {
      setActiveError({
        message: err instanceof Error ? err.message : "Could not analyze garment image.",
      });
    }
  }

  async function uploadImageToClothsy(file: File): Promise<string> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/clothsy/images", { method: "POST", body: fd });
    const data = (await res.json()) as { id?: string; error?: string; code?: string; hint?: string };
    if (!res.ok || !data.id) {
      throw Object.assign(new Error(data.error || "Image upload failed."), {
        code: data.code,
        hint: data.hint,
      });
    }
    return data.id;
  }

  async function handleGenerateTryOn() {
    setActiveError(null);

    if (!personReport) {
      setActiveError({
        message: "Upload a photo of yourself first.",
        hint: "Use a well-lit front-facing portrait photo of one adult.",
      });
      return;
    }

    if (!consent) {
      setActiveError({
        code: "CONSENT_REQUIRED",
        message: "Please confirm the adult consent checkbox before generating a try-on.",
        hint: "Clothsy AI requires explicit confirmation that the photo shows a consenting adult.",
      });
      return;
    }

    if (garmentMode === "custom" && !customGarmentReport) {
      setActiveError({
        message: "Upload a garment image or switch to the Curated Wardrobe.",
      });
      return;
    }

    const garmentName =
      garmentMode === "preset" ? selectedPreset.name : customTitle.trim() || "Custom garment";
    const garmentBrand = garmentMode === "preset" ? selectedPreset.brand : "Uploaded item";
    const garmentFit = garmentMode === "preset" ? selectedPreset.fit : customFit;
    const garmentFabric = garmentMode === "preset" ? selectedPreset.fabric : customFabric;
    const garmentColorHex = garmentMode === "preset" ? selectedPreset.colorHex : "#3a4a58";
    const richTitle = `${garmentFit} ${garmentFabric} ${garmentName}`.replace(/\s+/g, " ").trim().slice(0, 120);

    setRunning(true);
    setElapsedSec(0);

    try {
      // Demo Mode path: local composite so UI can be evaluated without spending live credits
      if (account.mode === "demo") {
        setPhaseLabel("Generating local demo preview (no API credits spent)...");
        await new Promise((r) => setTimeout(r, 900));
        const compositeUrl = await renderDemoPreviewComposite({
          personUrl: personReport.previewUrl,
          garmentColorHex,
          garmentTitle: garmentName,
        });
        const entry: LookbookEntry = {
          id: `demo_${Date.now()}`,
          garmentName,
          garmentBrand,
          colorHex: garmentColorHex,
          beforeUrl: personReport.previewUrl,
          afterUrl: compositeUrl,
          isLive: false,
          cached: false,
          latencyMs: 900,
          matchScore: fitAnalysis.matchScore,
          returnRisk: fitAnalysis.returnRisk,
          returnRiskPct: fitAnalysis.returnRiskPct,
          richTitle,
          createdAt: Date.now(),
        };
        setActiveResult(entry);
        setLookbook((prev) => [entry, ...prev].slice(0, 12));
        return;
      }

      // LIVE Clothsy AI path (server-side proxy, ID reuse, SHA-256 cache, async polling)
      let pId = personImageId;
      if (!pId) {
        setPhaseLabel("Uploading person photo once (free, cached for reuse)...");
        pId = await uploadImageToClothsy(personReport.optimizedFile);
        setPersonImageId(pId);
      }

      let gId: string | null = null;
      if (garmentMode === "preset") {
        gId = presetImageIds[selectedPreset.id] || null;
        if (!gId) {
          setPhaseLabel("Uploading garment product photo (free, cached)...");
          const garmentFile = await presetUrlToJpegFile(selectedPreset.imagePath, selectedPreset.id);
          gId = await uploadImageToClothsy(garmentFile);
          setPresetImageIds((prev) => ({ ...prev, [selectedPreset.id]: gId! }));
        }
      } else {
        gId = customGarmentImageId;
        if (!gId && customGarmentReport) {
          setPhaseLabel("Uploading garment photo (free)...");
          gId = await uploadImageToClothsy(customGarmentReport.optimizedFile);
          setCustomGarmentImageId(gId);
        }
      }

      setPhaseLabel("Submitting async Clothsy AI try-on job...");
      const requestId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? `drapeiq_${crypto.randomUUID().replace(/-/g, "")}`
          : undefined;
      const startRes = await fetch("/api/clothsy/tryons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImageId: pId,
          garmentImageId: gId,
          productId: garmentMode === "preset" ? selectedPreset.id : undefined,
          requestId,
          title: garmentName,
          fit: garmentFit,
          fabric: garmentFabric,
          consent: true,
        }),
      });
      const startData = (await startRes.json()) as {
        id?: string;
        status?: string;
        resultUrl?: string;
        cached?: boolean;
        latencyMs?: number;
        error?: string;
        code?: string;
        hint?: string;
        retryAfterSeconds?: number;
      };

      if (!startRes.ok) {
        throw Object.assign(new Error(startData.error || "Could not start try-on."), {
          code: startData.code,
          hint: startData.hint,
        });
      }

      // Instant SHA-256 server cache hit!
      if (startData.status === "success" && startData.resultUrl) {
        const entry: LookbookEntry = {
          id: startData.id || `cache_${Date.now()}`,
          garmentName,
          garmentBrand,
          colorHex: garmentColorHex,
          beforeUrl: personReport.previewUrl,
          afterUrl: startData.resultUrl,
          isLive: true,
          cached: Boolean(startData.cached),
          latencyMs: startData.latencyMs ?? 1,
          matchScore: fitAnalysis.matchScore,
          returnRisk: fitAnalysis.returnRisk,
          returnRiskPct: fitAnalysis.returnRiskPct,
          richTitle,
          createdAt: Date.now(),
        };
        setActiveResult(entry);
        setLookbook((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 12));
        refreshAccount();
        return;
      }

      // Poll GET /api/clothsy/tryons/{id} every 2.5 seconds (max ~75s)
      const jobId = startData.id!;
      setPhaseLabel("Rendering try-on via Clothsy AI (polling every 2.5s)...");
      let finalResult: { status: string; resultUrl: string | null; message?: string | null; latencyMs?: number | null } | null = null;
      const maxAttempts = 32;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        await new Promise((r) => setTimeout(r, 2500));
        const pollRes = await fetch(`/api/clothsy/tryons/${encodeURIComponent(jobId)}`, { cache: "no-store" });
        const pollData = (await pollRes.json()) as {
          status?: string;
          resultUrl?: string | null;
          message?: string | null;
          latencyMs?: number | null;
          error?: string;
          code?: string;
          hint?: string;
        };
        if (!pollRes.ok) {
          throw Object.assign(new Error(pollData.error || "Polling failed."), {
            code: pollData.code,
            hint: pollData.hint,
          });
        }
        if (pollData.status === "success" && pollData.resultUrl) {
          finalResult = {
            status: "success",
            resultUrl: pollData.resultUrl,
            latencyMs: pollData.latencyMs,
          };
          break;
        }
        if (pollData.status === "failed") {
          throw Object.assign(new Error(pollData.message || "Clothsy AI try-on failed (credit auto-refunded)."), {
            code: "TRYON_FAILED",
            hint: "Your 1 credit was automatically refunded by Clothsy AI. Try a clearer front-facing photo.",
          });
        }
        setPhaseLabel(`Rendering try-on via Clothsy AI (check ${attempt}/${maxAttempts})...`);
      }

      if (!finalResult || !finalResult.resultUrl) {
        throw new Error("Timed out waiting for Clothsy AI try-on result. Please check again shortly.");
      }

      const entry: LookbookEntry = {
        id: jobId,
        garmentName,
        garmentBrand,
        colorHex: garmentColorHex,
        beforeUrl: personReport.previewUrl,
        afterUrl: finalResult.resultUrl,
        isLive: true,
        cached: false,
        latencyMs: finalResult.latencyMs ?? elapsedSec * 1000,
        matchScore: fitAnalysis.matchScore,
        returnRisk: fitAnalysis.returnRisk,
        returnRiskPct: fitAnalysis.returnRiskPct,
        richTitle,
        createdAt: Date.now(),
      };
      setActiveResult(entry);
      setLookbook((prev) => [entry, ...prev].slice(0, 12));
      refreshAccount();
    } catch (err) {
      const e = err as Error & { code?: string; hint?: string };
      setActiveError({
        code: e.code,
        message: e.message || "Unexpected error.",
        hint: e.hint,
      });
      if (account.mode === "live") refreshAccount();
    } finally {
      setRunning(false);
      setPhaseLabel("");
    }
  }

  async function handleExportLookCard() {
    if (!activeResult) return;
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("CORS prevented direct canvas export for this remote URL."));
        img.src = src;
      });
    try {
      const [beforeImg, afterImg] = await Promise.all([
        loadImg(activeResult.beforeUrl),
        loadImg(activeResult.afterUrl),
      ]);
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 840;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#f8f6f2";
      ctx.fillRect(0, 0, 1200, 840);
      ctx.fillStyle = "#141413";
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(`DrapeIQ · ${activeResult.garmentName}`, 48, 58);
      ctx.fillStyle = "#5c5851";
      ctx.font = "500 16px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Match ${activeResult.matchScore}/100 · Return Risk: ${activeResult.returnRisk} (${activeResult.returnRiskPct}%)`,
        48,
        88
      );

      ctx.drawImage(beforeImg, 48, 120, 520, 640);
      ctx.drawImage(afterImg, 632, 120, 520, 640);

      ctx.fillStyle = "#5c5851";
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        activeResult.isLive
          ? "AI-Generated Preview · Powered by Clothsy AI"
          : "Local Demo Preview · Set CLOTHSY_API_KEY for live try-on",
        48,
        804
      );

      const link = document.createElement("a");
      link.download = `drapeiq-${activeResult.garmentName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      window.open(activeResult.afterUrl, "_blank", "noopener,noreferrer");
    }
  }

  function handleAddToBag() {
    if (!activeResult) return;
    const price = garmentMode === "preset" ? selectedPreset.priceUsd : 0;
    const item: BagItem = {
      id: `${activeResult.id}-${selectedSize}`,
      garmentName: activeResult.garmentName,
      size: selectedSize,
      priceUsd: price,
      matchScore: activeResult.matchScore,
      returnRiskPct: activeResult.returnRiskPct,
    };
    setBag((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      return exists ? prev : [item, ...prev];
    });
    setBagNotice(`Added ${activeResult.garmentName} (${selectedSize}) to bag.`);
    window.setTimeout(() => setBagNotice(null), 2600);
  }

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#141311]">
      {/* Top Studio Header & Telemetry HUD */}
      <header className="sticky top-0 z-20 border-b border-[#e1dacd] bg-[#f7f4ee]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#174034] font-display text-xl italic text-white">
              D
            </div>
            <div>
              <h1 className="font-display text-2xl leading-none tracking-[-0.01em] text-[#141311]">
                DrapeIQ <span className="italic text-[#174034]">Atelier</span>
              </h1>
              <p className="mt-0.5 text-[11px] text-[#5b564e]">
                EXIF-safe photo gate · Clothsy AI async engine · Return-risk commerce
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                !accountInitialized
                  ? "border-[#e1dacd] bg-[#efeae0] text-[#5b564e]"
                  : account.mode === "live"
                  ? "border-[#cce3d8] bg-[#e7f2ed] text-[#1c4d3e]"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  !accountInitialized
                    ? "bg-[#9c9487] animate-pulse"
                    : account.mode === "live"
                    ? "bg-[#1c4d3e]"
                    : "bg-amber-500"
                }`}
              />
              {!accountInitialized
                ? "CONNECTING..."
                : account.mode === "live"
                ? "LIVE · Clothsy AI"
                : "DEMO MODE"}
            </span>

            {account.mode === "live" && (
              <span className="inline-flex items-center gap-1 rounded-full studio-pill px-2.5 py-1 font-medium">
                Credits: {account.credits !== null ? account.credits : "—"}
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-full studio-pill px-2.5 py-1 text-[#5c5851]">
              <Activity className="h-3.5 w-3.5" />
              Avg:{" "}
              {account.telemetry.avgLatencyMs !== null
                ? `${(account.telemetry.avgLatencyMs / 1000).toFixed(1)}s`
                : "—"}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full studio-pill px-2.5 py-1 text-[#5b564e]">
              Cache hits: {account.telemetry.cacheHits}
            </span>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[#e1dacd] bg-white px-2.5 py-1 font-medium text-[#141311] hover:border-[#174034] hover:bg-[#e6f0ec]/40 transition"
              title="Open Atelier Bag"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#174034]" />
              Bag: {bag.length}
            </button>

            <button
              type="button"
              onClick={refreshAccount}
              className="inline-flex items-center gap-1 rounded-full border border-[#e4dfd7] bg-white px-2.5 py-1 font-medium text-[#141413] hover:bg-[#f1ede6] transition"
              title="Refresh Clothsy credits and telemetry"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${accountLoading ? "animate-spin" : ""}`} />
              Sync
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {accountInitialized && account.mode === "demo" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold">Demo Mode active:</span> Add{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">CLOTHSY_API_KEY</code> to{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.local</code> to switch seamlessly to live Clothsy AI try-ons. Demo Mode lets you test the photo quality gate, compare curtain, return-risk scoring, and lookbook at 0 credit cost.
            </div>
          </div>
        )}

        {account.error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">API Sync Notice:</span> {account.error}{" "}
              {account.hint && <span className="text-red-700">{account.hint}</span>}
            </div>
          </div>
        )}

        {/* 3-Column Studio Grid */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Column 1: Shopper Photo + Pre-Flight Quality Gate */}
          <section className="studio-card p-5 lg:col-span-3 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">1. Shopper Photo</h2>
              {personImageId && (
                <span className="rounded-full bg-[#e7f2ed] px-2 py-0.5 text-[10px] font-medium text-[#1c4d3e]">
                  ID cached
                </span>
              )}
            </div>

            <input
              ref={personInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePersonUpload(e.target.files?.[0])}
            />

            <button
              type="button"
              onClick={() => personInputRef.current?.click()}
              className="group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#c9c1b4] bg-[#faf8f4] p-4 text-center hover:border-[#1c4d3e] hover:bg-[#f1ede6]/60 transition"
            >
              {personReport ? (
                <div className="w-full space-y-2">
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#e4dfd7]">
                    <img
                      src={personReport.previewUrl}
                      alt="Uploaded shopper photo"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] font-medium text-[#5c5851] group-hover:text-[#1c4d3e]">
                    Click to replace photo
                  </p>
                </div>
              ) : (
                <div className="py-8 space-y-2">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#e4dfd7] text-[#1c4d3e]">
                    <Upload className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium text-[#141413]">Upload adult photo</p>
                  <p className="text-[11px] text-[#5c5851]">
                    Auto-optimized under 4 MB · Front-facing, good light
                  </p>
                </div>
              )}
            </button>

            {personReport && <QualityChecklist report={personReport} />}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e1dacd] bg-white px-2.5 py-2 text-[11px] font-medium text-[#141311] hover:border-[#174034] hover:bg-[#e6f0ec]/40 transition"
              >
                <Camera className="h-3.5 w-3.5 text-[#174034]" />
                Mirror Cam
              </button>
              <button
                type="button"
                onClick={handleLoadSampleModel}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e1dacd] bg-[#faf8f4] px-2.5 py-2 text-[11px] font-medium text-[#174034] hover:border-[#174034] hover:bg-[#e6f0ec]/50 transition"
                title="Loads a fictional AI-generated adult studio model (consent-safe)"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Sample Model
              </button>
            </div>

            {/* Adult Consent Gate (Mandatory Clothsy compliance) */}
            <label className="flex items-start gap-2.5 rounded-xl border border-[#e1dacd] bg-[#faf8f4] p-3 text-[11px] leading-snug cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#c9c1b4] accent-[#174034]"
              />
              <span className="text-[#4a4640]">
                <strong className="font-semibold text-[#141311]">18+ Consent:</strong> My photo (or consenting adult&apos;s, no minors). I agree to AI try-on processing; EXIF/GPS is stripped locally and API uploads are deleted by Clothsy within 35 days.
              </span>
            </label>

            {/* Context Preferences */}
            <div className="space-y-2.5 pt-2 border-t border-[#e4dfd7]">
              <h3 className="text-xs font-semibold text-[#141413]">Styling Context</h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-[#5c5851] mb-1">Occasion</label>
                  <select
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    className="w-full rounded-lg border border-[#e4dfd7] bg-white px-2 py-1.5 text-xs focus:border-[#1c4d3e] focus:outline-none"
                  >
                    {OCCASION_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-[#5c5851] mb-1">Season</label>
                  <select
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    className="w-full rounded-lg border border-[#e4dfd7] bg-white px-2 py-1.5 text-xs focus:border-[#1c4d3e] focus:outline-none"
                  >
                    {SEASON_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-medium text-[#5c5851] mb-1">Preferred Fit</label>
                <div className="grid grid-cols-4 gap-1">
                  {FIT_PREFERENCES.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setPreferredFit(f)}
                      className={`rounded-md border px-1.5 py-1 text-[11px] font-medium transition ${
                        preferredFit === f
                          ? "border-[#1c4d3e] bg-[#1c4d3e] text-white"
                          : "border-[#e4dfd7] bg-white text-[#5c5851] hover:text-[#141413]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Column 2: Compare Studio Stage */}
          <section className="studio-card p-5 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">2. Try-On Stage</h2>
              {activeResult && (
                <button
                  type="button"
                  onClick={handleExportLookCard}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f1ede6] transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Look Card
                </button>
              )}
            </div>

            {activeError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{activeError.message}</span>
                  {activeError.code && (
                    <span className="ml-auto rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px]">
                      {activeError.code}
                    </span>
                  )}
                </div>
                {activeError.hint && <p className="text-red-700 pl-5">{activeError.hint}</p>}
              </div>
            )}

            {running ? (
              <div className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-xl border border-[#e4dfd7] bg-[#faf8f4] px-6 text-center space-y-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#1c4d3e]" />
                <p className="text-sm font-medium text-[#141413]">{phaseLabel}</p>
                <div className="inline-flex items-center gap-1.5 rounded-full studio-pill px-3 py-1 text-xs text-[#5c5851]">
                  <Clock className="h-3.5 w-3.5" />
                  Elapsed: {elapsedSec}s
                </div>
                <p className="max-w-xs text-[11px] text-[#5c5851]">
                  Uses async Clothsy AI job polling with <code className="font-mono">Idempotency-Key</code>. Failed try-ons are auto-refunded.
                </p>
              </div>
            ) : activeResult ? (
              <CompareSlider
                beforeUrl={activeResult.beforeUrl}
                afterUrl={activeResult.afterUrl}
                garmentLabel={activeResult.garmentName}
                isLiveResult={activeResult.isLive}
                cached={activeResult.cached}
                latencyMs={activeResult.latencyMs}
              />
            ) : (
              <div className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#c9c1b4] bg-[#faf8f4] px-6 text-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e7f2ed] text-[#1c4d3e]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#141413]">Ready for your first try-on</p>
                  <p className="max-w-xs text-xs text-[#5c5851]">
                    Upload an adult photo on the left, confirm consent, choose a garment on the right, and click Run Virtual Try-On.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateTryOn}
              disabled={running}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#174034] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0f2f26] disabled:opacity-60 transition shadow-sm"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {!accountInitialized || account.mode === "live"
                    ? "Run Virtual Try-On (Clothsy AI)"
                    : "Run Demo Try-On Preview"}
                </>
              )}
            </button>

            {/* Instant Commerce Action right beside the try-on result */}
            {activeResult && (
              <div className="rounded-xl border border-[#e1dacd] bg-[#faf8f4] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141311]">Select size &amp; decide now</span>
                  <div className="flex flex-wrap gap-1">
                    {(garmentMode === "preset" ? selectedPreset.sizes : ["S", "M", "L", "XL"]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                          selectedSize === sz
                            ? "border-[#174034] bg-[#174034] text-white"
                            : "border-[#e1dacd] bg-white text-[#5b564e] hover:text-[#141311]"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddToBag}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#174034] bg-white px-3 py-2 text-xs font-semibold text-[#174034] hover:bg-[#e6f0ec] transition"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Add {selectedSize} to Bag
                  {garmentMode === "preset" ? ` · $${selectedPreset.priceUsd}` : ""}
                </button>
                {bagNotice && (
                  <p className="text-center text-[11px] font-medium text-[#174034]">{bagNotice}</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5c5851]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1c4d3e]" />
                API key stays server-side
              </span>
              <span>Result URLs &amp; uploads expire automatically</span>
            </div>
          </section>

          {/* Column 3: Wardrobe + Fit & Return-Risk Intelligence */}
          <section className="studio-card p-5 lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">3. Garment &amp; Fit Intel</h2>
              <div className="inline-flex rounded-lg border border-[#e4dfd7] bg-[#f1ede6] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setGarmentMode("preset")}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    garmentMode === "preset" ? "bg-white text-[#141413] shadow-xs" : "text-[#5c5851]"
                  }`}
                >
                  Wardrobe
                </button>
                <button
                  type="button"
                  onClick={() => setGarmentMode("custom")}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    garmentMode === "custom" ? "bg-white text-[#141413] shadow-xs" : "text-[#5c5851]"
                  }`}
                >
                  Upload Own
                </button>
              </div>
            </div>

            {garmentMode === "preset" ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1">
                  {CATEGORY_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize transition ${
                        categoryFilter === cat
                          ? "border-[#174034] bg-[#174034] text-white"
                          : "border-[#e1dacd] bg-[#faf8f4] text-[#5b564e] hover:text-[#141311]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredPresets.map((g) => {
                  const active = g.id === selectedPresetId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedPresetId(g.id)}
                      className={`group rounded-xl border p-2 text-left transition ${
                        active
                          ? "border-[#1c4d3e] bg-[#e7f2ed]/45 ring-1 ring-[#1c4d3e]"
                          : "border-[#e4dfd7] bg-white hover:border-[#b9b0a1]"
                      }`}
                    >
                      <div className="relative aspect-[5/6] w-full overflow-hidden rounded-lg bg-[#f2f0eb]">
                        <img src={g.imagePath} alt={g.name} className="h-full w-full object-cover" />
                        {presetImageIds[g.id] && (
                          <span className="absolute top-1.5 right-1.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[9px] font-semibold text-[#1c4d3e]">
                            Cached
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-[11px] font-semibold text-[#141413]">{g.name}</p>
                      <div className="flex items-center justify-between text-[10px] text-[#5c5851]">
                        <span>{g.fit}</span>
                        <span>${g.priceUsd}</span>
                      </div>
                    </button>
                  );
                })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={garmentInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleCustomGarmentUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => garmentInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#c9c1b4] bg-[#faf8f4] p-4 text-center hover:border-[#1c4d3e] transition"
                >
                  {customGarmentReport ? (
                    <div className="w-full space-y-2">
                      <img
                        src={customGarmentReport.previewUrl}
                        alt="Uploaded garment"
                        className="mx-auto max-h-48 rounded-lg border border-[#e4dfd7] object-contain"
                      />
                      <span className="text-[11px] text-[#5c5851]">Click to replace garment</span>
                    </div>
                  ) : (
                    <div className="py-6 space-y-1.5">
                      <Shirt className="mx-auto h-6 w-6 text-[#1c4d3e]" />
                      <p className="text-xs font-medium">Upload product / flat-lay photo</p>
                      <p className="text-[11px] text-[#5c5851]">Clean background gives highest accuracy</p>
                    </div>
                  )}
                </button>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[10px] font-medium text-[#5c5851] mb-1">
                      Garment Title (guides Clothsy AI placement)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="e.g., Cropped olive utility jacket"
                      className="w-full rounded-lg border border-[#e4dfd7] bg-white px-2.5 py-1.5 text-xs focus:border-[#1c4d3e] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-[#5c5851] mb-1">Cut / Fit</label>
                      <select
                        value={customFit}
                        onChange={(e) => setCustomFit(e.target.value as (typeof FIT_PREFERENCES)[number])}
                        className="w-full rounded-lg border border-[#e4dfd7] bg-white px-2 py-1.5 text-xs focus:border-[#1c4d3e] focus:outline-none"
                      >
                        {FIT_PREFERENCES.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-[#5c5851] mb-1">Fabric</label>
                      <input
                        type="text"
                        value={customFabric}
                        onChange={(e) => setCustomFabric(e.target.value)}
                        placeholder="Cotton, Linen, Denim..."
                        className="w-full rounded-lg border border-[#e4dfd7] bg-white px-2 py-1.5 text-xs focus:border-[#1c4d3e] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
                {customGarmentReport && <QualityChecklist report={customGarmentReport} />}
              </div>
            )}

            {/* Fit & Return-Risk Intelligence Card */}
            <div className="rounded-xl border border-[#e4dfd7] bg-[#faf8f4] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141413]">Fit &amp; Return-Risk Score</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    fitAnalysis.returnRisk === "Low"
                      ? "bg-[#e7f2ed] text-[#1c4d3e]"
                      : fitAnalysis.returnRisk === "Moderate"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {fitAnalysis.returnRisk} risk ({fitAnalysis.returnRiskPct}%)
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#5c5851]">Style &amp; context match</span>
                  <span className="font-semibold text-[#141413]">{fitAnalysis.matchScore}/100</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#e4dfd7]">
                  <div
                    className="h-full rounded-full bg-[#1c4d3e] transition-all"
                    style={{ width: `${fitAnalysis.matchScore}%` }}
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#141413]">
                <strong>Size tip:</strong> {fitAnalysis.sizeAdvice}
              </p>

              <ul className="space-y-1">
                {fitAnalysis.reasons.slice(0, 3).map((r) => (
                  <li key={r} className="flex items-start gap-1.5 text-[11px] text-[#5c5851]">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#1c4d3e]" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>

              <p className="text-[10px] text-[#5c5851] pt-1 border-t border-[#e4dfd7]">
                Care: {fitAnalysis.careNote}
              </p>
            </div>
          </section>
        </div>

        {/* Lookbook / Batch Compare Strip */}
        <section className="studio-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-[#1c4d3e]" />
              <h2 className="text-sm font-semibold">Saved Lookbook ({lookbook.length})</h2>
            </div>
            <div className="flex items-center gap-2">
              {lookbook.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#174034] bg-[#e6f0ec] px-2.5 py-1 text-xs font-medium text-[#174034] hover:bg-[#d6e8e0] transition"
                >
                  Compare Top 2
                </button>
              )}
              {lookbook.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLookbook([])}
                  className="inline-flex items-center gap-1 text-xs text-[#5c5851] hover:text-red-700 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {lookbook.length === 0 ? (
            <p className="text-xs text-[#5c5851] py-3">
              Every try-on you run appears here so you can compare outfits side-by-side before buying. Re-running the same pair hits the server cache in ~1 ms at 0 credits.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {lookbook.map((item) => {
                const selected = activeResult?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveResult(item)}
                    className={`group rounded-xl border p-2 text-left transition ${
                      selected
                        ? "border-[#1c4d3e] bg-[#e7f2ed]/40"
                        : "border-[#e4dfd7] bg-white hover:border-[#b9b0a1]"
                    }`}
                  >
                    <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#ede9e2]">
                      <img src={item.afterUrl} alt={item.garmentName} className="h-full w-full object-cover" />
                      <span className="absolute top-1.5 left-1.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[9px] font-medium text-white">
                        {item.cached ? "Cache" : item.isLive ? "AI" : "Demo"}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-semibold">{item.garmentName}</p>
                    <div className="flex items-center justify-between text-[10px] text-[#5c5851]">
                      <span>{item.matchScore}/100</span>
                      <span>{item.returnRisk} risk</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => handlePersonUpload(file)}
      />

      <BagDrawer
        open={bagOpen}
        items={bag}
        onClose={() => setBagOpen(false)}
        onRemove={(id) => setBag((prev) => prev.filter((item) => item.id !== id))}
        onClear={() => setBag([])}
      />

      <LookCompareModal
        open={compareOpen}
        looks={lookbook.slice(0, 2)}
        onClose={() => setCompareOpen(false)}
        onSelectWinner={(look) => {
          const match = lookbook.find((item) => item.id === look.id);
          if (match) setActiveResult(match);
        }}
      />
    </div>
  );
}
