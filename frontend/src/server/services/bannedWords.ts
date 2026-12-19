export const BANNED_TERMS: readonly string[] = [
  "overpriced",
  "underpriced",
  "overvalued",
  "undervalued",
  "cheap",
  "expensive",
  "strong",
  "weak",
  "good",
  "bad",
  "great",
  "poor",
  "safe",
  "unsafe",
  "risky",
  "guaranteed",
  "sure-shot",
  "multibagger",
  "jackpot",
  "bumper",
  "stellar",
  "lucrative",
  "winner",
  "loser",
  "buy",
  "sell",
  "avoid",
  "recommend",
  "recommended",
  "recommendation",
  "verdict",
  "star rating",
  "overall score",
  "listing gain",
  "listing-gain",
  "profit prediction",
  "loss prediction",
  "apply now",
  "don't apply",
  "do not apply",
  "should apply",
  "must apply",
  "skip this ipo",
  "subscribe now",
];

export const ALLOWLIST_SUBSTRINGS: readonly string[] = [
  "Information only, not investment advice. We are not a SEBI registered research analyst.",
  "not a SEBI registered research analyst",
  "does not predict, rate, or recommend",
  "does not buy, sell, or recommend",
  "no buy/avoid/apply",
];

export interface BannedWordMatch {
  term: string;
  snippet: string;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findBannedWords(text: string): BannedWordMatch[] {
  if (!text) return [];
  let scrubbed = text;
  for (const allowed of ALLOWLIST_SUBSTRINGS) {
    scrubbed = scrubbed.replaceAll(allowed, " ");
  }

  const matches: BannedWordMatch[] = [];
  for (const term of BANNED_TERMS) {
    const regex = new RegExp(`(?<![A-Za-z])${escapeRegex(term)}(?![A-Za-z])`, "gi");
    let match: RegExpExecArray | null;
    while ((match = regex.exec(scrubbed)) !== null) {
      const start = Math.max(0, match.index - 20);
      const end = Math.min(scrubbed.length, match.index + term.length + 20);
      matches.push({ term, snippet: scrubbed.slice(start, end).trim() });
    }
  }
  return matches;
}

export function assertNeutralCopy(text: string, context = "copy"): void {
  const hits = findBannedWords(text);
  if (hits.length > 0) {
    const details = hits.map((h) => `'${h.term}' in "...${h.snippet}..."`).join(", ");
    throw new Error(`Banned wording detected in ${context}: ${details}`);
  }
}
