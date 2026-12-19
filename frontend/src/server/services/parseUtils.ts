export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/\b(limited|ltd\.?|private|pvt\.?)\b/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "ipo"
  );
}

export function parseNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = raw.replace(/[,₹]/g, "").replace(/Rs\.?/gi, "").trim();
  if (!cleaned || ["-", "N/A", "NA", "--"].includes(cleaned)) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parsePriceBand(raw: string | null | undefined): [number | null, number | null] {
  if (!raw) return [null, null];
  const cleaned = raw.replace(/[,₹]/g, "").replace(/Rs\.?/gi, "");
  const matches = cleaned.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return [null, null];
  if (matches.length === 1) {
    const v = Number.parseFloat(matches[0]);
    return [v, v];
  }
  const a = Number.parseFloat(matches[0]);
  const b = Number.parseFloat(matches[1]);
  return a <= b ? [a, b] : [b, a];
}

const MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

export function parseDateIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, "$1")
    .replace(/^\d{4}-\d{2}-\d{2}\s+/, "")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || ["-", "–", "N/A", "NA", "TBA"].includes(cleaned)) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  // "17 Dec 2026"
  const m1 = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (m1) {
    const mon = MONTHS[m1[2].slice(0, 3).toLowerCase()];
    if (mon) return `${m1[3]}-${mon}-${m1[1].padStart(2, "0")}`;
  }
  // "Dec 16 2026"
  const m2 = cleaned.match(/^([A-Za-z]+)\s+(\d{1,2})\s+(\d{4})$/);
  if (m2) {
    const mon = MONTHS[m2[1].slice(0, 3).toLowerCase()];
    if (mon) return `${m2[3]}-${mon}-${m2[2].padStart(2, "0")}`;
  }
  return null;
}

export function parseDateRange(raw: string, defaultYear = 2026): [string | null, string | null] {
  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, "$1")
    .replace(/^\d{4}-\d{2}-\d{2}\s+/, "")
    .replace(/—/g, "–")
    .trim();
  const parts = cleaned
    .split(/[–-]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    const single = parseDateIso(cleaned);
    return [single, single];
  }
  const endDt = parseDateIso(parts[parts.length - 1]);
  let startDt = parseDateIso(parts[0]);
  if (!startDt && endDt) {
    if (/^\d{1,2}$/.test(parts[0])) {
      startDt = `${endDt.slice(0, 8)}${parts[0].padStart(2, "0")}`;
    } else {
      startDt = parseDateIso(`${parts[0]} ${endDt.slice(0, 4)}`);
    }
  } else if (!startDt) {
    startDt = parseDateIso(`${parts[0]} ${defaultYear}`);
  }
  return [startDt, endDt];
}

export function classifyRiskCategory(text: string): string {
  const low = text.toLowerCase();
  const rules: [string, string[]][] = [
    ["customer_concentration", ["top customer", "top five", "top ten", "single product", "single customer", "top 7 states"]],
    ["litigation", ["litigation", "legal proceeding", "criminal", "tax notice", "arbitration", "dispute"]],
    ["related_party", ["related party", "related-party", "group entities", "promoter group"]],
    ["debt", ["indebtedness", "borrowings", "debt", "loan"]],
    ["regulatory", ["regulatory", "license", "permit", "sebi", "excise", "price control", "bans"]],
    ["operations", ["supply chain", "raw material", "facility", "disruption", "supplier"]],
    ["market", ["competition", "demand", "foreign exchange", "pricing pressure", "macroeconomic"]],
  ];
  for (const [cat, kws] of rules) {
    if (kws.some((kw) => low.includes(kw))) return cat;
  }
  return "other";
}

export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(val * 100) / 100;
}
