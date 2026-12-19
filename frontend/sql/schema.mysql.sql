-- IPOLens MySQL / MariaDB Schema (idempotent — safe to run repeatedly on MilesWeb cPanel MySQL)
-- Compatible with MySQL 8.0+ and MariaDB 10.6+.

CREATE TABLE IF NOT EXISTS company (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(191) NOT NULL UNIQUE,
  cin VARCHAR(32) UNIQUE,
  sector VARCHAR(128),
  industry VARCHAR(128),
  headquarters VARCHAR(128),
  founded_year INT,
  website VARCHAR(512),
  description TEXT,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ipo (
  id VARCHAR(36) PRIMARY KEY,
  company_id VARCHAR(36) NOT NULL,
  slug VARCHAR(191) NOT NULL UNIQUE,
  nse_symbol VARCHAR(32),
  bse_scrip_code VARCHAR(32),
  isin VARCHAR(32),
  status VARCHAR(24) NOT NULL DEFAULT 'upcoming',
  board_type VARCHAR(24) NOT NULL DEFAULT 'mainboard',
  issue_type VARCHAR(24) NOT NULL DEFAULT 'book_built',
  exchanges JSON,
  open_date VARCHAR(16),
  close_date VARCHAR(16),
  allotment_date VARCHAR(16),
  refund_date VARCHAR(16),
  credit_date VARCHAR(16),
  listing_date VARCHAR(16),
  registrar_name VARCHAR(255),
  registrar_url VARCHAR(512),
  lead_managers JSON,
  is_sample_data TINYINT(1) NOT NULL DEFAULT 0,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX ix_ipo_status (status),
  INDEX ix_ipo_nse_symbol (nse_symbol),
  CONSTRAINT fk_ipo_company FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS issue_terms (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL UNIQUE,
  face_value DECIMAL(12,2),
  price_band_low DECIMAL(12,2),
  price_band_high DECIMAL(12,2),
  lot_size INT,
  min_investment_retail DECIMAL(14,2),
  max_retail_lots INT,
  total_issue_size_cr DECIMAL(14,2),
  fresh_issue_size_cr DECIMAL(14,2),
  ofs_size_cr DECIMAL(14,2),
  total_shares BIGINT,
  fresh_shares BIGINT,
  ofs_shares BIGINT,
  qib_quota_pct DECIMAL(6,2),
  nii_quota_pct DECIMAL(6,2),
  retail_quota_pct DECIMAL(6,2),
  employee_quota_pct DECIMAL(6,2),
  shareholder_quota_pct DECIMAL(6,2),
  use_of_proceeds JSON,
  updated_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_terms_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financials_yearly (
  id VARCHAR(36) PRIMARY KEY,
  company_id VARCHAR(36) NOT NULL,
  fiscal_year VARCHAR(32) NOT NULL,
  basis VARCHAR(32) NOT NULL DEFAULT 'restated_consolidated',
  revenue_cr DECIMAL(14,2),
  ebitda_cr DECIMAL(14,2),
  pat_cr DECIMAL(14,2),
  total_assets_cr DECIMAL(14,2),
  net_worth_cr DECIMAL(14,2),
  total_debt_cr DECIMAL(14,2),
  operating_cash_flow_cr DECIMAL(14,2),
  roe_pct DECIMAL(8,2),
  ebitda_margin_pct DECIMAL(8,2),
  pat_margin_pct DECIMAL(8,2),
  pdf_page INT,
  created_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_fin_company_fy (company_id, fiscal_year),
  CONSTRAINT fk_fin_company FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS peer_valuation (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  peer_name VARCHAR(255) NOT NULL,
  ticker VARCHAR(32),
  is_subject_company TINYINT(1) NOT NULL DEFAULT 0,
  pe_ratio DECIMAL(10,2),
  ps_ratio DECIMAL(10,2),
  ev_ebitda DECIMAL(10,2),
  roe_pct DECIMAL(8,2),
  debt_to_equity DECIMAL(10,2),
  market_cap_cr DECIMAL(14,2),
  as_of VARCHAR(40),
  source VARCHAR(128),
  INDEX ix_peer_ipo (ipo_id),
  CONSTRAINT fk_peer_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promoter_holding (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  holder_name VARCHAR(255) NOT NULL,
  holder_type VARCHAR(64) NOT NULL DEFAULT 'promoter',
  pre_issue_pct DECIMAL(6,2),
  post_issue_pct DECIMAL(6,2),
  pledged_pct DECIMAL(6,2),
  pdf_page INT,
  INDEX ix_prom_ipo (ipo_id),
  CONSTRAINT fk_prom_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS litigation_item (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  party_type VARCHAR(64) NOT NULL,
  category VARCHAR(64) NOT NULL,
  case_count INT NOT NULL DEFAULT 0,
  amount_involved_cr DECIMAL(14,2),
  summary TEXT,
  pdf_page INT,
  INDEX ix_lit_ipo (ipo_id),
  CONSTRAINT fk_lit_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS risk_factor (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  category VARCHAR(64) NOT NULL,
  title VARCHAR(255),
  summary TEXT NOT NULL,
  pdf_page INT,
  review_status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at VARCHAR(40) NOT NULL,
  INDEX ix_risk_ipo_status (ipo_id, review_status),
  CONSTRAINT fk_risk_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS source_document (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36),
  doc_type VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  url VARCHAR(1024) NOT NULL,
  s3_key VARCHAR(512),
  sha256 VARCHAR(64),
  page_count INT,
  review_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  fetched_at VARCHAR(40) NOT NULL,
  INDEX ix_doc_ipo (ipo_id),
  CONSTRAINT fk_doc_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscription_snapshot (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  timestamp VARCHAR(40) NOT NULL,
  bidding_day INT,
  category VARCHAR(32) NOT NULL,
  times DECIMAL(12,4) NOT NULL,
  shares_offered BIGINT,
  shares_bid BIGINT,
  applications INT,
  source VARCHAR(128) NOT NULL,
  source_url VARCHAR(512),
  created_at VARCHAR(40) NOT NULL,
  INDEX ix_sub_ipo_ts_cat (ipo_id, timestamp, category),
  CONSTRAINT fk_sub_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS anchor_investor (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  investor_name VARCHAR(255) NOT NULL,
  amount_cr DECIMAL(14,2),
  shares_allotted BIGINT,
  price DECIMAL(12,2),
  pct_of_anchor_book DECIMAL(6,2),
  lockin_30d_end_date VARCHAR(16),
  lockin_90d_end_date VARCHAR(16),
  source_document_id VARCHAR(36),
  INDEX ix_anchor_ipo (ipo_id),
  CONSTRAINT fk_anchor_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE,
  CONSTRAINT fk_anchor_doc FOREIGN KEY (source_document_id) REFERENCES source_document(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gmp_snapshot (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL,
  timestamp VARCHAR(40) NOT NULL,
  gmp_amount DECIMAL(12,2) NOT NULL,
  gmp_percent DECIMAL(8,2),
  is_unofficial TINYINT(1) NOT NULL DEFAULT 1,
  disclaimer VARCHAR(255) NOT NULL DEFAULT 'Unofficial grey market quote, can be manipulated',
  source VARCHAR(128) NOT NULL,
  source_url VARCHAR(512),
  INDEX ix_gmp_ipo_ts (ipo_id, timestamp),
  CONSTRAINT fk_gmp_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS listing_result (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36) NOT NULL UNIQUE,
  exchange VARCHAR(16) NOT NULL DEFAULT 'NSE',
  listing_date VARCHAR(16),
  issue_price DECIMAL(12,2),
  listing_open_price DECIMAL(12,2),
  day_one_close_price DECIMAL(12,2),
  listing_diff_pct DECIMAL(8,2),
  day_one_close_diff_pct DECIMAL(8,2),
  source VARCHAR(128) NOT NULL DEFAULT 'NSE',
  source_url VARCHAR(512),
  as_of VARCHAR(40),
  CONSTRAINT fk_lr_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS data_provenance (
  id VARCHAR(36) PRIMARY KEY,
  ipo_id VARCHAR(36),
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(36),
  field VARCHAR(128) NOT NULL,
  source VARCHAR(128) NOT NULL,
  source_url VARCHAR(1024),
  pdf_page INT,
  as_of VARCHAR(40),
  fetched_at VARCHAR(40) NOT NULL,
  INDEX ix_prov_ipo_field (ipo_id, field),
  CONSTRAINT fk_prov_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS raw_payload (
  id VARCHAR(36) PRIMARY KEY,
  provider VARCHAR(64) NOT NULL,
  data_type VARCHAR(64) NOT NULL,
  source_url VARCHAR(1024),
  http_status INT,
  payload_json JSON,
  payload_text MEDIUMTEXT,
  sha256 VARCHAR(64),
  validation_status VARCHAR(32) NOT NULL DEFAULT 'ok',
  error_message TEXT,
  fetched_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS source_health (
  id VARCHAR(36) PRIMARY KEY,
  provider VARCHAR(64) NOT NULL UNIQUE,
  data_type VARCHAR(64) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  consecutive_failures INT NOT NULL DEFAULT 0,
  last_success_at VARCHAR(40),
  last_failure_at VARCHAR(40),
  last_error TEXT,
  alert_sent_at VARCHAR(40),
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_user (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  hashed_password VARCHAR(255) NOT NULL,
  display_name VARCHAR(128),
  locale VARCHAR(8) NOT NULL DEFAULT 'en',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS watchlist (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  ipo_id VARCHAR(36) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_watchlist_user_ipo (user_id, ipo_id),
  CONSTRAINT fk_wl_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE,
  CONSTRAINT fk_wl_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alert (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  ipo_id VARCHAR(36) NOT NULL,
  alert_type VARCHAR(64) NOT NULL,
  threshold_value DECIMAL(12,2),
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  last_triggered_at VARCHAR(40),
  created_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_alert_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE,
  CONSTRAINT fk_alert_ipo FOREIGN KEY (ipo_id) REFERENCES ipo(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glossary_term (
  id VARCHAR(36) PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  term_en VARCHAR(128) NOT NULL,
  term_hi VARCHAR(128),
  short_definition_en TEXT NOT NULL,
  short_definition_hi TEXT,
  example_en TEXT,
  example_hi TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
