-- IPOLens PostgreSQL Schema (idempotent — safe to run repeatedly on any hosted Postgres DB)
-- Supports Neon, Supabase, Render Postgres, Railway, AWS RDS, Aiven, and local PostgreSQL 14+.

CREATE TABLE IF NOT EXISTS company (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  cin TEXT UNIQUE,
  sector TEXT,
  industry TEXT,
  headquarters TEXT,
  founded_year INTEGER,
  website TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ipo (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  nse_symbol TEXT,
  bse_scrip_code TEXT,
  isin TEXT,
  status TEXT NOT NULL DEFAULT 'upcoming',
  board_type TEXT NOT NULL DEFAULT 'mainboard',
  issue_type TEXT NOT NULL DEFAULT 'book_built',
  exchanges JSONB,
  open_date DATE,
  close_date DATE,
  allotment_date DATE,
  refund_date DATE,
  credit_date DATE,
  listing_date DATE,
  registrar_name TEXT,
  registrar_url TEXT,
  lead_managers JSONB,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_ipo_status ON ipo(status);
CREATE INDEX IF NOT EXISTS ix_ipo_nse_symbol ON ipo(nse_symbol);

CREATE TABLE IF NOT EXISTS issue_terms (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL UNIQUE REFERENCES ipo(id) ON DELETE CASCADE,
  face_value NUMERIC(12,2),
  price_band_low NUMERIC(12,2),
  price_band_high NUMERIC(12,2),
  lot_size INTEGER,
  min_investment_retail NUMERIC(14,2),
  max_retail_lots INTEGER,
  total_issue_size_cr NUMERIC(14,2),
  fresh_issue_size_cr NUMERIC(14,2),
  ofs_size_cr NUMERIC(14,2),
  total_shares BIGINT,
  fresh_shares BIGINT,
  ofs_shares BIGINT,
  qib_quota_pct NUMERIC(6,2),
  nii_quota_pct NUMERIC(6,2),
  retail_quota_pct NUMERIC(6,2),
  employee_quota_pct NUMERIC(6,2),
  shareholder_quota_pct NUMERIC(6,2),
  use_of_proceeds JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financials_yearly (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  fiscal_year TEXT NOT NULL,
  basis TEXT NOT NULL DEFAULT 'restated_consolidated',
  revenue_cr NUMERIC(14,2),
  ebitda_cr NUMERIC(14,2),
  pat_cr NUMERIC(14,2),
  total_assets_cr NUMERIC(14,2),
  net_worth_cr NUMERIC(14,2),
  total_debt_cr NUMERIC(14,2),
  operating_cash_flow_cr NUMERIC(14,2),
  roe_pct NUMERIC(8,2),
  ebitda_margin_pct NUMERIC(8,2),
  pat_margin_pct NUMERIC(8,2),
  pdf_page INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, fiscal_year)
);

CREATE TABLE IF NOT EXISTS peer_valuation (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  peer_name TEXT NOT NULL,
  ticker TEXT,
  is_subject_company BOOLEAN NOT NULL DEFAULT FALSE,
  pe_ratio NUMERIC(10,2),
  ps_ratio NUMERIC(10,2),
  ev_ebitda NUMERIC(10,2),
  roe_pct NUMERIC(8,2),
  debt_to_equity NUMERIC(10,2),
  market_cap_cr NUMERIC(14,2),
  as_of TIMESTAMPTZ,
  source TEXT
);

CREATE TABLE IF NOT EXISTS promoter_holding (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  holder_name TEXT NOT NULL,
  holder_type TEXT NOT NULL DEFAULT 'promoter',
  pre_issue_pct NUMERIC(6,2),
  post_issue_pct NUMERIC(6,2),
  pledged_pct NUMERIC(6,2),
  pdf_page INTEGER
);

CREATE TABLE IF NOT EXISTS litigation_item (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  party_type TEXT NOT NULL,
  category TEXT NOT NULL,
  case_count INTEGER NOT NULL DEFAULT 0,
  amount_involved_cr NUMERIC(14,2),
  summary TEXT,
  pdf_page INTEGER
);

CREATE TABLE IF NOT EXISTS risk_factor (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT,
  summary TEXT NOT NULL,
  pdf_page INTEGER,
  review_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_risk_ipo_status ON risk_factor(ipo_id, review_status);

CREATE TABLE IF NOT EXISTS source_document (
  id TEXT PRIMARY KEY,
  ipo_id TEXT REFERENCES ipo(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  s3_key TEXT,
  sha256 TEXT,
  page_count INTEGER,
  review_status TEXT NOT NULL DEFAULT 'approved',
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscription_snapshot (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL,
  bidding_day INTEGER,
  category TEXT NOT NULL,
  times NUMERIC(12,4) NOT NULL,
  shares_offered BIGINT,
  shares_bid BIGINT,
  applications INTEGER,
  source TEXT NOT NULL,
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_sub_ipo_ts_cat ON subscription_snapshot(ipo_id, timestamp, category);

CREATE TABLE IF NOT EXISTS anchor_investor (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  investor_name TEXT NOT NULL,
  amount_cr NUMERIC(14,2),
  shares_allotted BIGINT,
  price NUMERIC(12,2),
  pct_of_anchor_book NUMERIC(6,2),
  lockin_30d_end_date DATE,
  lockin_90d_end_date DATE,
  source_document_id TEXT REFERENCES source_document(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS gmp_snapshot (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL,
  gmp_amount NUMERIC(12,2) NOT NULL,
  gmp_percent NUMERIC(8,2),
  is_unofficial BOOLEAN NOT NULL DEFAULT TRUE,
  disclaimer TEXT NOT NULL DEFAULT 'Unofficial grey market quote, can be manipulated',
  source TEXT NOT NULL,
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS listing_result (
  id TEXT PRIMARY KEY,
  ipo_id TEXT NOT NULL UNIQUE REFERENCES ipo(id) ON DELETE CASCADE,
  exchange TEXT NOT NULL DEFAULT 'NSE',
  listing_date DATE,
  issue_price NUMERIC(12,2),
  listing_open_price NUMERIC(12,2),
  day_one_close_price NUMERIC(12,2),
  listing_diff_pct NUMERIC(8,2),
  day_one_close_diff_pct NUMERIC(8,2),
  source TEXT NOT NULL DEFAULT 'NSE',
  source_url TEXT,
  as_of TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS data_provenance (
  id TEXT PRIMARY KEY,
  ipo_id TEXT REFERENCES ipo(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  field TEXT NOT NULL,
  source TEXT NOT NULL,
  source_url TEXT,
  pdf_page INTEGER,
  as_of TIMESTAMPTZ,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_prov_ipo_field ON data_provenance(ipo_id, field);

CREATE TABLE IF NOT EXISTS raw_payload (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  data_type TEXT NOT NULL,
  source_url TEXT,
  http_status INTEGER,
  payload_json JSONB,
  payload_text TEXT,
  sha256 TEXT,
  validation_status TEXT NOT NULL DEFAULT 'ok',
  error_message TEXT,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS source_health (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL UNIQUE,
  data_type TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ,
  last_error TEXT,
  alert_sent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_user (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  hashed_password TEXT NOT NULL,
  display_name TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS watchlist (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, ipo_id)
);

CREATE TABLE IF NOT EXISTS alert (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  ipo_id TEXT NOT NULL REFERENCES ipo(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  threshold_value NUMERIC(12,2),
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS glossary_term (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  term_en TEXT NOT NULL,
  term_hi TEXT,
  short_definition_en TEXT NOT NULL,
  short_definition_hi TEXT,
  example_en TEXT,
  example_hi TEXT
);
