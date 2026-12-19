import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type DbClient, newId, nowIso } from "../src/server/db";
import { assertNeutralCopy, findBannedWords } from "../src/server/services/bannedWords";
import {
  describeIssueStructure,
  describePeerComparison,
  REQUIRED_DISCLAIMER,
} from "../src/server/services/descriptive";
import {
  parseZerodhaDetailHtml,
  parseZerodhaListHtml,
  seedGlossaryTerms,
} from "../src/server/services/liveSync";
import { queryIpoDetail, queryIpoRisks } from "../src/server/services/queries";

describe("Next.js full-stack server modules", () => {
  let client: DbClient;

  beforeAll(async () => {
    client = createDbClient("sqlite::memory:");
    await client.initSchema();
    await seedGlossaryTerms(client);
  });

  afterAll(async () => {
    await client.close();
  });

  it("enforces banned-word linting and neutral templates", () => {
    expect(findBannedWords("This IPO is overpriced and safe.").length).toBeGreaterThanOrEqual(2);
    assertNeutralCopy(REQUIRED_DISCLAIMER);
    assertNeutralCopy(
      describeIssueStructure({
        totalIssueSizeCr: 1000,
        freshIssueSizeCr: 620,
        ofsSizeCr: 380,
        topProceedsLabel: "Debt repayment",
      })
    );
    expect(
      describePeerComparison({ metricLabel: "P/E ratio", subjectValue: 30, peerMedian: 22 })
    ).toContain("above");
  });

  it("parses live HTML tables and flags evaluative risks as pending", () => {
    const rows = parseZerodhaListHtml(`
      <table><tr><th></th><th>Stock</th><th>IPO date</th><th>Listing date</th><th>Price range</th></tr>
      <tr><td></td><td><a href="/ipo/463795/carlsberg-india">CARLINDIA Mainboard Carlsberg India</a></td>
      <td>2026-12-24 17th – 21st Dec 2026</td><td>24 Dec 2026</td><td>₹404 – ₹425</td></tr></table>
      <table></table><table></table>`);
    expect(rows).toHaveLength(1);

    const detail = parseZerodhaDetailHtml(
      `<div>Lot size</div><div>35</div><div>— ₹14875</div>
       <h3>Risks</h3><ul><li>Tuborg Strong forms 69% of sales.</li><li>Top 7 states form 90% of sales.</li></ul>`,
      "Carlsberg India"
    );
    expect(detail.lotSize).toBe(35);
    expect(detail.risks[0].reviewStatus).toBe("pending");
    expect(detail.risks[1].reviewStatus).toBe("approved");
  });

  it("queries IPO detail and excludes pending risks publicly", async () => {
    const cid = newId();
    const iid = newId();
    const now = nowIso();
    await client.execute(
      "INSERT INTO company (id, name, slug, created_at, updated_at) VALUES ($1, 'Carlsberg India', 'carlsberg-india', $2, $2)",
      [cid, now]
    );
    await client.execute(
      `INSERT INTO ipo (id, company_id, slug, nse_symbol, status, board_type, issue_type, is_sample_data, created_at, updated_at)
       VALUES ($1, $2, 'carlsberg-india', 'CARLINDIA', 'open', 'mainboard', 'book_built', 0, $3, $3)`,
      [iid, cid, now]
    );
    await client.execute(
      "INSERT INTO risk_factor (id, ipo_id, category, summary, review_status, created_at) VALUES ($1, $2, 'other', 'Draft risk', 'pending', $3)",
      [newId(), iid, now]
    );
    await client.execute(
      "INSERT INTO risk_factor (id, ipo_id, category, summary, review_status, created_at) VALUES ($1, $2, 'regulatory', 'Approved factual risk.', 'approved', $3)",
      [newId(), iid, now]
    );

    const detail = await queryIpoDetail(client, "carlsberg-india");
    expect(detail?.nse_symbol).toBe("CARLINDIA");
    expect(detail?.disclaimer).toBe(REQUIRED_DISCLAIMER);

    const risks = await queryIpoRisks(client, "carlsberg-india");
    expect(risks?.items).toHaveLength(1);
    expect(risks?.items[0].summary).toBe("Approved factual risk.");
  });
});
