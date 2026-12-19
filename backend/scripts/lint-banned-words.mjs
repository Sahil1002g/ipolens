import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const BANNED_TERMS = [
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

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const glossaryPath = path.join(root, "src", "data", "glossary.ts");
const violations = [];
if (fs.existsSync(glossaryPath)) {
  const src = fs.readFileSync(glossaryPath, "utf8");
  for (const m of src.matchAll(/short_definition_en:\s*"([^"]+)"/g)) {
    const text = m[1];
    for (const term of BANNED_TERMS) {
      const re = new RegExp(`(?<![A-Za-z])${escapeRegex(term)}(?![A-Za-z])`, "gi");
      if (re.test(text)) {
        violations.push(`glossary: banned term '${term}' in "${text}"`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Backend banned-word lint FAILED:");
  for (const v of violations) console.error("  -", v);
  process.exit(1);
}
console.log("Backend banned-word lint PASSED.");
