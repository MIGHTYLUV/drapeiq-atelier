"use client";

import { ShoppingBag, Trash2, X, TrendingDown, CheckCircle2 } from "lucide-react";

export interface BagItem {
  id: string;
  garmentName: string;
  size: string;
  priceUsd: number;
  matchScore: number;
  returnRiskPct?: number;
}

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

const INDUSTRY_AVG_RETURN_PCT = 30;

export function BagDrawer({ open, items, onClose, onRemove, onClear }: BagDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.priceUsd, 0);
  const avgReturnPct =
    items.length > 0
      ? Math.round(
          items.reduce((sum, item) => sum + (item.returnRiskPct ?? Math.max(8, 100 - item.matchScore)), 0) /
            items.length
        )
      : 0;
  const savedPct = items.length > 0 ? Math.max(0, INDUSTRY_AVG_RETURN_PCT - avgReturnPct) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-sm flex-col bg-[#f7f4ee] shadow-2xl border-l border-[#e1dacd]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e1dacd] bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#174034]" />
            <h2 className="font-display text-2xl leading-none text-[#141311]">
              Atelier Bag <span className="text-lg text-[#5b564e]">({items.length})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e1dacd] text-[#5b564e] hover:text-[#141311] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#c9c1b4] bg-white p-6 text-center space-y-2">
              <ShoppingBag className="mx-auto h-6 w-6 text-[#9c9487]" />
              <p className="text-sm font-medium text-[#141311]">Your bag is empty</p>
              <p className="text-xs text-[#5b564e]">
                Preview a garment in the fitting stage, pick your size, and add it directly here.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[#cce3d8] bg-[#e6f0ec] p-3 text-xs text-[#174034] flex items-start gap-2">
                <TrendingDown className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Return-risk impact:</span>{" "}
                  {avgReturnPct}% est. return risk vs. {INDUSTRY_AVG_RETURN_PCT}% apparel average
                  {savedPct > 0 ? ` (${savedPct}% lower risk)` : ""}.
                </div>
              </div>

              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#e1dacd] bg-white p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-xs font-semibold text-[#141311]">{item.garmentName}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5b564e]">
                      <span>Size: {item.size}</span>
                      <span>·</span>
                      <span>Fit Match: {item.matchScore}/100</span>
                    </div>
                    <p className="text-xs font-semibold text-[#174034]">
                      {item.priceUsd > 0 ? `$${item.priceUsd}` : "Custom item"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Remove ${item.garmentName}`}
                    className="rounded-lg p-1.5 text-[#5b564e] hover:bg-red-50 hover:text-red-700 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="border-t border-[#e1dacd] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[#5b564e]">Estimated subtotal</span>
            <span className="font-semibold text-[#141311]">${subtotal}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#5b564e]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#174034]" />
            <span>Demo checkout — no real payment is processed.</span>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="w-full rounded-lg border border-[#e1dacd] bg-[#faf8f4] px-3 py-2 text-xs font-medium text-[#5b564e] hover:text-red-700 transition"
            >
              Clear Bag
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
