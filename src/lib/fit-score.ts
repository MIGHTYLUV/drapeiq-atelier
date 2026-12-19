import type { GarmentPreset } from "./catalog";

export interface FitAnalysisInput {
  garment: Pick<GarmentPreset, "category" | "fit" | "fabric" | "colorName" | "occasions" | "seasons">;
  targetOccasion: string;
  targetSeason: string;
  preferredFit: "Slim" | "Regular" | "Relaxed" | "Tailored";
  qualityScore: number; // 0-100 from pre-flight image gate
}

export interface FitAnalysisResult {
  matchScore: number; // 0-100
  returnRisk: "Low" | "Moderate" | "Elevated";
  returnRiskPct: number;
  sizeAdvice: string;
  reasons: string[];
  careNote: string;
}

export function analyzeFitAndReturnRisk(input: FitAnalysisInput): FitAnalysisResult {
  let score = 58;
  const reasons: string[] = [];

  if (input.garment.occasions.includes(input.targetOccasion)) {
    score += 18;
    reasons.push(`Strong match for ${input.targetOccasion.toLowerCase()} wear.`);
  } else {
    score -= 4;
    reasons.push(`Outside its typical occasions (${input.garment.occasions.slice(0, 2).join(", ")}).`);
  }

  if (input.garment.seasons.includes(input.targetSeason)) {
    score += 12;
    reasons.push(`${input.garment.fabric} suits ${input.targetSeason.toLowerCase()} temperatures.`);
  } else {
    score -= 6;
    reasons.push(`Fabric weight is optimized for ${input.garment.seasons.slice(0, 2).join(" / ")}.`);
  }

  if (input.garment.fit === input.preferredFit) {
    score += 10;
    reasons.push(`Matches your ${input.preferredFit.toLowerCase()} fit preference.`);
  } else if (
    (input.garment.fit === "Relaxed" && input.preferredFit === "Regular") ||
    (input.garment.fit === "Regular" && input.preferredFit === "Tailored")
  ) {
    score += 4;
    reasons.push(`${input.garment.fit} cut is close to your ${input.preferredFit.toLowerCase()} preference.`);
  } else {
    score -= 5;
    reasons.push(`Cut is ${input.garment.fit.toLowerCase()}; check shoulder width if you prefer ${input.preferredFit.toLowerCase()}.`);
  }

  // Slight adjustment for try-on preview reliability
  if (input.qualityScore >= 80) {
    score += 4;
  } else if (input.qualityScore < 55) {
    score -= 6;
    reasons.push("Low input photo quality increases visual estimation uncertainty.");
  }

  const matchScore = Math.max(25, Math.min(98, Math.round(score)));
  const returnRiskPct = Math.max(6, Math.min(58, Math.round(100 - matchScore * 0.92)));
  const returnRisk: FitAnalysisResult["returnRisk"] =
    returnRiskPct <= 20 ? "Low" : returnRiskPct <= 35 ? "Moderate" : "Elevated";

  let sizeAdvice = "Order your true-to-size measurement.";
  if (input.garment.fit === "Slim" && input.preferredFit === "Relaxed") {
    sizeAdvice = "Consider sizing up by 1 for a relaxed chest and sleeve drape.";
  } else if (input.garment.fit === "Relaxed" && input.preferredFit === "Slim") {
    sizeAdvice = "Size down by 1 if you want a closer shoulder seam.";
  } else if (input.garment.category === "outerwear") {
    sizeAdvice = "True to size for light tees; size up 1 if layering over heavy hoodies.";
  }

  const careNote = input.garment.fabric.toLowerCase().includes("linen")
    ? "Gentle cold wash; expect slight natural creasing."
    : input.garment.fabric.toLowerCase().includes("wool") || input.garment.fabric.toLowerCase().includes("merino")
    ? "Dry clean or cold wool wash; dry flat."
    : input.garment.fabric.toLowerCase().includes("denim")
    ? "Wash inside out in cold water to preserve dye."
    : "Cold machine wash recommended; minimal shrinkage expected.";

  return { matchScore, returnRisk, returnRiskPct, sizeAdvice, reasons, careNote };
}
