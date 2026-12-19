"use client";

import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { ImageQualityReport } from "@/lib/image-gate";

export function QualityChecklist({ report }: { report: ImageQualityReport }) {
  const tone =
    report.score >= 80
      ? "text-[#1c4d3e] bg-[#e7f2ed] border-[#cce3d8]"
      : report.score >= 55
      ? "text-amber-800 bg-amber-50 border-amber-200"
      : "text-red-800 bg-red-50 border-red-200";

  return (
    <div className="mt-3 rounded-xl border border-[#e4dfd7] bg-[#faf8f4] p-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e4dfd7]">
        <span className="text-xs font-medium text-[#141413]">Pre-Flight Photo Gate</span>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
          {report.score}/100
        </span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {report.checks.map((c) => (
          <li key={c.label} className="flex items-start gap-2 text-[11px]">
            {c.passed ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1c4d3e]" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            )}
            <div className="leading-snug">
              <span className="font-medium text-[#141413]">{c.label}:</span>{" "}
              <span className="text-[#5c5851]">{c.detail}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
