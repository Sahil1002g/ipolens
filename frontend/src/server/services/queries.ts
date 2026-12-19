import {
  type DbClient,
  toBool,
  toDateOnly,
  toIso,
  toJsonArray,
  toNum,
} from "../db";
import {
  describeAnchorBook,
  describeFinancialsTrend,
  describeGmpSummary,
  describeIssueSplit,
  describeIssueStructure,
  describePeerComparison,
  describePriceAndLot,
  describePromoterHolding,
  describeReservationQuotas,
  describeRiskFactors,
  describeStatusAndDates,
  describeSubscriptionSummary,
  GMP_DISCLAIMER,
  REQUIRED_DISCLAIMER,
} from "./descriptive";
import { computeMedian } from "./parseUtils";

export async function findIpo(client: DbClient, idOrSlug: string) {
  return client.queryOne(
    `SELECT i.*, c.name AS company_name, c.sector, c.industry, c.headquarters, c.description,
            t.face_value, t.price_band_low, t.price_band_high, t.lot_size, t.min_investment_retail,
            t.max_retail_lots, t.total_issue_size_cr, t.fresh_issue_size_cr, t.ofs_size_cr,
            t.qib_quota_pct, t.nii_quota_pct, t.retail_quota_pct, t.employee_quota_pct,
            t.shareholder_quota_pct, t.use_of_proceeds
     FROM ipo i
     JOIN company c ON c.id = i.company_id
     LEFT JOIN issue_terms t ON t.ipo_id = i.id
     WHERE i.id = $1 OR i.slug = $1`,
    [idOrSlug]
  );
}

export async function buildSubscriptionSummary(client: DbClient, ipoId: string) {
  const rows = await client.query(
    `SELECT * FROM subscription_snapshot WHERE ipo_id = $1 ORDER BY timestamp DESC`,
    [ipoId]
  );
  if (rows.length === 0) {
    return {
      latest_timestamp: null,
      total_times: null,
      categories: [],
      source: null,
      source_url: null,
    };
  }
  const latestByCat = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const cat = String(row.category);
    if (!latestByCat.has(cat)) latestByCat.set(cat, row);
  }
  const order = ["qib", "nii", "retail", "employee", "shareholder", "total"];
  const categories = order
    .filter((cat) => latestByCat.has(cat))
    .map((cat) => {
      const r = latestByCat.get(cat)!;
      return {
        category: cat,
        times: toNum(r.times) ?? 0,
        shares_offered: toNum(r.shares_offered),
        shares_bid: toNum(r.shares_bid),
        applications: toNum(r.applications),
        timestamp: toIso(r.timestamp),
        bidding_day: toNum(r.bidding_day),
        source: String(r.source),
        source_url: r.source_url ? String(r.source_url) : null,
      };
    });
  const totalRow = latestByCat.get("total") ?? rows[0];
  return {
    latest_timestamp: toIso(totalRow.timestamp),
    total_times: latestByCat.has("total") ? toNum(latestByCat.get("total")!.times) : null,
    categories,
    source: String(totalRow.source),
    source_url: totalRow.source_url ? String(totalRow.source_url) : null,
  };
}

export async function latestProvenance(client: DbClient, ipoId: string) {
  const rows = await client.query(
    `SELECT * FROM data_provenance WHERE ipo_id = $1 ORDER BY fetched_at DESC`,
    [ipoId]
  );
  const seen = new Set<string>();
  const refs: Record<string, unknown>[] = [];
  for (const r of rows) {
    const field = String(r.field);
    if (seen.has(field)) continue;
    seen.add(field);
    refs.push({
      field,
      source: String(r.source),
      source_url: r.source_url ? String(r.source_url) : null,
      pdf_page: toNum(r.pdf_page),
      as_of: toIso(r.as_of),
      fetched_at: toIso(r.fetched_at),
    });
  }
  return refs;
}

export async function getRhpUrl(client: DbClient, ipoId: string): Promise<string | null> {
  const row = await client.queryOne<{ url: string }>(
    `SELECT url FROM source_document WHERE ipo_id = $1 AND doc_type IN ('rhp', 'drhp') LIMIT 1`,
    [ipoId]
  );
  return row?.url ?? null;
}

export function pageLink(baseUrl: string | null, page: number | null): string | null {
  if (!baseUrl) return null;
  if (page !== null && baseUrl.toLowerCase().endsWith(".pdf")) return `${baseUrl}#page=${page}`;
  return baseUrl;
}

export async function queryIpoDetail(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const sub = await buildSubscriptionSummary(client, ipoId);
  const provs = await latestProvenance(client, ipoId);
  const docs = await client.query("SELECT * FROM source_document WHERE ipo_id = $1", [ipoId]);

  const sources: Record<string, unknown>[] = docs.map((d) => ({
    source: "RHP / Exchange",
    title: String(d.title),
    url: String(d.url),
    doc_type: String(d.doc_type),
    fetched_at: toIso(d.fetched_at),
    as_of: toIso(d.fetched_at),
  }));
  const seenUrls = new Set(sources.map((s) => String(s.url)));
  for (const p of provs) {
    if (p.source_url && !seenUrls.has(String(p.source_url))) {
      sources.push({
        source: p.source,
        title: `${String(p.source)} — ${String(p.field).replaceAll("_", " ")}`,
        url: p.source_url,
        doc_type: "exchange_page",
        fetched_at: p.fetched_at,
        as_of: p.as_of,
      });
      seenUrls.add(String(p.source_url));
    }
  }

  const useOfProceeds = toJsonArray<{ label: string; amount_cr: number }>(ipo.use_of_proceeds);
  const topProceeds =
    useOfProceeds.length > 0
      ? [...useOfProceeds].sort((a, b) => Number(b.amount_cr) - Number(a.amount_cr))[0]?.label
      : null;

  const catTimes = Object.fromEntries(sub.categories.map((c) => [c.category, c.times]));
  const anchors = await client.query(
    "SELECT * FROM anchor_investor WHERE ipo_id = $1 ORDER BY amount_cr DESC",
    [ipoId]
  );
  const gmpRows = await client.query(
    "SELECT * FROM gmp_snapshot WHERE ipo_id = $1 ORDER BY timestamp ASC",
    [ipoId]
  );
  const latestGmp = gmpRows[gmpRows.length - 1];

  return {
    id: ipoId,
    slug: String(ipo.slug),
    company_name: String(ipo.company_name),
    sector: ipo.sector ? String(ipo.sector) : null,
    industry: ipo.industry ? String(ipo.industry) : null,
    headquarters: ipo.headquarters ? String(ipo.headquarters) : null,
    description: ipo.description ? String(ipo.description) : null,
    status: String(ipo.status),
    board_type: String(ipo.board_type),
    issue_type: String(ipo.issue_type),
    nse_symbol: ipo.nse_symbol ? String(ipo.nse_symbol) : null,
    bse_scrip_code: ipo.bse_scrip_code ? String(ipo.bse_scrip_code) : null,
    isin: ipo.isin ? String(ipo.isin) : null,
    exchanges: toJsonArray<string>(ipo.exchanges).length
      ? toJsonArray<string>(ipo.exchanges)
      : ["NSE", "BSE"],
    open_date: toDateOnly(ipo.open_date),
    close_date: toDateOnly(ipo.close_date),
    allotment_date: toDateOnly(ipo.allotment_date),
    refund_date: toDateOnly(ipo.refund_date),
    credit_date: toDateOnly(ipo.credit_date),
    listing_date: toDateOnly(ipo.listing_date),
    registrar_name: ipo.registrar_name ? String(ipo.registrar_name) : null,
    registrar_url: ipo.registrar_url ? String(ipo.registrar_url) : null,
    lead_managers: toJsonArray<string>(ipo.lead_managers),
    issue_terms: {
      face_value: toNum(ipo.face_value),
      price_band_low: toNum(ipo.price_band_low),
      price_band_high: toNum(ipo.price_band_high),
      lot_size: toNum(ipo.lot_size),
      min_investment_retail: toNum(ipo.min_investment_retail),
      max_retail_lots: toNum(ipo.max_retail_lots),
      total_issue_size_cr: toNum(ipo.total_issue_size_cr),
      fresh_issue_size_cr: toNum(ipo.fresh_issue_size_cr),
      ofs_size_cr: toNum(ipo.ofs_size_cr),
      qib_quota_pct: toNum(ipo.qib_quota_pct),
      nii_quota_pct: toNum(ipo.nii_quota_pct),
      retail_quota_pct: toNum(ipo.retail_quota_pct),
      employee_quota_pct: toNum(ipo.employee_quota_pct),
      shareholder_quota_pct: toNum(ipo.shareholder_quota_pct),
      use_of_proceeds: useOfProceeds,
    },
    subscription: sub,
    anchor_summary: {
      investor_count: anchors.length,
      total_amount_cr:
        anchors.length > 0
          ? Math.round(anchors.reduce((acc, a) => acc + (toNum(a.amount_cr) ?? 0), 0) * 100) / 100
          : null,
      total_shares:
        anchors.length > 0
          ? anchors.reduce((acc, a) => acc + (toNum(a.shares_allotted) ?? 0), 0)
          : null,
      anchor_price: toNum(anchors[0]?.price),
      lockin_30d_end_date: toDateOnly(anchors[0]?.lockin_30d_end_date),
      lockin_90d_end_date: toDateOnly(anchors[0]?.lockin_90d_end_date),
    },
    gmp_summary: {
      latest_amount: latestGmp ? toNum(latestGmp.gmp_amount) : null,
      latest_percent: latestGmp ? toNum(latestGmp.gmp_percent) : null,
      timestamp: latestGmp ? toIso(latestGmp.timestamp) : null,
      is_unofficial: true,
      disclaimer: GMP_DISCLAIMER,
      source: latestGmp ? String(latestGmp.source) : null,
      source_url: latestGmp?.source_url ? String(latestGmp.source_url) : null,
    },
    descriptive_lines: {
      dates: describeStatusAndDates({
        status: String(ipo.status),
        openDate: toDateOnly(ipo.open_date),
        closeDate: toDateOnly(ipo.close_date),
        listingDate: toDateOnly(ipo.listing_date),
      }),
      price_lot: describePriceAndLot({
        priceBandLow: toNum(ipo.price_band_low),
        priceBandHigh: toNum(ipo.price_band_high),
        lotSize: toNum(ipo.lot_size),
        minInvestment: toNum(ipo.min_investment_retail),
      }),
      issue_split: describeIssueSplit({
        totalIssueSizeCr: toNum(ipo.total_issue_size_cr),
        freshIssueSizeCr: toNum(ipo.fresh_issue_size_cr),
        ofsSizeCr: toNum(ipo.ofs_size_cr),
      }),
      issue_structure: describeIssueStructure({
        totalIssueSizeCr: toNum(ipo.total_issue_size_cr),
        freshIssueSizeCr: toNum(ipo.fresh_issue_size_cr),
        ofsSizeCr: toNum(ipo.ofs_size_cr),
        topProceedsLabel: topProceeds,
      }),
      subscription: describeSubscriptionSummary({
        totalTimes: sub.total_times,
        categoryTimes: catTimes,
        source: sub.source,
      }),
      reservation: describeReservationQuotas({
        qibPct: toNum(ipo.qib_quota_pct),
        niiPct: toNum(ipo.nii_quota_pct),
        retailPct: toNum(ipo.retail_quota_pct),
      }),
    },
    provenance: provs,
    sources,
    is_sample_data: toBool(ipo.is_sample_data),
    phase_status: {
      header_and_calendar: "phase_1_ready",
      subscription: "phase_1_ready",
      issue_structure: "phase_2_ready",
      anchor_book: "phase_2_ready",
      gmp: "phase_2_ready",
      financials: "phase_3_ready",
      valuation: "phase_3_ready",
      promoters: "phase_3_ready",
      risk_factors: "phase_3_ready",
    },
    disclaimer: REQUIRED_DISCLAIMER,
  };
}

export async function queryIpoAnchors(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const rows = await client.query(
    "SELECT * FROM anchor_investor WHERE ipo_id = $1 ORDER BY amount_cr DESC, investor_name ASC",
    [ipoId]
  );
  const provs = (await latestProvenance(client, ipoId)).filter((p) => p.field === "anchor_book");
  const totalAmount =
    rows.length > 0
      ? Math.round(rows.reduce((acc, r) => acc + (toNum(r.amount_cr) ?? 0), 0) * 100) / 100
      : null;
  const lock30 = toDateOnly(rows[0]?.lockin_30d_end_date);
  const lock90 = toDateOnly(rows[0]?.lockin_90d_end_date);
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describeAnchorBook({
      investorCount: rows.length,
      totalAmountCr: totalAmount,
      lockin30d: lock30,
      lockin90d: lock90,
    }),
    summary: {
      investor_count: rows.length,
      total_amount_cr: totalAmount,
      total_shares:
        rows.length > 0 ? rows.reduce((acc, r) => acc + (toNum(r.shares_allotted) ?? 0), 0) : null,
      anchor_price: toNum(rows[0]?.price),
      lockin_30d_end_date: lock30,
      lockin_90d_end_date: lock90,
      source: provs[0]?.source ?? null,
      source_url: provs[0]?.source_url ?? null,
      as_of: provs[0]?.as_of ?? null,
    },
    investors: rows.map((r) => ({
      id: String(r.id),
      investor_name: String(r.investor_name),
      amount_cr: toNum(r.amount_cr),
      shares_allotted: toNum(r.shares_allotted),
      price: toNum(r.price),
      pct_of_anchor_book: toNum(r.pct_of_anchor_book),
      lockin_30d_end_date: toDateOnly(r.lockin_30d_end_date),
      lockin_90d_end_date: toDateOnly(r.lockin_90d_end_date),
    })),
    provenance: provs,
  };
}

export async function queryIpoGmpHistory(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const rows = await client.query(
    "SELECT * FROM gmp_snapshot WHERE ipo_id = $1 ORDER BY timestamp ASC",
    [ipoId]
  );
  const latest = rows[rows.length - 1];
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describeGmpSummary({
      gmpAmount: latest ? toNum(latest.gmp_amount) : null,
      gmpPercent: latest ? toNum(latest.gmp_percent) : null,
    }),
    latest: {
      latest_amount: latest ? toNum(latest.gmp_amount) : null,
      latest_percent: latest ? toNum(latest.gmp_percent) : null,
      timestamp: latest ? toIso(latest.timestamp) : null,
      is_unofficial: true,
      disclaimer: GMP_DISCLAIMER,
      source: latest ? String(latest.source) : null,
      source_url: latest?.source_url ? String(latest.source_url) : null,
    },
    history: rows.map((r) => ({
      timestamp: toIso(r.timestamp),
      gmp_amount: toNum(r.gmp_amount) ?? 0,
      gmp_percent: toNum(r.gmp_percent),
      is_unofficial: true,
      disclaimer: GMP_DISCLAIMER,
      source: String(r.source),
      source_url: r.source_url ? String(r.source_url) : null,
    })),
    is_unofficial: true,
    disclaimer: GMP_DISCLAIMER,
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "gmp"),
  };
}

export async function queryIpoFinancials(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const rows = await client.query(
    "SELECT * FROM financials_yearly WHERE company_id = $1 ORDER BY fiscal_year ASC",
    [String(ipo.company_id)]
  );
  const years = rows.map((r) => ({
    fiscal_year: String(r.fiscal_year),
    basis: String(r.basis),
    revenue_cr: toNum(r.revenue_cr),
    ebitda_cr: toNum(r.ebitda_cr),
    pat_cr: toNum(r.pat_cr),
    total_assets_cr: toNum(r.total_assets_cr),
    net_worth_cr: toNum(r.net_worth_cr),
    total_debt_cr: toNum(r.total_debt_cr),
    operating_cash_flow_cr: toNum(r.operating_cash_flow_cr),
    roe_pct: toNum(r.roe_pct),
    ebitda_margin_pct: toNum(r.ebitda_margin_pct),
    pat_margin_pct: toNum(r.pat_margin_pct),
    pdf_page: toNum(r.pdf_page),
  }));
  const first = years[0];
  const last = years[years.length - 1];
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describeFinancialsTrend({
      firstFy: first?.fiscal_year ?? null,
      lastFy: last?.fiscal_year ?? null,
      firstRev: first?.revenue_cr ?? null,
      lastRev: last?.revenue_cr ?? null,
      firstPat: first?.pat_cr ?? null,
      lastPat: last?.pat_cr ?? null,
      yearSpan: years.length >= 2 ? years.length - 1 : 0,
    }),
    years,
    latest_tiles: {
      total_debt_cr: last?.total_debt_cr ?? null,
      roe_pct: last?.roe_pct ?? null,
      operating_cash_flow_cr: last?.operating_cash_flow_cr ?? null,
      net_worth_cr: last?.net_worth_cr ?? null,
    },
    rhp_url: await getRhpUrl(client, ipoId),
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "financials"),
  };
}

export async function queryIpoValuation(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const rows = await client.query(
    "SELECT * FROM peer_valuation WHERE ipo_id = $1 ORDER BY is_subject_company DESC, peer_name ASC",
    [ipoId]
  );
  const peers = rows.map((r) => ({
    peer_name: String(r.peer_name),
    ticker: r.ticker ? String(r.ticker) : null,
    is_subject_company: toBool(r.is_subject_company),
    pe_ratio: toNum(r.pe_ratio),
    ps_ratio: toNum(r.ps_ratio),
    ev_ebitda: toNum(r.ev_ebitda),
    roe_pct: toNum(r.roe_pct),
    debt_to_equity: toNum(r.debt_to_equity),
    market_cap_cr: toNum(r.market_cap_cr),
    as_of: toIso(r.as_of),
    source: r.source ? String(r.source) : null,
  }));
  const listed = peers.filter((p) => !p.is_subject_company);
  const subject = peers.find((p) => p.is_subject_company);
  const medians: Record<string, number | null> = {
    pe_ratio: computeMedian(listed.map((p) => p.pe_ratio).filter((v): v is number => v !== null)),
    ps_ratio: computeMedian(listed.map((p) => p.ps_ratio).filter((v): v is number => v !== null)),
    ev_ebitda: computeMedian(listed.map((p) => p.ev_ebitda).filter((v): v is number => v !== null)),
    roe_pct: computeMedian(listed.map((p) => p.roe_pct).filter((v): v is number => v !== null)),
    debt_to_equity: computeMedian(
      listed.map((p) => p.debt_to_equity).filter((v): v is number => v !== null)
    ),
  };
  const summaryLines: Record<string, string> = {};
  if (subject) {
    for (const [k, label] of [
      ["pe_ratio", "P/E ratio"],
      ["ps_ratio", "P/S ratio"],
      ["ev_ebitda", "EV/EBITDA"],
    ] as const) {
      const sv = subject[k];
      const mv = medians[k];
      if (sv !== null && mv !== null) {
        summaryLines[k] = describePeerComparison({
          metricLabel: label,
          subjectValue: sv,
          peerMedian: mv,
        });
      }
    }
  }
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_lines: summaryLines,
    peers,
    peer_medians: medians,
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "peer_valuation"),
  };
}

export async function queryIpoPromoters(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const holdingRows = await client.query(
    "SELECT * FROM promoter_holding WHERE ipo_id = $1 ORDER BY pre_issue_pct DESC",
    [ipoId]
  );
  const litRows = await client.query(
    "SELECT * FROM litigation_item WHERE ipo_id = $1 ORDER BY case_count DESC",
    [ipoId]
  );
  const preTotal =
    holdingRows.length > 0
      ? Math.round(holdingRows.reduce((a, r) => a + (toNum(r.pre_issue_pct) ?? 0), 0) * 100) / 100
      : null;
  const postTotal =
    holdingRows.length > 0
      ? Math.round(holdingRows.reduce((a, r) => a + (toNum(r.post_issue_pct) ?? 0), 0) * 100) / 100
      : null;
  const pledgedVals = holdingRows
    .map((r) => toNum(r.pledged_pct))
    .filter((v): v is number => v !== null);
  const maxPledged = pledgedVals.length > 0 ? Math.max(...pledgedVals) : null;
  const totalCases = litRows.reduce((a, r) => a + (toNum(r.case_count) ?? 0), 0);
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describePromoterHolding({
      prePct: preTotal,
      postPct: postTotal,
      maxPledgedPct: maxPledged,
      totalCases,
    }),
    pre_issue_total_pct: preTotal,
    post_issue_total_pct: postTotal,
    max_pledged_pct: maxPledged,
    total_litigation_cases: totalCases,
    holdings: holdingRows.map((r) => ({
      holder_name: String(r.holder_name),
      holder_type: String(r.holder_type),
      pre_issue_pct: toNum(r.pre_issue_pct),
      post_issue_pct: toNum(r.post_issue_pct),
      pledged_pct: toNum(r.pledged_pct),
      pdf_page: toNum(r.pdf_page),
    })),
    litigation: litRows.map((r) => ({
      party_type: String(r.party_type),
      category: String(r.category),
      case_count: toNum(r.case_count) ?? 0,
      amount_involved_cr: toNum(r.amount_involved_cr),
      summary: r.summary ? String(r.summary) : null,
      pdf_page: toNum(r.pdf_page),
    })),
    rhp_url: await getRhpUrl(client, ipoId),
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "promoters"),
  };
}

export async function queryIpoRisks(client: DbClient, idOrSlug: string) {
  const ipo = await findIpo(client, idOrSlug);
  if (!ipo) return null;
  const ipoId = String(ipo.id);
  const rhpUrl = await getRhpUrl(client, ipoId);
  const rows = await client.query(
    `SELECT * FROM risk_factor WHERE ipo_id = $1 AND review_status = 'approved' ORDER BY pdf_page ASC`,
    [ipoId]
  );
  const counts: Record<string, number> = {};
  const items = rows.map((r) => {
    const cat = String(r.category);
    counts[cat] = (counts[cat] ?? 0) + 1;
    const page = toNum(r.pdf_page);
    return {
      id: String(r.id),
      category: cat,
      title: r.title ? String(r.title) : null,
      summary: String(r.summary),
      pdf_page: page,
      review_status: String(r.review_status),
      rhp_page_url: pageLink(rhpUrl, page),
    };
  });
  const topCat = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]?.replaceAll("_", " ");
  return {
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describeRiskFactors(items.length, topCat),
    category_counts: counts,
    items,
    rhp_url: rhpUrl,
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "risk_factors"),
  };
}
