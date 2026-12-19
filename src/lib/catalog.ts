export interface GarmentPreset {
  id: string;
  name: string;
  brand: string;
  category: "outerwear" | "top" | "ethnic" | "formal" | "knitwear";
  fit: "Slim" | "Regular" | "Relaxed" | "Tailored";
  fabric: string;
  colorName: string;
  colorHex: string;
  priceInr: number;
  priceUsd: number;
  occasions: string[];
  seasons: string[];
  sizes: string[];
  imagePath: string;
  description: string;
  silhouetteNote: string;
}

export const GARMENT_PRESETS: GarmentPreset[] = [
  {
    id: "indigo-denim-jacket",
    name: "Cropped Selvedge Denim Jacket",
    brand: "Atelier North",
    category: "outerwear",
    fit: "Regular",
    fabric: "14oz Japanese cotton denim",
    colorName: "Deep Indigo",
    colorHex: "#243b55",
    priceInr: 4990,
    priceUsd: 89,
    occasions: ["Casual", "Weekend", "Travel", "College"],
    seasons: ["Autumn", "Winter", "Spring"],
    sizes: ["XS", "S", "M", "L", "XL"],
    imagePath: "/garments/indigo-denim-jacket.jpg",
    description: "Structured trucker cut with matte copper hardware and clean boxy waist.",
    silhouetteNote: "Balances straight or relaxed trousers well; hits right at the hip bone.",
  },
  {
    id: "ivory-linen-shirt",
    name: "Band-Collar Linen Overshirt",
    brand: "Kora Studio",
    category: "top",
    fit: "Relaxed",
    fabric: "Breathable European flax linen",
    colorName: "Warm Ivory",
    colorHex: "#e8e0d0",
    priceInr: 3290,
    priceUsd: 58,
    occasions: ["Casual", "Work", "Travel", "Brunch"],
    seasons: ["Summer", "Spring", "Monsoon"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    imagePath: "/garments/ivory-linen-shirt.jpg",
    description: "Airy mandarin-collar button-down designed for warm weather layering.",
    silhouetteNote: "Natural drape softens broad shoulders and breathes in humid climates.",
  },
  {
    id: "emerald-blazer",
    name: "Single-Breasted Tailored Blazer",
    brand: "Verve Loom",
    category: "formal",
    fit: "Tailored",
    fabric: "Wool-blend twill",
    colorName: "Forest Emerald",
    colorHex: "#1c4d3e",
    priceInr: 7990,
    priceUsd: 145,
    occasions: ["Work", "Formal", "Evening", "Interview"],
    seasons: ["Autumn", "Winter", "Spring"],
    sizes: ["XS", "S", "M", "L", "XL"],
    imagePath: "/garments/emerald-blazer.jpg",
    description: "Sharp notch lapels with soft shoulder padding for smart-casual or formal wear.",
    silhouetteNote: "Tapered waist creates a clean vertical line over monochrome bases.",
  },
  {
    id: "terracotta-kurta",
    name: "Handloom Textured Short Kurta",
    brand: "Sutra Craft",
    category: "ethnic",
    fit: "Regular",
    fabric: "Slub cotton handloom",
    colorName: "Burnt Terracotta",
    colorHex: "#a84a2f",
    priceInr: 2490,
    priceUsd: 46,
    occasions: ["Festive", "Casual", "Family", "Brunch"],
    seasons: ["Summer", "Spring", "Autumn"],
    sizes: ["S", "M", "L", "XL", "XXL"],
    imagePath: "/garments/terracotta-kurta.jpg",
    description: "Contemporary festive silhouette pairing tonal embroidery with easy cuffs.",
    silhouetteNote: "Pairs cleanly with ecru chinos, dark denim, or traditional tapered bottoms.",
  },
  {
    id: "charcoal-merino-knit",
    name: "Mock-Neck Merino Sweater",
    brand: "Monolith Knit",
    category: "knitwear",
    fit: "Slim",
    fabric: "Fine 100% merino wool",
    colorName: "Charcoal Slate",
    colorHex: "#31353b",
    priceInr: 4290,
    priceUsd: 78,
    occasions: ["Work", "Evening", "College", "Travel"],
    seasons: ["Winter", "Autumn"],
    sizes: ["XS", "S", "M", "L", "XL"],
    imagePath: "/garments/charcoal-merino-knit.jpg",
    description: "Zero-bulk layering knit with ribbed cuffs and a structured collar.",
    silhouetteNote: "Sleek torso fits effortlessly beneath structured jackets or solo.",
  },
  {
    id: "sage-utility-hoodie",
    name: "Heavyweight Boxy Zip Hoodie",
    brand: "Draft District",
    category: "outerwear",
    fit: "Relaxed",
    fabric: "420gsm combed cotton fleece",
    colorName: "Muted Sage",
    colorHex: "#6f8270",
    priceInr: 3690,
    priceUsd: 66,
    occasions: ["College", "Casual", "Travel", "Weekend"],
    seasons: ["Winter", "Autumn", "Monsoon"],
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    imagePath: "/garments/sage-utility-hoodie.jpg",
    description: "Drop-shoulder fleece with brushed interior and double-way matte zipper.",
    silhouetteNote: "Relaxed drape works best with tapered joggers or straight denim.",
  },
];

export const OCCASION_OPTIONS = ["Casual", "Work", "Evening", "Festive", "College", "Travel", "Formal", "Brunch"];
export const SEASON_OPTIONS = ["Summer", "Monsoon", "Autumn", "Winter", "Spring"];
export const FIT_PREFERENCES = ["Slim", "Regular", "Relaxed", "Tailored"] as const;
