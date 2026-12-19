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

const ALLOWLIST_SUBSTRINGS = [
  "Information only, not investment advice. We are not a SEBI registered research analyst.",
  "not a SEBI registered research analyst",
  "does not predict, rate, or recommend",
  "never predicts, rates, or recommends",
  "no buy/avoid/apply",
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scanText(text, label, violations) {
  let scrubbed = text;
  for (const allowed of ALLOWLIST_SUBSTRINGS) {
    scrubbed = scrubbed.replaceAll(allowed, " ");
  }
  for (const term of BANNED_TERMS) {
    const regex = new RegExp(`(?<![A-Za-z])${escapeRegex(term)}(?![A-Za-z])`, "gi");
    let match;
    while ((match = regex.exec(scrubbed)) !== null) {
      const start = Math.max(0, match.index - 20);
      const end = Math.min(scrubbed.length, match.index + term.length + 20);
      violations.push(`${label}: banned term '${term}' in "${scrubbed.slice(start, end).trim()}"`);
    }
  }
}

function walkJson(node, fileLabel, prefix, violations) {
  if (typeof node === "string") {
    scanText(node, `${fileLabel}:${prefix}`, violations);
  } else if (Array.isArray(node)) {
    node.forEach((item, idx) => walkJson(item, fileLabel, `${prefix}[${idx}]`, violations));
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      walkJson(v, fileLabel, prefix ? `${prefix}.${k}` : k, violations);
    }
  }
}

const violations = [];
const i18nDir = path.join(root, "src", "i18n");
if (fs.existsSync(i18nDir)) {
  for (const name of fs.readdirSync(i18nDir)) {
    if (!name.endsWith(".json")) continue;
    const full = path.join(i18nDir, name);
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    walkJson(data, path.relative(root, full), "", violations);
  }
}

if (violations.length > 0) {
  console.error("Banned-word lint FAILED:");
  for (const v of violations) {
    console.error("  -", v);
  }
  process.exit(1);
}

console.log("Banned-word lint PASSED (frontend i18n copy checked).");
