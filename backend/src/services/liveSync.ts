import * as cheerio from "cheerio";
import crypto from "node:crypto";
import { cache } from "../cache.js";
import { db as defaultDb, type DbClient, newId, nowIso } from "../db.js";
import { GLOSSARY_SEED } from "../data/glossary.js";
import { findBannedWords } from "./bannedWords.js";
import { RespectfulHttpClient } from "./httpClient.js";
import {
  classifyRiskCategory,
  parseDateIso,
  parseDateRange,
  parseNumber,
  parsePriceBand,
  slugify,
} from "./parseUtils.js";

export const ZERODHA_IPO_LIST_URL = "https://zerodha.com/ipo/";
export const SEBI_RHP_LIST_URL =
  "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11";
export const IPOWATCH_LISTED_URL = "https://ipowatch.in/ipo-grey-market-premium-latest-ipo-gmp/";

export interface ParsedLiveIpoRow {
  slug: string;
  companyName: string;
  nseSymbol: string | null;
  boardType: "mainboard" | "sme";
  status: "open" | "upcoming" | "closed" | "listed";
  openDate: string | null;
  closeDate: string | null;
  listingDate: string | null;
  priceBandLow: number | null;
  priceBandHigh: number | null;
  detailUrl: string;
}

export function parseZerodhaSymbolAndName(raw: string): {
  symbol: string | null;
  boardType: "mainboard" | "sme";
  name: string;
} {
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { symbol: null, boardType: "mainboard", name: "" };
  const symbol = tokens[0] === tokens[0].toUpperCase() && tokens[0].length <= 16 ? tokens[0] : null;
  let rest = symbol ? tokens.slice(1).join(" ") : raw;
  let boardType: "mainboard" | "sme" = "mainboard";
  for (const [marker, bt] of [
    ["SME", "sme"],
    ["Mainboard", "mainboard"],
    ["SSE", "sme"],
  ] as const) {
    if (rest.startsWith(`${marker} `)) {
      boardType = bt;
      rest = rest.slice(marker.length + 1).trim();
      break;
    }
  }
  return { symbol, boardType, name: rest.trim() || raw.trim() };
}

export function parseZerodhaListHtml(html: string): ParsedLiveIpoRow[] {
  const $ = cheerio.load(html);
  const tables = $("table").slice(0, 3);
  const defaults: ("open" | "upcoming" | "closed")[] = ["open", "upcoming", "closed"];
  const today = new Date().toISOString().slice(0, 10);
  const year = Number.parseInt(today.slice(0, 4), 10);
  const out: ParsedLiveIpoRow[] = [];
  const seen = new Set<string>();

  tables.each((idx, tbl) => {
    const defaultStatus = defaults[idx] ?? "closed";
    $(tbl)
      .find("tr")
      .slice(1)
      .each((_r, tr) => {
        const tds = $(tr).find("td");
        if (tds.length < 5) return;
        const href = $(tr).find("a[href]").first().attr("href");
        const detailUrl = href ? new URL(href, ZERODHA_IPO_LIST_URL).toString() : ZERODHA_IPO_LIST_URL;
        const { symbol, boardType, name } = parseZerodhaSymbolAndName($(tds[1]).text().replace(/\s+/g, " ").trim());
        if (!name) return;
        const slug = slugify(name);
        if (seen.has(slug)) return;
        seen.add(slug);

        const [openDate, closeDate] = parseDateRange($(tds[2]).text().replace(/\s+/g, " ").trim(), year);
        const listingDate = parseDateIso($(tds[3]).text().replace(/\s+/g, " ").trim());
        const [priceBandLow, priceBandHigh] = parsePriceBand($(tds[4]).text().replace(/\s+/g, " ").trim());

        let status: "open" | "upcoming" | "closed" | "listed" = defaultStatus;
        if (listingDate && listingDate <= today) status = "listed";
        else if (closeDate && closeDate < today) status = "closed";
        else if (openDate && closeDate && openDate <= today && today <= closeDate) status = "open";
        else if (openDate && openDate > today) status = "upcoming";

        out.push({
          slug,
          companyName: name,
          nseSymbol: symbol,
          boardType,
          status,
          openDate,
          closeDate,
          listingDate,
          priceBandLow,
          priceBandHigh,
          detailUrl,
        });
      });
  });

  return out;
}

export interface ParsedDetailBundle {
  priceBandLow: number | null;
  priceBandHigh: number | null;
  lotSize: number | null;
  minInvestment: number | null;
  totalIssueSizeCr: number | null;
  freshIssueSizeCr: number | null;
  ofsSizeCr: number | null;
  description: string | null;
  rhpUrl: string | null;
  openDate: string | null;
  closeDate: string | null;
  allotmentDate: string | null;
  refundDate: string | null;
  creditDate: string | null;
  listingDate: string | null;
  subscriptions: {
    category: string;
    times: number;
    sharesOffered: number | null;
    sharesBid: number | null;
  }[];
  financials: {
    fiscalYear: string;
    revenueCr: number | null;
    patCr: number | null;
    netWorthCr: number | null;
    totalDebtCr: number | null;
    operatingCashFlowCr: number | null;
  }[];
  peers: {
    peerName: string;
    isSubject: boolean;
    peRatio: number | null;
    roePct: number | null;
  }[];
  promoters: {
    holderName: string;
    preIssuePct: number | null;
    postIssuePct: number | null;
  }[];
  risks: {
    category: string;
    title: string;
    summary: string;
    reviewStatus: "approved" | "pending";
  }[];
}

export function parseZerodhaDetailHtml(html: string, companyName: string): ParsedDetailBundle {
  const $ = cheerio.load(html);
  const fullText = $("body").text();
  // Preserve visual line breaks between block elements even in minified HTML
  const blockText = cheerio
    .load(
      html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(div|p|li|tr|h[1-6]|td|th|span|section|dt|dd)>/gi, "\n")
    )("body")
    .text();
  const lines = blockText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const bundle: ParsedDetailBundle = {
    priceBandLow: null,
    priceBandHigh: null,
    lotSize: null,
    minInvestment: null,
    totalIssueSizeCr: null,
    freshIssueSizeCr: null,
    ofsSizeCr: null,
    description: null,
    rhpUrl: null,
    openDate: null,
    closeDate: null,
    allotmentDate: null,
    refundDate: null,
    creditDate: null,
    listingDate: null,
    subscriptions: [],
    financials: [],
    peers: [],
    promoters: [],
    risks: [],
  };

  $("a[href]").each((_i, el) => {
    if (bundle.rhpUrl) return;
    const href = ($(el).attr("href") || "").trim();
    const label = $(el).text().toLowerCase();
    if (
      (label.includes("prospectus") || href.toLowerCase().includes("rhp")) &&
      (href.toLowerCase().includes("nseindia.com") || href.toLowerCase().includes("sebi.gov.in"))
    ) {
      bundle.rhpUrl = href;
    }
  });

  for (let i = 0; i < lines.length; i++) {
    const low = lines[i].toLowerCase();
    if (low === "price range" && lines[i + 1]) {
      const [lo, hi] = parsePriceBand(lines[i + 1]);
      if (lo !== null) {
        bundle.priceBandLow = lo;
        bundle.priceBandHigh = hi;
      }
    } else if (low === "lot size" && lines[i + 1]) {
      const lot = parseNumber(lines[i + 1]);
      if (lot && lot > 0) bundle.lotSize = Math.round(lot);
      if (lines[i + 2] && lines[i + 2].includes("₹")) {
        const minInv = parseNumber(lines[i + 2].replace("—", ""));
        if (minInv && minInv > 0) bundle.minInvestment = minInv;
      }
    } else if (low === "issue size" && lines[i + 1]) {
      const m = lines[i + 1].match(/([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i);
      const sz = parseNumber(m ? m[1] : lines[i + 1]);
      if (sz && sz > 0) bundle.totalIssueSizeCr = sz;
    } else if (low === `about ${companyName.toLowerCase()}` && lines[i + 1]) {
      const desc = lines[i + 1];
      if (desc.length > 25 && findBannedWords(desc).length === 0) {
        bundle.description = desc;
      }
    }
  }

  const mSplit = fullText.match(
    /fresh issue of\s+₹?([\d,]+(?:\.\d+)?)\s*(?:cr|crore).*?offer for sale of\s+₹?([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/is
  );
  const mOfsOnly = fullText.match(/entire\s+₹?([\d,]+(?:\.\d+)?)\s*crore.*?offer for sale/i);
  const mFreshOnly = fullText.match(/entire\s+₹?([\d,]+(?:\.\d+)?)\s*crore.*?fresh issue/i);
  if (mSplit) {
    const f = parseNumber(mSplit[1]);
    const o = parseNumber(mSplit[2]);
    if (f !== null && o !== null) {
      bundle.freshIssueSizeCr = f;
      bundle.ofsSizeCr = o;
      bundle.totalIssueSizeCr ??= f + o;
    }
  } else if (mOfsOnly) {
    const sz = parseNumber(mOfsOnly[1]);
    if (sz !== null) {
      bundle.totalIssueSizeCr = sz;
      bundle.freshIssueSizeCr = 0;
      bundle.ofsSizeCr = sz;
    }
  } else if (mFreshOnly) {
    const sz = parseNumber(mFreshOnly[1]);
    if (sz !== null) {
      bundle.totalIssueSizeCr = sz;
      bundle.freshIssueSizeCr = sz;
      bundle.ofsSizeCr = 0;
    }
  }

  $("table").each((_ti, tbl) => {
    const rows = $(tbl).find("tr");
    if (rows.length === 0) return;
    const ths = $(tbl)
      .find("th")
      .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim().toLowerCase())
      .get();
    const firstRow = $(rows[0])
      .find("th, td")
      .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim().toLowerCase())
      .get();
    const headers = ths.length > 0 ? ths : firstRow;
    const joined = headers.join(" ");

    if (
      ths.length === 0 &&
      !["particulars", "company", "shareholder category", "category"].some((k) => joined.includes(k))
    ) {
      rows.each((_ri, tr) => {
        const tds = $(tr)
          .find("td")
          .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim())
          .get();
        if (tds.length < 2) return;
        const k = tds[0].toLowerCase();
        const dt = parseDateIso(tds[1].replace(/\(.*?\)/g, "").trim());
        if (!dt) return;
        if (k.includes("issue open date")) bundle.openDate = dt;
        else if (k.includes("issue close date")) bundle.closeDate = dt;
        else if (k.includes("allotment finalization")) bundle.allotmentDate = dt;
        else if (k.includes("refund initiation")) bundle.refundDate = dt;
        else if (k.includes("share credit")) bundle.creditDate = dt;
        else if (k.includes("listing date")) bundle.listingDate = dt;
      });
      return;
    }

    if (joined.includes("reserved") && joined.includes("applied")) {
      const map: [string, string][] = [
        ["institutional", "qib"],
        ["qib", "qib"],
        ["nii", "nii"],
        ["non-institutional", "nii"],
        ["retail", "retail"],
        ["employee", "employee"],
        ["shareholder", "shareholder"],
        ["total", "total"],
      ];
      rows.slice(1).each((_ri, tr) => {
        const tds = $(tr)
          .find("td")
          .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim())
          .get();
        if (tds.length < 4) return;
        const key = tds[0].toLowerCase();
        const cat = map.find(([token]) => key.includes(token))?.[1];
        const times = parseNumber(tds[3].replace(/x/gi, ""));
        if (!cat || times === null) return;
        const resL = parseNumber(tds[1]);
        const appL = parseNumber(tds[2]);
        bundle.subscriptions.push({
          category: cat,
          times,
          sharesOffered: resL !== null ? Math.round(resL * 100_000) : null,
          sharesBid: appL !== null ? Math.round(appL * 100_000) : null,
        });
      });
    } else if (joined.includes("company") && joined.includes("p/e")) {
      rows.slice(1).each((idx, tr) => {
        const tds = $(tr)
          .find("td")
          .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim())
          .get();
        if (tds.length < 5) return;
        const cname = tds[0];
        bundle.peers.push({
          peerName: cname,
          isSubject: idx === 0 || cname.toLowerCase().includes(companyName.toLowerCase().slice(0, 10)),
          peRatio: parseNumber(tds[3]),
          roePct: parseNumber(tds[4].replace("%", "")),
        });
      });
    } else if (joined.includes("shareholder category") && joined.includes("pre-offer")) {
      rows.slice(1).each((_ri, tr) => {
        const tds = $(tr)
          .find("td")
          .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim())
          .get();
        if (tds.length < 3 || !tds[0].toLowerCase().includes("promoter")) return;
        bundle.promoters.push({
          holderName: tds[0],
          preIssuePct: parseNumber(tds[1].replace("%", "")),
          postIssuePct: parseNumber(tds[2].replace("%", "")),
        });
      });
    } else if (joined.includes("particulars") && headers.length >= 2) {
      const periods = headers.slice(1).map((p) => p.toUpperCase().slice(0, 12));
      const map = new Map<string, ParsedDetailBundle["financials"][number]>();
      for (const p of periods) {
        map.set(p, {
          fiscalYear: p,
          revenueCr: null,
          patCr: null,
          netWorthCr: null,
          totalDebtCr: null,
          operatingCashFlowCr: null,
        });
      }
      rows.slice(1).each((_ri, tr) => {
        const tds = $(tr)
          .find("td")
          .map((_i, el) => $(el).text().replace(/\s+/g, " ").trim())
          .get();
        if (tds.length < 2) return;
        const metric = tds[0].toLowerCase();
        periods.forEach((p, idx) => {
          const val = parseNumber(tds[idx + 1]);
          const rec = map.get(p);
          if (!rec || val === null) return;
          if (metric.includes("net worth") || metric.includes("equity")) rec.netWorthCr = val;
          else if (metric.includes("borrowing") || metric.includes("debt")) rec.totalDebtCr = val;
          else if (metric.includes("cash flow")) rec.operatingCashFlowCr = val;
          else if (metric.includes("revenue")) rec.revenueCr = val;
          else if (metric.includes("profit") || metric.includes("pat")) rec.patCr = val;
        });
      });
      for (const rec of map.values()) {
        if (
          rec.netWorthCr !== null ||
          rec.totalDebtCr !== null ||
          rec.operatingCashFlowCr !== null ||
          rec.revenueCr !== null ||
          rec.patCr !== null
        ) {
          bundle.financials.push(rec);
        }
      }
    }
  });

  $("h2, h3, h4").each((_i, heading) => {
    if ($(heading).text().trim().toLowerCase() !== "risks") return;
    const ul = $(heading).nextAll("ul").first();
    ul.find("li")
      .slice(0, 8)
      .each((_li, el) => {
        const txt = $(el).text().replace(/\s+/g, " ").trim();
        if (txt.length < 10) return;
        const hasBanned = findBannedWords(txt).length > 0;
        bundle.risks.push({
          category: classifyRiskCategory(txt),
          title: txt.slice(0, 80),
          summary: txt,
          reviewStatus: hasBanned ? "pending" : "approved",
        });
      });
  });

  if (bundle.minInvestment === null && bundle.lotSize && bundle.priceBandHigh) {
    bundle.minInvestment = bundle.lotSize * bundle.priceBandHigh;
  }

  return bundle;
}

export function parseSebiRhpHtml(html: string): { date: string | null; title: string; slug: string; url: string }[] {
  const $ = cheerio.load(html);
  const out: { date: string | null; title: string; slug: string; url: string }[] = [];
  $("table tr")
    .slice(1)
    .each((_i, tr) => {
      const tds = $(tr).find("td");
      const a = $(tr).find("a[href]").first();
      if (tds.length < 2 || a.length === 0) return;
      const title = a.text().replace(/\s+/g, " ").trim();
      const href = a.attr("href") || "";
      out.push({
        date: parseDateIso($(tds[0]).text()),
        title,
        slug: slugify(title.replace(/\s*-\s*(RHP|Prospectus).*$/i, "")),
        url: new URL(href, SEBI_RHP_LIST_URL).toString(),
      });
    });
  return out;
}

export function parseIpoWatchListedHtml(html: string): {
  slug: string;
  companyName: string;
  listingDate: string | null;
  issuePrice: number;
  listingOpenPrice: number;
}[] {
  const $ = cheerio.load(html);
  const tables = $("table");
  if (tables.length < 2) return [];
  const out: {
    slug: string;
    companyName: string;
    listingDate: string | null;
    issuePrice: number;
    listingOpenPrice: number;
  }[] = [];
  $(tables[1])
    .find("tr")
    .slice(1)
    .each((_i, tr) => {
      const tds = $(tr)
        .find("td")
        .map((_idx, el) => $(el).text().replace(/\s+/g, " ").trim())
        .get();
      if (tds.length < 6) return;
      const name = tds[0];
      const issuePrice = parseNumber(tds[2]);
      const listingOpenPrice = parseNumber(tds[3]);
      if (!name || issuePrice === null || listingOpenPrice === null || issuePrice <= 0) return;
      out.push({
        slug: slugify(name),
        companyName: name,
        listingDate: parseDateIso(tds[1]),
        issuePrice,
        listingOpenPrice,
      });
    });
  return out;
}

async function upsertSourceHealth(
  client: DbClient,
  provider: string,
  dataType: string,
  ok: boolean,
  errMsg: string | null = null
): Promise<void> {
  const now = nowIso();
  const existing = await client.queryOne<{ id: string; consecutive_failures: number }>(
    "SELECT id, consecutive_failures FROM source_health WHERE provider = $1",
    [provider]
  );
  if (!existing) {
    await client.execute(
      `INSERT INTO source_health (id, provider, data_type, enabled, consecutive_failures, last_success_at, last_failure_at, last_error, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        newId(),
        provider,
        dataType,
        true,
        ok ? 0 : 1,
        ok ? now : null,
        ok ? null : now,
        errMsg,
        now,
      ]
    );
    return;
  }
  if (ok) {
    await client.execute(
      "UPDATE source_health SET consecutive_failures = 0, last_success_at = $1, last_error = NULL, updated_at = $1 WHERE id = $2",
      [now, existing.id]
    );
  } else {
    await client.execute(
      "UPDATE source_health SET consecutive_failures = $1, last_failure_at = $2, last_error = $3, updated_at = $2 WHERE id = $4",
      [Number(existing.consecutive_failures) + 1, now, errMsg, existing.id]
    );
  }
}

export async function seedGlossaryTerms(client: DbClient = defaultDb): Promise<number> {
  for (const term of GLOSSARY_SEED) {
    const existing = await client.queryOne<{ id: string }>(
      "SELECT id FROM glossary_term WHERE slug = $1",
      [term.slug]
    );
    if (!existing) {
      await client.execute(
        `INSERT INTO glossary_term (id, slug, term_en, term_hi, short_definition_en, short_definition_hi, example_en, example_hi)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          newId(),
          term.slug,
          term.term_en,
          term.term_hi,
          term.short_definition_en,
          term.short_definition_hi,
          term.example_en,
          term.example_hi,
        ]
      );
    }
  }
  return GLOSSARY_SEED.length;
}

export async function syncLiveData(
  client: DbClient = defaultDb,
  options: { maxDetails?: number; clearSample?: boolean } = {}
): Promise<Record<string, unknown>> {
  const maxDetails = options.maxDetails ?? 12;
  const clearSample = options.clearSample ?? true;
  const http = new RespectfulHttpClient();
  const now = nowIso();

  // 1. Fetch live IPO list
  const listResp = await http.getText(ZERODHA_IPO_LIST_URL);
  const rows = parseZerodhaListHtml(listResp.text);
  if (rows.length === 0) {
    await upsertSourceHealth(client, "zerodha_live", "calendar", false, "Zero rows returned");
    throw new Error("Live IPO feed returned zero rows; keeping existing database state.");
  }

  await client.execute(
    `INSERT INTO raw_payload (id, provider, data_type, source_url, http_status, payload_text, sha256, validation_status, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      newId(),
      "zerodha_live",
      "calendar",
      ZERODHA_IPO_LIST_URL,
      listResp.status,
      listResp.text.slice(0, 50000),
      crypto.createHash("sha256").update(listResp.text).digest("hex"),
      "ok",
      now,
    ]
  );
  await upsertSourceHealth(client, "zerodha_live", "calendar", true);

  // 2. Remove dummy sample rows once live data succeeded
  let removedSample = 0;
  if (clearSample) {
    const sampleRows = await client.query<{ id: string; company_id: string }>(
      "SELECT id, company_id FROM ipo WHERE is_sample_data = $1",
      [true]
    );
    for (const s of sampleRows) {
      await client.execute("DELETE FROM ipo WHERE id = $1", [s.id]);
      removedSample += 1;
    }
    const cids = [...new Set(sampleRows.map((s) => s.company_id))];
    for (const cid of cids) {
      const still = await client.queryOne("SELECT id FROM ipo WHERE company_id = $1", [cid]);
      if (!still) await client.execute("DELETE FROM company WHERE id = $1", [cid]);
    }
  }

  // 3. Upsert calendar rows
  const ipoIdBySlug = new Map<string, { ipoId: string; companyId: string }>();
  for (const row of rows) {
    let comp = await client.queryOne<{ id: string }>("SELECT id FROM company WHERE slug = $1", [
      row.slug,
    ]);
    if (!comp) {
      const cid = newId();
      await client.execute(
        "INSERT INTO company (id, name, slug, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)",
        [cid, row.companyName, row.slug, now]
      );
      comp = { id: cid };
    } else {
      await client.execute("UPDATE company SET name = $1, updated_at = $2 WHERE id = $3", [
        row.companyName,
        now,
        comp.id,
      ]);
    }

    let ipo = await client.queryOne<{ id: string }>("SELECT id FROM ipo WHERE slug = $1", [
      row.slug,
    ]);
    const exchanges = row.boardType === "mainboard" ? ["NSE", "BSE"] : ["NSE"];
    if (!ipo) {
      const iid = newId();
      await client.execute(
        `INSERT INTO ipo (id, company_id, slug, nse_symbol, status, board_type, issue_type, exchanges, open_date, close_date, listing_date, is_sample_data, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'book_built', $7, $8, $9, $10, $11, $12, $12)`,
        [
          iid,
          comp.id,
          row.slug,
          row.nseSymbol,
          row.status,
          row.boardType,
          exchanges,
          row.openDate,
          row.closeDate,
          row.listingDate,
          false,
          now,
        ]
      );
      ipo = { id: iid };
    } else {
      await client.execute(
        `UPDATE ipo SET nse_symbol = COALESCE($1, nse_symbol), status = $2, board_type = $3,
         open_date = COALESCE($4, open_date), close_date = COALESCE($5, close_date),
         listing_date = COALESCE($6, listing_date), is_sample_data = $7, updated_at = $8
         WHERE id = $9`,
        [
          row.nseSymbol,
          row.status,
          row.boardType,
          row.openDate,
          row.closeDate,
          row.listingDate,
          false,
          now,
          ipo.id,
        ]
      );
    }

    const terms = await client.queryOne<{ id: string }>(
      "SELECT id FROM issue_terms WHERE ipo_id = $1",
      [ipo.id]
    );
    if (!terms) {
      await client.execute(
        `INSERT INTO issue_terms (id, ipo_id, price_band_low, price_band_high, updated_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [newId(), ipo.id, row.priceBandLow, row.priceBandHigh, now]
      );
    } else {
      await client.execute(
        `UPDATE issue_terms SET price_band_low = COALESCE($1, price_band_low),
         price_band_high = COALESCE($2, price_band_high), updated_at = $3 WHERE id = $4`,
        [row.priceBandLow, row.priceBandHigh, now, terms.id]
      );
    }

    await client.execute(
      `INSERT INTO data_provenance (id, ipo_id, entity_type, entity_id, field, source, source_url, as_of, fetched_at)
       VALUES ($1, $2, 'ipo', $2, 'calendar_dates', 'Zerodha IPO Hub (live)', $3, $4, $4)`,
      [newId(), ipo.id, row.detailUrl, now]
    );
    ipoIdBySlug.set(row.slug, { ipoId: ipo.id, companyId: comp.id });
  }

  // 4. Prioritize detail enrichment (Open first, then Mainboard Upcoming/Closed)
  const rank = (r: ParsedLiveIpoRow) => {
    const s = { open: 0, upcoming: 1, closed: 2, listed: 3 }[r.status];
    const b = r.boardType === "mainboard" ? 0 : 1;
    return s * 10 + b;
  };
  const prioritized = [...rows].sort((a, b) => rank(a) - rank(b) || a.slug.localeCompare(b.slug));

  let detailsEnriched = 0;
  let subCount = 0;
  let finCount = 0;
  let peerCount = 0;
  let promCount = 0;
  let riskCount = 0;

  for (const row of prioritized.slice(0, maxDetails)) {
    const ids = ipoIdBySlug.get(row.slug);
    if (!ids) continue;
    try {
      const resp = await http.getText(row.detailUrl);
      const b = parseZerodhaDetailHtml(resp.text, row.companyName);

      if (b.description) {
        await client.execute("UPDATE company SET description = $1, updated_at = $2 WHERE id = $3", [
          b.description,
          now,
          ids.companyId,
        ]);
      }
      await client.execute(
        `UPDATE ipo SET open_date = COALESCE($1, open_date), close_date = COALESCE($2, close_date),
         allotment_date = COALESCE($3, allotment_date), refund_date = COALESCE($4, refund_date),
         credit_date = COALESCE($5, credit_date), listing_date = COALESCE($6, listing_date), updated_at = $7
         WHERE id = $8`,
        [
          b.openDate,
          b.closeDate,
          b.allotmentDate,
          b.refundDate,
          b.creditDate,
          b.listingDate,
          now,
          ids.ipoId,
        ]
      );
      await client.execute(
        `UPDATE issue_terms SET price_band_low = COALESCE($1, price_band_low),
         price_band_high = COALESCE($2, price_band_high), lot_size = COALESCE($3, lot_size),
         min_investment_retail = COALESCE($4, min_investment_retail),
         total_issue_size_cr = COALESCE($5, total_issue_size_cr),
         fresh_issue_size_cr = COALESCE($6, fresh_issue_size_cr),
         ofs_size_cr = COALESCE($7, ofs_size_cr), updated_at = $8 WHERE ipo_id = $9`,
        [
          b.priceBandLow,
          b.priceBandHigh,
          b.lotSize,
          b.minInvestment,
          b.totalIssueSizeCr,
          b.freshIssueSizeCr,
          b.ofsSizeCr,
          now,
          ids.ipoId,
        ]
      );

      if (b.rhpUrl) {
        const ex = await client.queryOne(
          "SELECT id FROM source_document WHERE ipo_id = $1 AND url = $2",
          [ids.ipoId, b.rhpUrl]
        );
        if (!ex) {
          await client.execute(
            `INSERT INTO source_document (id, ipo_id, doc_type, title, url, review_status, fetched_at)
             VALUES ($1, $2, 'rhp', $3, $4, 'approved', $5)`,
            [newId(), ids.ipoId, `Official RHP — ${row.companyName}`, b.rhpUrl, now]
          );
        }
      }

      if (b.subscriptions.length > 0) {
        await client.execute("DELETE FROM subscription_snapshot WHERE ipo_id = $1", [ids.ipoId]);
        for (const s of b.subscriptions) {
          await client.execute(
            `INSERT INTO subscription_snapshot (id, ipo_id, timestamp, bidding_day, category, times, shares_offered, shares_bid, source, source_url, created_at)
             VALUES ($1, $2, $3, 1, $4, $5, $6, $7, 'Zerodha / Exchange Bid Feed (live)', $8, $3)`,
            [newId(), ids.ipoId, now, s.category, s.times, s.sharesOffered, s.sharesBid, row.detailUrl]
          );
          subCount += 1;
        }
        await client.execute(
          `INSERT INTO data_provenance (id, ipo_id, entity_type, entity_id, field, source, source_url, as_of, fetched_at)
           VALUES ($1, $2, 'subscription_snapshot', $2, 'subscription', 'Zerodha / Exchange Bid Feed (live)', $3, $4, $4)`,
          [newId(), ids.ipoId, row.detailUrl, now]
        );
      }

      for (const f of b.financials) {
        const ex = await client.queryOne<{ id: string }>(
          "SELECT id FROM financials_yearly WHERE company_id = $1 AND fiscal_year = $2",
          [ids.companyId, f.fiscalYear]
        );
        if (!ex) {
          await client.execute(
            `INSERT INTO financials_yearly (id, company_id, fiscal_year, revenue_cr, pat_cr, net_worth_cr, total_debt_cr, operating_cash_flow_cr, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              newId(),
              ids.companyId,
              f.fiscalYear,
              f.revenueCr,
              f.patCr,
              f.netWorthCr,
              f.totalDebtCr,
              f.operatingCashFlowCr,
              now,
            ]
          );
        } else {
          await client.execute(
            `UPDATE financials_yearly SET revenue_cr = COALESCE($1, revenue_cr), pat_cr = COALESCE($2, pat_cr),
             net_worth_cr = COALESCE($3, net_worth_cr), total_debt_cr = COALESCE($4, total_debt_cr),
             operating_cash_flow_cr = COALESCE($5, operating_cash_flow_cr) WHERE id = $6`,
            [f.revenueCr, f.patCr, f.netWorthCr, f.totalDebtCr, f.operatingCashFlowCr, ex.id]
          );
        }
        finCount += 1;
      }

      if (b.peers.length > 0) {
        await client.execute("DELETE FROM peer_valuation WHERE ipo_id = $1", [ids.ipoId]);
        for (const p of b.peers) {
          await client.execute(
            `INSERT INTO peer_valuation (id, ipo_id, peer_name, is_subject_company, pe_ratio, roe_pct, as_of, source)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'Zerodha / RHP Basis of Issue Price (live)')`,
            [newId(), ids.ipoId, p.peerName, p.isSubject, p.peRatio, p.roePct, now]
          );
          peerCount += 1;
        }
      }

      if (b.promoters.length > 0) {
        await client.execute("DELETE FROM promoter_holding WHERE ipo_id = $1", [ids.ipoId]);
        for (const pr of b.promoters) {
          await client.execute(
            `INSERT INTO promoter_holding (id, ipo_id, holder_name, holder_type, pre_issue_pct, post_issue_pct, pledged_pct)
             VALUES ($1, $2, $3, 'promoter', $4, $5, 0)`,
            [newId(), ids.ipoId, pr.holderName, pr.preIssuePct, pr.postIssuePct]
          );
          promCount += 1;
        }
      }

      if (b.risks.length > 0) {
        await client.execute("DELETE FROM risk_factor WHERE ipo_id = $1", [ids.ipoId]);
        for (const rf of b.risks) {
          await client.execute(
            `INSERT INTO risk_factor (id, ipo_id, category, title, summary, review_status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [newId(), ids.ipoId, rf.category, rf.title, rf.summary, rf.reviewStatus, now]
          );
          riskCount += 1;
        }
      }
      detailsEnriched += 1;
    } catch (err) {
      console.warn(`Detail sync skipped for ${row.slug}:`, err instanceof Error ? err.message : err);
    }
  }

  // 5. Match official SEBI RHP filings
  let sebiLinks = 0;
  try {
    const sebiResp = await http.getText(SEBI_RHP_LIST_URL);
    const sebiRows = parseSebiRhpHtml(sebiResp.text);
    await upsertSourceHealth(client, "sebi_rhp", "rhp", true);
    const allIpos = await client.query<{ id: string; slug: string }>("SELECT id, slug FROM ipo");
    for (const s of sebiRows) {
      const match = allIpos.find((i) => s.slug && (s.slug.includes(i.slug) || i.slug.includes(s.slug)));
      if (!match) continue;
      const ex = await client.queryOne(
        "SELECT id FROM source_document WHERE ipo_id = $1 AND url = $2",
        [match.id, s.url]
      );
      if (!ex) {
        await client.execute(
          `INSERT INTO source_document (id, ipo_id, doc_type, title, url, review_status, fetched_at)
           VALUES ($1, $2, 'rhp', $3, $4, 'approved', $5)`,
          [newId(), match.id, s.title, s.url, now]
        );
        sebiLinks += 1;
      }
    }
  } catch (err) {
    await upsertSourceHealth(
      client,
      "sebi_rhp",
      "rhp",
      false,
      err instanceof Error ? err.message : String(err)
    );
  }

  // 6. Recent live listed IPOs from IPOWatch
  let listedCount = 0;
  try {
    const iwResp = await http.getText(IPOWATCH_LISTED_URL);
    const listed = parseIpoWatchListedHtml(iwResp.text);
    await upsertSourceHealth(client, "ipowatch_listed", "listing", true);
    for (const item of listed) {
      let comp = await client.queryOne<{ id: string }>("SELECT id FROM company WHERE slug = $1", [
        item.slug,
      ]);
      if (!comp) {
        const cid = newId();
        await client.execute(
          "INSERT INTO company (id, name, slug, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)",
          [cid, item.companyName, item.slug, now]
        );
        comp = { id: cid };
      }
      let ipo = await client.queryOne<{ id: string }>("SELECT id FROM ipo WHERE slug = $1", [
        item.slug,
      ]);
      if (!ipo) {
        const iid = newId();
        await client.execute(
          `INSERT INTO ipo (id, company_id, slug, status, board_type, issue_type, exchanges, listing_date, is_sample_data, created_at, updated_at)
           VALUES ($1, $2, $3, 'listed', 'mainboard', 'book_built', $4, $5, $6, $7, $7)`,
          [iid, comp.id, item.slug, ["NSE"], item.listingDate, false, now]
        );
        ipo = { id: iid };
      } else {
        await client.execute(
          "UPDATE ipo SET status = 'listed', listing_date = COALESCE($1, listing_date), is_sample_data = $2, updated_at = $3 WHERE id = $4",
          [item.listingDate, false, now, ipo.id]
        );
      }

      const terms = await client.queryOne("SELECT id FROM issue_terms WHERE ipo_id = $1", [ipo.id]);
      if (!terms) {
        await client.execute(
          "INSERT INTO issue_terms (id, ipo_id, price_band_low, price_band_high, updated_at) VALUES ($1, $2, $3, $3, $4)",
          [newId(), ipo.id, item.issuePrice, now]
        );
      }

      const diffPct = Math.round(((item.listingOpenPrice - item.issuePrice) / item.issuePrice) * 10000) / 100;
      const lr = await client.queryOne<{ id: string }>(
        "SELECT id FROM listing_result WHERE ipo_id = $1",
        [ipo.id]
      );
      if (!lr) {
        await client.execute(
          `INSERT INTO listing_result (id, ipo_id, exchange, listing_date, issue_price, listing_open_price, day_one_close_price, listing_diff_pct, day_one_close_diff_pct, source, source_url, as_of)
           VALUES ($1, $2, 'NSE', $3, $4, $5, $5, $6, $6, 'IPOWatch (live)', $7, $8)`,
          [newId(), ipo.id, item.listingDate, item.issuePrice, item.listingOpenPrice, diffPct, IPOWATCH_LISTED_URL, now]
        );
      } else {
        await client.execute(
          `UPDATE listing_result SET listing_date = COALESCE($1, listing_date), issue_price = $2,
           listing_open_price = $3, day_one_close_price = $3, listing_diff_pct = $4, day_one_close_diff_pct = $4,
           as_of = $5 WHERE id = $6`,
          [item.listingDate, item.issuePrice, item.listingOpenPrice, diffPct, now, lr.id]
        );
      }
      listedCount += 1;
    }
  } catch (err) {
    await upsertSourceHealth(
      client,
      "ipowatch_listed",
      "listing",
      false,
      err instanceof Error ? err.message : String(err)
    );
  }

  // Ensure glossary is always populated
  await seedGlossaryTerms(client);
  await cache.deletePrefix("api:ipos:");

  return {
    removed_sample_ipos: removedSample,
    calendar_ipos: rows.length,
    details_enriched: detailsEnriched,
    subscription_rows: subCount,
    financial_rows: finCount,
    peer_rows: peerCount,
    promoter_rows: promCount,
    risk_rows: riskCount,
    sebi_rhp_links_added: sebiLinks,
    live_listed_results: listedCount,
    synced_at: now,
  };
}
