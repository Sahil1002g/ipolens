import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { cache } from "./cache.js";
import { config } from "./config.js";
import { REGISTRAR_LINKS } from "./data/glossary.js";
import {
  db as defaultDb,
  type DbClient,
  newId,
  nowIso,
  toBool,
  toDateOnly,
  toIso,
  toJsonArray,
  toNum,
} from "./db.js";
import {
  createAccessToken,
  hashPassword,
  requireUser,
  verifyPassword,
} from "./services/auth.js";
import { assertNeutralCopy } from "./services/bannedWords.js";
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
} from "./services/descriptive.js";
import { syncLiveData } from "./services/liveSync.js";
import { computeMedian } from "./services/parseUtils.js";

async function findIpo(client: DbClient, idOrSlug: string) {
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

async function buildSubscriptionSummary(client: DbClient, ipoId: string) {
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

async function latestProvenance(client: DbClient, ipoId: string) {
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

async function getRhpUrl(client: DbClient, ipoId: string): Promise<string | null> {
  const row = await client.queryOne<{ url: string }>(
    `SELECT url FROM source_document WHERE ipo_id = $1 AND doc_type IN ('rhp', 'drhp') LIMIT 1`,
    [ipoId]
  );
  return row?.url ?? null;
}

function pageLink(baseUrl: string | null, page: number | null): string | null {
  if (!baseUrl) return null;
  if (page !== null && baseUrl.toLowerCase().endsWith(".pdf")) {
    return `${baseUrl}#page=${page}`;
  }
  return baseUrl;
}

export async function buildApp(client: DbClient = defaultDb): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  app.get("/", async () => ({
    name: "IPOLens API (Node.js)",
    runtime: "nodejs",
    database: client.isPostgres ? "postgresql" : "sqlite",
    api_v1: "/v1/ipos",
    disclaimer: REQUIRED_DISCLAIMER,
  }));

  // --- Health & Sources ---
  app.get("/v1/health", async () => {
    const dbOk = await client.ping();
    return {
      status: dbOk ? "ok" : "degraded",
      database: dbOk ? "ok" : "error",
      database_engine: client.isPostgres ? "postgresql" : "sqlite",
      environment: config.environment,
      timestamp: nowIso(),
    };
  });

  app.get("/v1/sources/status", async () => {
    const rows = await client.query("SELECT * FROM source_health ORDER BY provider ASC");
    return {
      enabled_scrapers: [...config.enabledScrapers].sort(),
      calendar_priority: config.calendarPriority,
      subscription_priority: config.subscriptionPriority,
      anchor_priority: config.anchorPriority,
      gmp_priority: config.gmpPriority,
      health: rows.map((r) => ({
        provider: String(r.provider),
        data_type: String(r.data_type),
        enabled: config.enabledScrapers.has(String(r.provider)),
        consecutive_failures: toNum(r.consecutive_failures) ?? 0,
        last_success_at: toIso(r.last_success_at),
        last_failure_at: toIso(r.last_failure_at),
        last_error: r.last_error ? String(r.last_error) : null,
        alert_sent_at: toIso(r.alert_sent_at),
      })),
    };
  });

  // --- Auth ---
  app.post("/v1/auth/register", async (req, reply) => {
    const schema = z.object({
      email: z.string().email().max(255),
      password: z.string().min(6).max(128),
      display_name: z.string().max(128).optional(),
      locale: z.enum(["en", "hi"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ detail: parsed.error.issues[0]?.message });
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await client.queryOne("SELECT id FROM app_user WHERE email = $1", [email]);
    if (existing) return reply.code(409).send({ detail: "Email is already registered" });

    const id = newId();
    const locale = parsed.data.locale ?? "en";
    await client.execute(
      `INSERT INTO app_user (id, email, hashed_password, display_name, locale, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        email,
        hashPassword(parsed.data.password),
        parsed.data.display_name?.trim() || null,
        locale,
        true,
        nowIso(),
      ]
    );
    return reply.code(201).send({
      access_token: createAccessToken(id, email),
      token_type: "bearer",
      user: {
        id,
        email,
        display_name: parsed.data.display_name?.trim() || null,
        locale,
      },
    });
  });

  app.post("/v1/auth/login", async (req, reply) => {
    const schema = z.object({ email: z.string(), password: z.string() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ detail: "Invalid login payload" });
    const email = parsed.data.email.trim().toLowerCase();
    const row = await client.queryOne<{
      id: string;
      email: string;
      hashed_password: string;
      display_name: string | null;
      locale: string;
    }>("SELECT id, email, hashed_password, display_name, locale FROM app_user WHERE email = $1", [
      email,
    ]);
    if (!row || !verifyPassword(parsed.data.password, row.hashed_password)) {
      return reply.code(401).send({ detail: "Invalid email or password" });
    }
    return {
      access_token: createAccessToken(row.id, row.email),
      token_type: "bearer",
      user: {
        id: row.id,
        email: row.email,
        display_name: row.display_name,
        locale: row.locale,
      },
    };
  });

  app.get("/v1/auth/me", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    return user;
  });

  // --- IPO List & Detail ---
  app.get("/v1/ipos", async (req) => {
    const query = req.query as { status?: string; q?: string };
    const statusFilter = query.status?.trim().toLowerCase() || null;
    const search = query.q?.trim().toLowerCase() || "";
    const cacheKey = `api:ipos:list:${statusFilter || "all"}:${search}`;
    const cached = await cache.getJson(cacheKey);
    if (cached) return cached;

    const params: unknown[] = [];
    let where = "";
    if (statusFilter && ["open", "upcoming", "closed", "listed"].includes(statusFilter)) {
      params.push(statusFilter);
      where = `WHERE i.status = $1`;
    }

    const rows = await client.query(
      `SELECT i.*, c.name AS company_name, c.sector,
              t.price_band_low, t.price_band_high, t.lot_size, t.min_investment_retail, t.total_issue_size_cr
       FROM ipo i
       JOIN company c ON c.id = i.company_id
       LEFT JOIN issue_terms t ON t.ipo_id = i.id
       ${where}
       ORDER BY i.open_date DESC, i.slug ASC`,
      params
    );

    const items: Record<string, unknown>[] = [];
    for (const r of rows) {
      if (search) {
        const hay = [r.company_name, r.sector, r.nse_symbol, r.bse_scrip_code]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) continue;
      }
      const sub = await buildSubscriptionSummary(client, String(r.id));
      const provs = await latestProvenance(client, String(r.id));
      const calProv = (provs.find((p) => p.field === "calendar_dates") ?? provs[0]) as
        | Record<string, unknown>
        | undefined;
      items.push({
        id: String(r.id),
        slug: String(r.slug),
        company_name: String(r.company_name),
        sector: r.sector ? String(r.sector) : null,
        status: String(r.status),
        board_type: String(r.board_type),
        issue_type: String(r.issue_type),
        nse_symbol: r.nse_symbol ? String(r.nse_symbol) : null,
        bse_scrip_code: r.bse_scrip_code ? String(r.bse_scrip_code) : null,
        exchanges: toJsonArray<string>(r.exchanges).length
          ? toJsonArray<string>(r.exchanges)
          : ["NSE", "BSE"],
        open_date: toDateOnly(r.open_date),
        close_date: toDateOnly(r.close_date),
        listing_date: toDateOnly(r.listing_date),
        price_band_low: toNum(r.price_band_low),
        price_band_high: toNum(r.price_band_high),
        lot_size: toNum(r.lot_size),
        min_investment_retail: toNum(r.min_investment_retail),
        total_issue_size_cr: toNum(r.total_issue_size_cr),
        subscription_summary: sub.categories.length > 0 ? sub : null,
        is_sample_data: toBool(r.is_sample_data),
        source: calProv?.source ?? null,
        source_url: calProv?.source_url ?? null,
        as_of: calProv?.as_of ?? null,
      });
    }

    const payload = {
      items,
      total: items.length,
      status_filter: statusFilter,
      disclaimer: REQUIRED_DISCLAIMER,
    };
    await cache.setJson(cacheKey, payload, config.cacheTtlDetailSeconds);
    return payload;
  });

  app.get("/v1/ipos/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const cacheKey = `api:ipos:detail:${id}`;
    const cached = await cache.getJson(cacheKey);
    if (cached) return cached;

    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });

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

    const payload = {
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

    await cache.setJson(cacheKey, payload, config.cacheTtlDetailSeconds);
    return payload;
  });

  app.get("/v1/ipos/:id/subscription", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
    const ipoId = String(ipo.id);
    const latest = await buildSubscriptionSummary(client, ipoId);
    const rows = await client.query(
      "SELECT * FROM subscription_snapshot WHERE ipo_id = $1 ORDER BY timestamp ASC, category ASC",
      [ipoId]
    );
    const catTimes = Object.fromEntries(latest.categories.map((c) => [c.category, c.times]));
    return {
      ipo_id: ipoId,
      slug: String(ipo.slug),
      summary_text: describeSubscriptionSummary({
        totalTimes: latest.total_times,
        categoryTimes: catTimes,
        source: latest.source,
      }),
      latest,
      history: rows.map((r) => ({
        category: String(r.category),
        times: toNum(r.times) ?? 0,
        shares_offered: toNum(r.shares_offered),
        shares_bid: toNum(r.shares_bid),
        applications: toNum(r.applications),
        timestamp: toIso(r.timestamp),
        bidding_day: toNum(r.bidding_day),
        source: String(r.source),
        source_url: r.source_url ? String(r.source_url) : null,
      })),
      provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "subscription"),
    };
  });

  app.get("/v1/ipos/:id/anchors", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
          rows.length > 0
            ? rows.reduce((acc, r) => acc + (toNum(r.shares_allotted) ?? 0), 0)
            : null,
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
  });

  app.get("/v1/ipos/:id/gmp-history", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
  });

  app.get("/v1/ipos/:id/financials", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
  });

  app.get("/v1/ipos/:id/valuation", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
  });

  app.get("/v1/ipos/:id/promoters", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
        ? Math.round(
            holdingRows.reduce((a, r) => a + (toNum(r.pre_issue_pct) ?? 0), 0) * 100
          ) / 100
        : null;
    const postTotal =
      holdingRows.length > 0
        ? Math.round(
            holdingRows.reduce((a, r) => a + (toNum(r.post_issue_pct) ?? 0), 0) * 100
          ) / 100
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
  });

  app.get("/v1/ipos/:id/risks", async (req, reply) => {
    const { id } = req.params as { id: string };
    const ipo = await findIpo(client, id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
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
  });

  // --- Compare, Past IPOs, Glossary, Registrars ---
  app.get("/v1/compare", async (req, reply) => {
    const rawIds = String((req.query as { ids?: string }).ids || "");
    const refs = rawIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (refs.length === 0) return reply.code(400).send({ detail: "Provide at least one IPO id or slug" });
    if (refs.length > 3) return reply.code(400).send({ detail: "Compare supports up to 3 IPOs at a time" });

    const items: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    for (const ref of refs) {
      const ipo = await findIpo(client, ref);
      if (!ipo) return reply.code(404).send({ detail: `IPO not found: ${ref}` });
      const ipoId = String(ipo.id);
      if (seen.has(ipoId)) continue;
      seen.add(ipoId);

      const total = toNum(ipo.total_issue_size_cr);
      const fresh = toNum(ipo.fresh_issue_size_cr);
      const freshPct =
        total && total > 0 && fresh !== null ? Math.round((fresh / total) * 1000) / 10 : null;
      const fin = await client.queryOne(
        "SELECT * FROM financials_yearly WHERE company_id = $1 ORDER BY fiscal_year DESC LIMIT 1",
        [String(ipo.company_id)]
      );
      const val = await client.queryOne(
        "SELECT * FROM peer_valuation WHERE ipo_id = $1 AND is_subject_company = $2 LIMIT 1",
        [ipoId, true]
      );
      const holds = await client.query("SELECT post_issue_pct FROM promoter_holding WHERE ipo_id = $1", [
        ipoId,
      ]);
      const lits = await client.query("SELECT case_count FROM litigation_item WHERE ipo_id = $1", [
        ipoId,
      ]);
      const sub = await buildSubscriptionSummary(client, ipoId);

      items.push({
        id: ipoId,
        slug: String(ipo.slug),
        company_name: String(ipo.company_name),
        sector: ipo.sector ? String(ipo.sector) : null,
        status: String(ipo.status),
        open_date: toDateOnly(ipo.open_date),
        close_date: toDateOnly(ipo.close_date),
        price_band_high: toNum(ipo.price_band_high),
        lot_size: toNum(ipo.lot_size),
        min_investment_retail: toNum(ipo.min_investment_retail),
        total_issue_size_cr: total,
        fresh_issue_pct: freshPct,
        ofs_pct: freshPct !== null ? Math.round((100 - freshPct) * 10) / 10 : null,
        latest_fy: fin?.fiscal_year ? String(fin.fiscal_year) : null,
        latest_revenue_cr: toNum(fin?.revenue_cr),
        latest_pat_cr: toNum(fin?.pat_cr),
        latest_roe_pct: toNum(fin?.roe_pct),
        latest_debt_cr: toNum(fin?.total_debt_cr),
        pe_ratio: toNum(val?.pe_ratio),
        ps_ratio: toNum(val?.ps_ratio),
        ev_ebitda: toNum(val?.ev_ebitda),
        total_subscription_times: sub.total_times,
        promoter_post_pct:
          holds.length > 0
            ? Math.round(holds.reduce((a, h) => a + (toNum(h.post_issue_pct) ?? 0), 0) * 10) / 10
            : null,
        litigation_cases: lits.reduce((a, l) => a + (toNum(l.case_count) ?? 0), 0),
      });
    }
    return { items, count: items.length, disclaimer: REQUIRED_DISCLAIMER };
  });

  app.get("/v1/past-ipos", async () => {
    const rows = await client.query(
      `SELECT lr.*, i.slug, c.name AS company_name, c.sector, t.total_issue_size_cr
       FROM listing_result lr
       JOIN ipo i ON i.id = lr.ipo_id
       JOIN company c ON c.id = i.company_id
       LEFT JOIN issue_terms t ON t.ipo_id = i.id
       ORDER BY lr.listing_date DESC`
    );
    const items: Record<string, unknown>[] = [];
    const diffs: number[] = [];
    for (const r of rows) {
      const sub = await buildSubscriptionSummary(client, String(r.ipo_id));
      const d = toNum(r.listing_diff_pct);
      if (d !== null) diffs.push(d);
      items.push({
        ipo_id: String(r.ipo_id),
        slug: String(r.slug),
        company_name: String(r.company_name),
        sector: r.sector ? String(r.sector) : null,
        exchange: String(r.exchange),
        listing_date: toDateOnly(r.listing_date),
        total_issue_size_cr: toNum(r.total_issue_size_cr),
        issue_price: toNum(r.issue_price),
        listing_open_price: toNum(r.listing_open_price),
        day_one_close_price: toNum(r.day_one_close_price),
        listing_diff_pct: d,
        day_one_close_diff_pct: toNum(r.day_one_close_diff_pct),
        total_subscription_times: sub.total_times,
        source: String(r.source),
        source_url: r.source_url ? String(r.source_url) : null,
        as_of: toIso(r.as_of),
      });
    }
    const med = computeMedian(diffs);
    const summaryText =
      med !== null
        ? `Showing ${items.length} past listed IPOs. Median listing-open change relative to issue price was ${med >= 0 ? "+" : ""}${med.toFixed(1)}%.`
        : `Showing ${items.length} past listed IPOs.`;
    return {
      items,
      total: items.length,
      median_listing_diff_pct: med,
      summary_text: summaryText,
      disclaimer: REQUIRED_DISCLAIMER,
    };
  });

  app.get("/v1/glossary", async (req) => {
    const q = String((req.query as { q?: string }).q || "")
      .trim()
      .toLowerCase();
    const rows = await client.query("SELECT * FROM glossary_term ORDER BY term_en ASC");
    return rows
      .filter((r) => {
        if (!q) return true;
        return (
          String(r.term_en).toLowerCase().includes(q) ||
          String(r.term_hi || "").toLowerCase().includes(q) ||
          String(r.short_definition_en).toLowerCase().includes(q)
        );
      })
      .map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        term_en: String(r.term_en),
        term_hi: r.term_hi ? String(r.term_hi) : null,
        short_definition_en: String(r.short_definition_en),
        short_definition_hi: r.short_definition_hi ? String(r.short_definition_hi) : null,
        example_en: r.example_en ? String(r.example_en) : null,
        example_hi: r.example_hi ? String(r.example_hi) : null,
      }));
  });

  app.get("/v1/registrars", async () => ({
    items: REGISTRAR_LINKS,
    disclaimer: REQUIRED_DISCLAIMER,
  }));

  // --- Review Queue ---
  app.get("/v1/review/queue", async () => {
    const rows = await client.query(
      `SELECT rf.*, i.slug AS ipo_slug, c.name AS company_name
       FROM risk_factor rf
       JOIN ipo i ON i.id = rf.ipo_id
       JOIN company c ON c.id = i.company_id
       WHERE rf.review_status = 'pending'
       ORDER BY rf.created_at DESC`
    );
    return {
      pending_risks: rows.map((r) => ({
        id: String(r.id),
        ipo_id: String(r.ipo_id),
        ipo_slug: String(r.ipo_slug),
        company_name: String(r.company_name),
        category: String(r.category),
        title: r.title ? String(r.title) : null,
        summary: String(r.summary),
        pdf_page: toNum(r.pdf_page),
        review_status: String(r.review_status),
        created_at: toIso(r.created_at),
      })),
      pending_count: rows.length,
      as_of: new Date().toISOString().slice(0, 10),
    };
  });

  app.patch("/v1/review/risks/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const schema = z.object({
      review_status: z.enum(["pending", "approved", "rejected"]),
      summary: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ detail: "Invalid review payload" });

    const existing = await client.queryOne<{ id: string; summary: string }>(
      "SELECT id, summary FROM risk_factor WHERE id = $1",
      [id]
    );
    if (!existing) return reply.code(404).send({ detail: "Risk factor not found" });

    const nextSummary = parsed.data.summary?.trim() ?? existing.summary;
    if (parsed.data.review_status === "approved") {
      try {
        assertNeutralCopy(nextSummary, "risk_factor.summary");
      } catch (err) {
        return reply.code(422).send({ detail: err instanceof Error ? err.message : String(err) });
      }
    }

    await client.execute("UPDATE risk_factor SET summary = $1, review_status = $2 WHERE id = $3", [
      nextSummary,
      parsed.data.review_status,
      id,
    ]);
    await cache.deletePrefix("api:ipos:");
    return { id, review_status: parsed.data.review_status, summary: nextSummary };
  });

  // --- Watchlist & Alerts ---
  app.get("/v1/watchlist", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const rows = await client.query(
      `SELECT w.id, w.ipo_id, w.created_at, i.slug, i.status, i.open_date, i.close_date, i.listing_date,
              c.name AS company_name, c.sector
       FROM watchlist w
       JOIN ipo i ON i.id = w.ipo_id
       JOIN company c ON c.id = i.company_id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [user.id]
    );
    return rows.map((r) => ({
      id: String(r.id),
      ipo_id: String(r.ipo_id),
      slug: String(r.slug),
      company_name: String(r.company_name),
      status: String(r.status),
      sector: r.sector ? String(r.sector) : null,
      open_date: toDateOnly(r.open_date),
      close_date: toDateOnly(r.close_date),
      listing_date: toDateOnly(r.listing_date),
      created_at: toIso(r.created_at),
    }));
  });

  app.post("/v1/watchlist/:ipoRef", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const { ipoRef } = req.params as { ipoRef: string };
    const ipo = await findIpo(client, ipoRef);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });

    const ex = await client.queryOne<{ id: string }>(
      "SELECT id FROM watchlist WHERE user_id = $1 AND ipo_id = $2",
      [user.id, String(ipo.id)]
    );
    const id = ex?.id ?? newId();
    if (!ex) {
      await client.execute(
        "INSERT INTO watchlist (id, user_id, ipo_id, created_at) VALUES ($1, $2, $3, $4)",
        [id, user.id, String(ipo.id), nowIso()]
      );
    }
    return reply.code(201).send({ id, ipo_id: String(ipo.id), slug: String(ipo.slug) });
  });

  app.delete("/v1/watchlist/:ipoRef", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const { ipoRef } = req.params as { ipoRef: string };
    const ipo = await findIpo(client, ipoRef);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });
    await client.execute("DELETE FROM watchlist WHERE user_id = $1 AND ipo_id = $2", [
      user.id,
      String(ipo.id),
    ]);
    return { removed: true, ipo_id: String(ipo.id) };
  });

  app.get("/v1/alerts", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const rows = await client.query(
      `SELECT a.*, i.slug AS ipo_slug, c.name AS company_name
       FROM alert a
       JOIN ipo i ON i.id = a.ipo_id
       JOIN company c ON c.id = i.company_id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
      [user.id]
    );
    return rows.map((r) => ({
      id: String(r.id),
      ipo_id: String(r.ipo_id),
      ipo_slug: String(r.ipo_slug),
      company_name: String(r.company_name),
      alert_type: String(r.alert_type),
      threshold_value: toNum(r.threshold_value),
      is_enabled: toBool(r.is_enabled),
      last_triggered_at: toIso(r.last_triggered_at),
      created_at: toIso(r.created_at),
    }));
  });

  app.post("/v1/alerts", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const schema = z.object({
      ipo_id: z.string(),
      alert_type: z.enum(["opening", "closing", "subscription_milestone", "allotment", "listing"]),
      threshold_value: z.number().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ detail: "Invalid alert payload" });
    const ipo = await findIpo(client, parsed.data.ipo_id);
    if (!ipo) return reply.code(404).send({ detail: "IPO not found" });

    const id = newId();
    const createdAt = nowIso();
    await client.execute(
      `INSERT INTO alert (id, user_id, ipo_id, alert_type, threshold_value, is_enabled, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        user.id,
        String(ipo.id),
        parsed.data.alert_type,
        parsed.data.threshold_value ?? null,
        true,
        createdAt,
      ]
    );
    return reply.code(201).send({
      id,
      ipo_id: String(ipo.id),
      ipo_slug: String(ipo.slug),
      company_name: String(ipo.company_name),
      alert_type: parsed.data.alert_type,
      threshold_value: parsed.data.threshold_value ?? null,
      is_enabled: true,
      last_triggered_at: null,
      created_at: createdAt,
    });
  });

  app.patch("/v1/alerts/:id", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const { id } = req.params as { id: string };
    const schema = z.object({
      is_enabled: z.boolean().optional(),
      threshold_value: z.number().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(422).send({ detail: "Invalid alert update" });
    const ex = await client.queryOne<{ id: string; is_enabled: boolean | number }>(
      "SELECT id, is_enabled FROM alert WHERE id = $1 AND user_id = $2",
      [id, user.id]
    );
    if (!ex) return reply.code(404).send({ detail: "Alert not found" });

    const nextEnabled = parsed.data.is_enabled ?? toBool(ex.is_enabled);
    await client.execute("UPDATE alert SET is_enabled = $1 WHERE id = $2", [nextEnabled, id]);
    return { id, is_enabled: nextEnabled };
  });

  app.delete("/v1/alerts/:id", async (req, reply) => {
    const user = await requireUser(client, req, reply);
    if (!user) return;
    const { id } = req.params as { id: string };
    await client.execute("DELETE FROM alert WHERE id = $1 AND user_id = $2", [id, user.id]);
    return { deleted: true, id };
  });

  // --- Live Sync ---
  app.post("/v1/sync/live", async (req, reply) => {
    const q = req.query as { max_details?: string; clear_sample?: string };
    const maxDetails = Math.min(30, Math.max(1, Number.parseInt(q.max_details || "12", 10) || 12));
    const clearSample = q.clear_sample !== "false";
    try {
      return await syncLiveData(client, { maxDetails, clearSample });
    } catch (err) {
      return reply
        .code(502)
        .send({ detail: `Live sync failed: ${err instanceof Error ? err.message : String(err)}` });
    }
  });

  return app;
}
