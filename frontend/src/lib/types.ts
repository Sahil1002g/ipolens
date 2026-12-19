export type IPOStatus = "upcoming" | "open" | "closed" | "listed";
export type SubscriptionCategory =
  | "qib"
  | "nii"
  | "bnii"
  | "snii"
  | "retail"
  | "employee"
  | "shareholder"
  | "total";

export interface ProvenanceRef {
  field: string;
  source: string;
  source_url?: string | null;
  pdf_page?: number | null;
  as_of?: string | null;
  fetched_at?: string | null;
}

export interface SourceSummary {
  source: string;
  title: string;
  url: string;
  doc_type: string;
  fetched_at?: string | null;
  as_of?: string | null;
}

export interface SubscriptionCategoryPoint {
  category: SubscriptionCategory;
  times: number;
  shares_offered?: number | null;
  shares_bid?: number | null;
  applications?: number | null;
  timestamp: string;
  bidding_day?: number | null;
  source: string;
  source_url?: string | null;
}

export interface SubscriptionSummary {
  latest_timestamp?: string | null;
  total_times?: number | null;
  categories: SubscriptionCategoryPoint[];
  source?: string | null;
  source_url?: string | null;
}

export interface UseOfProceedsItem {
  label: string;
  amount_cr: number;
  pct_of_fresh?: number | null;
  pdf_page?: number | null;
}

export interface IssueTerms {
  face_value?: number | null;
  price_band_low?: number | null;
  price_band_high?: number | null;
  lot_size?: number | null;
  min_investment_retail?: number | null;
  max_retail_lots?: number | null;
  total_issue_size_cr?: number | null;
  fresh_issue_size_cr?: number | null;
  ofs_size_cr?: number | null;
  qib_quota_pct?: number | null;
  nii_quota_pct?: number | null;
  retail_quota_pct?: number | null;
  employee_quota_pct?: number | null;
  shareholder_quota_pct?: number | null;
  use_of_proceeds?: UseOfProceedsItem[] | null;
}

export interface AnchorInvestorRead {
  id: string;
  investor_name: string;
  amount_cr?: number | null;
  shares_allotted?: number | null;
  price?: number | null;
  pct_of_anchor_book?: number | null;
  lockin_30d_end_date?: string | null;
  lockin_90d_end_date?: string | null;
}

export interface AnchorSummary {
  investor_count: number;
  total_amount_cr?: number | null;
  total_shares?: number | null;
  anchor_price?: number | null;
  lockin_30d_end_date?: string | null;
  lockin_90d_end_date?: string | null;
  source?: string | null;
  source_url?: string | null;
  as_of?: string | null;
}

export interface AnchorBookResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  summary: AnchorSummary;
  investors: AnchorInvestorRead[];
  provenance: ProvenanceRef[];
}

export interface GMPSnapshotRead {
  timestamp: string;
  gmp_amount: number;
  gmp_percent?: number | null;
  is_unofficial: boolean;
  disclaimer: string;
  source: string;
  source_url?: string | null;
}

export interface GMPSummary {
  latest_amount?: number | null;
  latest_percent?: number | null;
  timestamp?: string | null;
  is_unofficial: boolean;
  disclaimer: string;
  source?: string | null;
  source_url?: string | null;
}

export interface GMPHistoryResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  latest: GMPSummary;
  history: GMPSnapshotRead[];
  is_unofficial: boolean;
  disclaimer: string;
  provenance: ProvenanceRef[];
}

export interface FinancialYearRead {
  fiscal_year: string;
  basis: string;
  revenue_cr?: number | null;
  ebitda_cr?: number | null;
  pat_cr?: number | null;
  total_assets_cr?: number | null;
  net_worth_cr?: number | null;
  total_debt_cr?: number | null;
  operating_cash_flow_cr?: number | null;
  roe_pct?: number | null;
  ebitda_margin_pct?: number | null;
  pat_margin_pct?: number | null;
  pdf_page?: number | null;
}

export interface FinancialsResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  years: FinancialYearRead[];
  latest_tiles: Record<string, number | null | undefined>;
  rhp_url?: string | null;
  provenance: ProvenanceRef[];
}

export interface PeerValuationRead {
  peer_name: string;
  ticker?: string | null;
  is_subject_company: boolean;
  pe_ratio?: number | null;
  ps_ratio?: number | null;
  ev_ebitda?: number | null;
  roe_pct?: number | null;
  debt_to_equity?: number | null;
  market_cap_cr?: number | null;
  as_of?: string | null;
  source?: string | null;
}

export interface ValuationResponse {
  ipo_id: string;
  slug: string;
  summary_lines: Record<string, string>;
  peers: PeerValuationRead[];
  peer_medians: Record<string, number | null | undefined>;
  provenance: ProvenanceRef[];
}

export interface PromoterHoldingRead {
  holder_name: string;
  holder_type: string;
  pre_issue_pct?: number | null;
  post_issue_pct?: number | null;
  pledged_pct?: number | null;
  pdf_page?: number | null;
}

export interface LitigationItemRead {
  party_type: string;
  category: string;
  case_count: number;
  amount_involved_cr?: number | null;
  summary?: string | null;
  pdf_page?: number | null;
}

export interface PromotersResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  pre_issue_total_pct?: number | null;
  post_issue_total_pct?: number | null;
  max_pledged_pct?: number | null;
  total_litigation_cases: number;
  holdings: PromoterHoldingRead[];
  litigation: LitigationItemRead[];
  rhp_url?: string | null;
  provenance: ProvenanceRef[];
}

export interface RiskFactorRead {
  id: string;
  category: string;
  title?: string | null;
  summary: string;
  pdf_page?: number | null;
  review_status: string;
  rhp_page_url?: string | null;
}

export interface RisksResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  category_counts: Record<string, number>;
  items: RiskFactorRead[];
  rhp_url?: string | null;
  provenance: ProvenanceRef[];
}

export interface CompareIPOItem {
  id: string;
  slug: string;
  company_name: string;
  sector?: string | null;
  status: IPOStatus;
  open_date?: string | null;
  close_date?: string | null;
  price_band_high?: number | null;
  lot_size?: number | null;
  min_investment_retail?: number | null;
  total_issue_size_cr?: number | null;
  fresh_issue_pct?: number | null;
  ofs_pct?: number | null;
  latest_fy?: string | null;
  latest_revenue_cr?: number | null;
  latest_pat_cr?: number | null;
  latest_roe_pct?: number | null;
  latest_debt_cr?: number | null;
  pe_ratio?: number | null;
  ps_ratio?: number | null;
  ev_ebitda?: number | null;
  total_subscription_times?: number | null;
  promoter_post_pct?: number | null;
  litigation_cases: number;
}

export interface CompareResponse {
  items: CompareIPOItem[];
  count: number;
  disclaimer: string;
}

export interface PastIPOItem {
  ipo_id: string;
  slug: string;
  company_name: string;
  sector?: string | null;
  exchange: string;
  listing_date?: string | null;
  total_issue_size_cr?: number | null;
  issue_price?: number | null;
  listing_open_price?: number | null;
  day_one_close_price?: number | null;
  listing_diff_pct?: number | null;
  day_one_close_diff_pct?: number | null;
  total_subscription_times?: number | null;
  source: string;
  source_url?: string | null;
  as_of?: string | null;
}

export interface PastIPOsResponse {
  items: PastIPOItem[];
  total: number;
  median_listing_diff_pct?: number | null;
  summary_text: string;
  disclaimer: string;
}

export interface GlossaryTermRead {
  id: string;
  slug: string;
  term_en: string;
  term_hi?: string | null;
  short_definition_en: string;
  short_definition_hi?: string | null;
  example_en?: string | null;
  example_hi?: string | null;
}

export interface RegistrarLink {
  name: string;
  url: string;
}

export interface UserRead {
  id: string;
  email: string;
  display_name?: string | null;
  locale: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: UserRead;
}

export interface WatchlistItemRead {
  id: string;
  ipo_id: string;
  slug: string;
  company_name: string;
  status: IPOStatus;
  sector?: string | null;
  open_date?: string | null;
  close_date?: string | null;
  listing_date?: string | null;
  created_at: string;
}

export type AlertType =
  | "opening"
  | "closing"
  | "subscription_milestone"
  | "allotment"
  | "listing";

export interface AlertRead {
  id: string;
  ipo_id: string;
  ipo_slug: string;
  company_name: string;
  alert_type: AlertType;
  threshold_value?: number | null;
  is_enabled: boolean;
  last_triggered_at?: string | null;
  created_at: string;
}

export interface IPOCard {
  id: string;
  slug: string;
  company_name: string;
  sector?: string | null;
  status: IPOStatus;
  board_type: string;
  issue_type: string;
  nse_symbol?: string | null;
  bse_scrip_code?: string | null;
  exchanges: string[];
  open_date?: string | null;
  close_date?: string | null;
  listing_date?: string | null;
  price_band_low?: number | null;
  price_band_high?: number | null;
  lot_size?: number | null;
  min_investment_retail?: number | null;
  total_issue_size_cr?: number | null;
  subscription_summary?: SubscriptionSummary | null;
  is_sample_data: boolean;
  source?: string | null;
  source_url?: string | null;
  as_of?: string | null;
}

export interface IPOListResponse {
  items: IPOCard[];
  total: number;
  status_filter?: IPOStatus | null;
  disclaimer: string;
}

export interface IPODetail {
  id: string;
  slug: string;
  company_name: string;
  sector?: string | null;
  industry?: string | null;
  headquarters?: string | null;
  description?: string | null;
  status: IPOStatus;
  board_type: string;
  issue_type: string;
  nse_symbol?: string | null;
  bse_scrip_code?: string | null;
  isin?: string | null;
  exchanges: string[];
  open_date?: string | null;
  close_date?: string | null;
  allotment_date?: string | null;
  refund_date?: string | null;
  credit_date?: string | null;
  listing_date?: string | null;
  registrar_name?: string | null;
  registrar_url?: string | null;
  lead_managers: string[];
  issue_terms?: IssueTerms | null;
  subscription: SubscriptionSummary;
  anchor_summary?: AnchorSummary;
  gmp_summary?: GMPSummary;
  descriptive_lines: Record<string, string>;
  provenance: ProvenanceRef[];
  sources: SourceSummary[];
  is_sample_data: boolean;
  phase_status: Record<string, string>;
  disclaimer: string;
}

export interface SubscriptionHistoryResponse {
  ipo_id: string;
  slug: string;
  summary_text: string;
  latest: SubscriptionSummary;
  history: SubscriptionCategoryPoint[];
  provenance: ProvenanceRef[];
}
