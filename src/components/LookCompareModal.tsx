"use client";

import { CheckCircle2, X, ShoppingBag } from "lucide-react";

export interface ComparableLook {
  id: string;
  garmentName: string;
  afterUrl: string;
  matchScore: number;
  returnRisk: "Low" | "Moderate" | "Elevated";
  returnRiskPct: number;
  isLive: boolean;
  cached: boolean;
  latencyMs: number | null;
}

interface LookCompareModalProps {
  open: boolean;
  looks: ComparableLook[];
  onClose: () => void;
  onSelectWinner: (look: ComparableLook) => void;
}

export function LookCompareModal({
  open,
  looks,
  onClose,
  onSelectWinner,
}: LookCompareModalProps) {
  if (!open || looks.length < 2) return null;
  const [a, b] = looks;
  const winnerId = a.matchScore >= b.matchScore ? a.id : b.id;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Compare two looks side-by-side"
      onClick={onClose}
    >
      <div
        className="studio-card w-full max-w-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl leading-none text-[#141311]">
              Side-by-Side Outfit Compare
            </h2>
            <p className="mt-1 text-xs text-[#5b564e]">
              AI-generated try-on previews — compare drape, fit score, and return risk before adding to bag.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e1dacd] text-[#5b564e] hover:text-[#141311] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[a, b].map((look) => {
            const isRecommended = look.id === winnerId;
            return (
              <div
                key={look.id}
                className={`rounded-xl border p-3 space-y-3 ${
                  isRecommended
                    ? "border-[#174034] bg-[#e6f0ec]/35 ring-1 ring-[#174034]"
                    : "border-[#e1dacd] bg-white"
                }`}
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#ede9e2]">
                  <img
                    src={look.afterUrl}
                    alt={`AI-generated preview of you wearing ${look.garmentName}`}
                    className="h-full w-full object-cover"
                  />
                  {isRecommended && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#174034] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      <CheckCircle2 className="h-3 w-3" />
                      Best Fit Match
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#141311] truncate">{look.garmentName}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#5b564e]">
                      Match: <strong className="text-[#141311]">{look.matchScore}/100</strong>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        look.returnRisk === "Low"
                          ? "bg-[#e6f0ec] text-[#174034]"
                          : look.returnRisk === "Moderate"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {look.returnRisk} ({look.returnRiskPct}%)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectWinner(look);
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#174034] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f2f26] transition"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Select This Look
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
