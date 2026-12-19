import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { cache } from "../src/cache.js";
import { createDbClient, type DbClient, newId, nowIso } from "../src/db.js";
import { assertNeutralCopy, findBannedWords } from "../src/services/bannedWords.js";
import {
  describeAnchorBook,
  describeFinancialsTrend,
  describeGmpSummary,
  describeIssueStructure,
  describePeerComparison,
  describePriceAndLot,
  describePromoterHolding,
  describeReservationQuotas,
  describeRiskFactors,
  describeStatusAndDates,
  describeSubscriptionSummary,
  REQUIRED_DISCLAIMER,
} from "../src/services/descriptive.js";
import {
  parseIpoWatchListedHtml,
  parseSebiRhpHtml,
  parseZerodhaDetailHtml,
  parseZerodhaListHtml,
  seedGlossaryTerms,
} from "../src/services/liveSync.js";

describe("banned-word linter", () => {
  it("catches evaluative and verdict terms", () => {
    expect(findBannedWords("This IPO is overpriced and safe.").length).toBeGreaterThanOrEqual(2);
    expect(findBannedWords("Apply now for a listing gain.").length).toBeGreaterThanOrEqual(2);
  });

  it("allows neutral factual copy and required disclaimer", () => {
    assertNeutralCopy("Revenue grew 18% a year from FY22 to FY24.");
    assertNeutralCopy("P/E ratio is 28.40, above the peer median of 24.10.");
    assertNeutralCopy(REQUIRED_DISCLAIMER);
  });
});

describe("descriptive engine templates", () => {
  it("produces neutral factual copy across all templates", () => {
    assertNeutralCopy(
      describeStatusAndDates({
        status: "open",
        openDate: "2026-12-17",
        closeDate: "2026-12-21",
        listingDate: "2026-12-24",
      })
    );
    assertNeutralCopy(
      describePriceAndLot({
        priceBandLow: 404,
        priceBandHigh: 425,
        lotSize: 35,
        minInvestment: 14875,
      })
    );
    const structure = describeIssueStructure({
      totalIssueSizeCr: 1250,
      freshIssueSizeCr: 775,
      ofsSizeCr: 475,
      topProceedsLabel: "Debt repayment",
    });
    expect(structure).toContain("62% fresh issue");
    assertNeutralCopy(structure);
    assertNeutralCopy(
      describeSubscriptionSummary({
        totalTimes: 2.32,
        categoryTimes: { qib: 0.28, nii: 5.44, retail: 2.15 },
        source: "NSE",
      })
    );
    expect(
      describePeerComparison({ metricLabel: "P/E ratio", subjectValue: 32, peerMedian: 24 })
    ).toContain("above");
    expect(
      describePeerComparison({ metricLabel: "P/E ratio", subjectValue: 24.5, peerMedian: 24 })
    ).toContain("near");
    expect(
      describePeerComparison({ metricLabel: "P/E ratio", subjectValue: 18, peerMedian: 24 })
    ).toContain("below");
    assertNeutralCopy(
      describeAnchorBook({
        investorCount: 8,
        totalAmountCr: 337.5,
        lockin30d: "2027-01-19",
        lockin90d: "2027-03-20",
      })
    );
    assertNeutralCopy(describeGmpSummary({ gmpAmount: 38, gmpPercent: 11.6 }));
    assertNeutralCopy(describeReservationQuotas({ qibPct: 50, niiPct: 15, retailPct: 35 }));
    assertNeutralCopy(
      describeFinancialsTrend({
        firstFy: "FY22",
        lastFy: "FY25",
        firstRev: 400,
        lastRev: 700,
        firstPat: 30,
        lastPat: 75,
        yearSpan: 3,
      })
    );
    assertNeutralCopy(
      describePromoterHolding({
        prePct: 100,
        postPct: 85,
        maxPledgedPct: 0,
        totalCases: 2,
      })
    );
    assertNeutralCopy(describeRiskFactors(4, "customer concentration"));
  });
});

describe("live HTML parsers", () => {
  it("parses Zerodha list, detail td-header tables, SEBI, and IPOWatch HTML", () => {
    const listHtml = `
      <table><tr><th></th><th>Stock</th><th>IPO date</th><th>Listing date</th><th>Price range</th></tr>
      <tr><td></td><td><a href="/ipo/463795/carlsberg-india">CARLINDIA Mainboard Carlsberg India</a></td>
      <td>2026-12-24 17th – 21st Dec 2026</td><td>24 Dec 2026</td><td>₹404 – ₹425</td></tr></table>
      <table></table><table></table>`;
    const rows = parseZerodhaListHtml(listHtml);
    expect(rows).toHaveLength(1);
    expect(rows[0].nseSymbol).toBe("CARLINDIA");

    const detailHtml = `
      <div>Price range</div><div>₹404 – ₹425</div>
      <div>Lot size</div><div>35</div><div>— ₹14875</div>
      <div>Issue size</div><div>3673cr</div>
      <a href="https://nsearchives.nseindia.com/content/ipo/RHP_CARLINDIA.zip">Download prospectus (PDF)</a>
      <p>The entire ₹3,672.80 crore IPO is an Offer for Sale (OFS).</p>
      <table><tr><td>Particulars</td><td>March 2026</td><td>March 2025</td></tr>
      <tr><td>Net Worth</td><td>2,225.82</td><td>2,274.17</td></tr>
      <tr><td>Total Borrowings</td><td>0.96</td><td>33.37</td></tr></table>
      <table><tr><td>Company</td><td>Revenue</td><td>EPS</td><td>P/E</td><td>RoNW (%)</td></tr>
      <tr><td>Carlsberg India</td><td>8,708.79</td><td>9.28</td><td>NA</td><td>24.87%</td></tr>
      <tr><td>United Breweries</td><td>17,463.49</td><td>15.63</td><td>83.31</td><td>9.14%</td></tr></table>
      <table><tr><td>Shareholder Category</td><td>Pre-Offer Holding (%)</td><td>Post-Offer Holding (%)</td></tr>
      <tr><td>Promoter & Promoter group</td><td>100.00%</td><td>85.00%</td></tr></table>
      <table><tr><th>Category</th><th>Reserved</th><th>Applied</th><th>Sub</th></tr>
      <tr><td>Total</td><td>604.93</td><td>1404.01</td><td>2.32x</td></tr></table>
      <h3>Risks</h3><ul>
        <li>Over 69% of sales depend on Tuborg Strong.</li>
        <li>Top 7 states generated 90% of sales.</li>
      </ul>`;
    const detail = parseZerodhaDetailHtml(detailHtml, "Carlsberg India");
    expect(detail.lotSize).toBe(35);
    expect(detail.ofsSizeCr).toBe(3672.8);
    expect(detail.financials).toHaveLength(2);
    expect(detail.peers).toHaveLength(2);
    expect(detail.promoters).toHaveLength(1);
    expect(detail.subscriptions[0].times).toBe(2.32);
    expect(detail.risks[0].reviewStatus).toBe("pending");
    expect(detail.risks[1].reviewStatus).toBe("approved");

    const sebi = parseSebiRhpHtml(
      `<table><tr><th>Date</th><th>Title</th></tr><tr><td>Dec 14, 2026</td><td><a href="/filings/c.html">Carlsberg India Limited - RHP</a></td></tr></table>`
    );
    expect(sebi).toHaveLength(1);

    const iw = parseIpoWatchListedHtml(
      `<table></table><table><tr><th>C</th><th>D</th><th>I</th><th>L</th><th>G</th><th>R</th></tr>
      <tr><td>Atomberg</td><td>18 Dec 2026</td><td>₹127</td><td>₹166</td><td>+39</td><td>+30.71%</td></tr></table>`
    );
    expect(iw[0].listingOpenPrice).toBe(166);
  });
});

describe("Fastify /v1 API integration", () => {
  let client: DbClient;
  let app: FastifyInstance;
  let pendingRiskId = "";

  beforeAll(async () => {
    cache.clearMemory();
    client = createDbClient("sqlite::memory:");
    await client.initSchema();
    await seedGlossaryTerms(client);

    const cid = newId();
    const iid = newId();
    const now = nowIso();
    await client.execute(
      "INSERT INTO company (id, name, slug, sector, created_at, updated_at) VALUES ($1, 'Carlsberg India', 'carlsberg-india', 'Beverages', $2, $2)",
      [cid, now]
    );
    await client.execute(
      `INSERT INTO ipo (id, company_id, slug, nse_symbol, status, board_type, issue_type, open_date, close_date, listing_date, is_sample_data, created_at, updated_at)
       VALUES ($1, $2, 'carlsberg-india', 'CARLINDIA', 'open', 'mainboard', 'book_built', '2026-12-17', '2026-12-21', '2026-12-24', 0, $3, $3)`,
      [iid, cid, now]
    );
    await client.execute(
      `INSERT INTO issue_terms (id, ipo_id, price_band_low, price_band_high, lot_size, min_investment_retail, total_issue_size_cr, fresh_issue_size_cr, ofs_size_cr, qib_quota_pct, nii_quota_pct, retail_quota_pct, updated_at)
       VALUES ($1, $2, 404, 425, 35, 14875, 3673, 0, 3673, 50, 15, 35, $3)`,
      [newId(), iid, now]
    );
    await client.execute(
      `INSERT INTO subscription_snapshot (id, ipo_id, timestamp, bidding_day, category, times, source, created_at)
       VALUES ($1, $2, $3, 1, 'total', 2.32, 'NSE', $3)`,
      [newId(), iid, now]
    );
    await client.execute(
      `INSERT INTO listing_result (id, ipo_id, exchange, listing_date, issue_price, listing_open_price, day_one_close_price, listing_diff_pct, day_one_close_diff_pct, source, as_of)
       VALUES ($1, $2, 'NSE', '2026-12-18', 127, 166, 166, 30.71, 30.71, 'IPOWatch (live)', $3)`,
      [newId(), iid, now]
    );
    pendingRiskId = newId();
    await client.execute(
      `INSERT INTO risk_factor (id, ipo_id, category, title, summary, review_status, created_at)
       VALUES ($1, $2, 'customer_concentration', 'Brand reliance', 'Tuborg Strong accounts for 69% of sales.', 'pending', $3)`,
      [pendingRiskId, iid, now]
    );

    app = await buildApp(client);
  });

  afterAll(async () => {
    await app.close();
    await client.close();
  });

  it("serves health, ipos list/detail, compare, past-ipos, glossary, registrars", async () => {
    const health = await app.inject({ method: "GET", url: "/v1/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().status).toBe("ok");

    const list = await app.inject({ method: "GET", url: "/v1/ipos?status=open" });
    expect(list.statusCode).toBe(200);
    expect(list.json().total).toBe(1);

    const detail = await app.inject({ method: "GET", url: "/v1/ipos/carlsberg-india" });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().nse_symbol).toBe("CARLINDIA");
    expect(detail.json().disclaimer).toBe(REQUIRED_DISCLAIMER);

    const cmp = await app.inject({ method: "GET", url: "/v1/compare?ids=carlsberg-india" });
    expect(cmp.statusCode).toBe(200);
    expect(cmp.json().count).toBe(1);

    const past = await app.inject({ method: "GET", url: "/v1/past-ipos" });
    expect(past.statusCode).toBe(200);
    expect(past.json().total).toBe(1);

    const glossary = await app.inject({ method: "GET", url: "/v1/glossary?q=OFS" });
    expect(glossary.statusCode).toBe(200);
    expect(glossary.json().length).toBeGreaterThanOrEqual(1);

    const regs = await app.inject({ method: "GET", url: "/v1/registrars" });
    expect(regs.statusCode).toBe(200);
    expect(regs.json().items.length).toBeGreaterThanOrEqual(3);
  });

  it("enforces review queue banned-word gate and publishes approved risks", async () => {
    const bad = await app.inject({
      method: "PATCH",
      url: `/v1/review/risks/${pendingRiskId}`,
      payload: { review_status: "approved", summary: "Strong and safe product." },
    });
    expect(bad.statusCode).toBe(422);

    const ok = await app.inject({
      method: "PATCH",
      url: `/v1/review/risks/${pendingRiskId}`,
      payload: { review_status: "approved", summary: "One flagship product forms 69% of sales." },
    });
    expect(ok.statusCode).toBe(200);

    const risks = await app.inject({ method: "GET", url: "/v1/ipos/carlsberg-india/risks" });
    expect(risks.json().items).toHaveLength(1);
  });

  it("handles auth register/login/me, watchlist, and alerts lifecycle", async () => {
    const unauth = await app.inject({ method: "GET", url: "/v1/watchlist" });
    expect(unauth.statusCode).toBe(401);

    const reg = await app.inject({
      method: "POST",
      url: "/v1/auth/register",
      payload: { email: "test@example.com", password: "password123", display_name: "Tester" },
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().access_token;
    const headers = { authorization: `Bearer ${token}` };

    const me = await app.inject({ method: "GET", url: "/v1/auth/me", headers });
    expect(me.statusCode).toBe(200);

    const addWl = await app.inject({
      method: "POST",
      url: "/v1/watchlist/carlsberg-india",
      headers,
    });
    expect(addWl.statusCode).toBe(201);

    const al = await app.inject({
      method: "POST",
      url: "/v1/alerts",
      headers,
      payload: { ipo_id: "carlsberg-india", alert_type: "closing" },
    });
    expect(al.statusCode).toBe(201);
    const aid = al.json().id;

    const patchAl = await app.inject({
      method: "PATCH",
      url: `/v1/alerts/${aid}`,
      headers,
      payload: { is_enabled: false },
    });
    expect(patchAl.json().is_enabled).toBe(false);

    expect((await app.inject({ method: "DELETE", url: `/v1/alerts/${aid}`, headers })).statusCode).toBe(200);
    expect(
      (await app.inject({ method: "DELETE", url: "/v1/watchlist/carlsberg-india", headers })).statusCode
    ).toBe(200);
  });
});
