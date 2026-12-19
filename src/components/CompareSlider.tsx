"use client";

import { useState } from "react";
import { Columns2, MoveHorizontal, Sparkles } from "lucide-react";

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  garmentLabel: string;
  isLiveResult: boolean;
  cached?: boolean;
  latencyMs?: number | null;
}

export function CompareSlider({
  beforeUrl,
  afterUrl,
  garmentLabel,
  isLiveResult,
  cached,
  latencyMs,
}: CompareSliderProps) {
  const [split, setSplit] = useState(52);
  const [viewMode, setViewMode] = useState<"slider" | "side">("slider");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isLiveResult
                ? "bg-[#e6f0ec] text-[#174034]"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isLiveResult ? "AI-generated try-on · Clothsy AI" : "Demo Preview · Add CLOTHSY_API_KEY"}
          </span>
          {cached && (
            <span className="rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-medium text-sky-800">
              Cache hit · 0 credits
            </span>
          )}
          {typeof latencyMs === "number" && (
            <span className="rounded-full studio-pill px-2 py-0.5 text-[11px] text-[#5c5851]">
              {cached ? "1 ms" : `${(latencyMs / 1000).toFixed(1)}s`}
            </span>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-[#e4dfd7] bg-[#f1ede6] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              viewMode === "slider"
                ? "bg-white text-[#141413] shadow-xs"
                : "text-[#5c5851] hover:text-[#141413]"
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" />
            Curtain
          </button>
          <button
            type="button"
            onClick={() => setViewMode("side")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              viewMode === "side"
                ? "bg-white text-[#141413] shadow-xs"
                : "text-[#5c5851] hover:text-[#141413]"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Side-by-side
          </button>
        </div>
      </div>

      {viewMode === "slider" ? (
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#e4dfd7] bg-[#ede9e2] select-none">
          <img
            src={afterUrl}
            alt={`AI-generated preview of you wearing ${garmentLabel}`}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            <img
              src={beforeUrl}
              alt="Original uploaded photo"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]"
            style={{ left: `${split}%` }}
          >
            <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#e4dfd7] bg-white text-[#141413] shadow-md">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>

          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white">
            Original
          </span>
          <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white">
            {isLiveResult ? "Try-On Result" : "Demo Preview"}
          </span>

          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Compare original and try-on result"
            className="compare-range absolute inset-0 h-full w-full opacity-0"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-[#e4dfd7] bg-[#ede9e2]">
            <img src={beforeUrl} alt="Original photo" className="h-full w-full object-cover" />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white">
              Original
            </span>
          </div>
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-[#e4dfd7] bg-[#ede9e2]">
            <img
              src={afterUrl}
              alt={`AI-generated preview of you wearing ${garmentLabel}`}
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white">
              {isLiveResult ? "AI Try-On" : "Demo"}
            </span>
          </div>
        </div>
      )}

      <p className="text-[11px] text-[#5b564e]">
        {isLiveResult
          ? "AI-generated try-on — the real fit may differ. Result link remains active for 24 hours."
          : "Local demo composite — set CLOTHSY_API_KEY in .env.local to render real Clothsy AI output."}
      </p>
    </div>
  );
}
