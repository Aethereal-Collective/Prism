export interface CoinMarket {
  id: number;
  symbol: string;
  name: string;
  rank: number;
  price: number;
  percent_change_1h: number;
  percent_change_24h: number;
  percent_change_7d: number;
  volume_24h: number;
  market_cap: number;
  fdv: number;
  circulating_supply: number;
  max_supply: number;
  liquidity_pct: number;
  float_pct: number;
  signal: string;
}

export interface Holding {
  id: string;
  symbol: string;
  name: string;
  amount: number;
  buy_price: number;
  current_price: number;
  value_usd: number;
  pnl_usd: number;
  pnl_pct: number;
  float_pct: number;
}

export interface AlertRule {
  id: string;
  symbol: string;
  condition: string;
  target_price: number;
  channel: string;
  active: boolean;
  created_at: string;
}

export interface ChainBalance {
  chain: string;
  native_symbol: string;
  native_balance: number;
  native_usd: number;
  total_usd: number;
}

export interface WalletToken {
  chain: string;
  symbol: string;
  name: string;
  coin_id: number;
  balance: number;
  price_usd: number;
  value_usd: number;
  change_24h: number;
}

export interface DeFiPosition {
  protocol: string;
  chain: string;
  category: string;
  supplied_usd: number;
  borrowed_usd: number;
  net_usd: number;
  available_borrow_usd: number;
  ltv_pct: number;
  liquidation_threshold_pct: number;
  health_factor: number;
  liquidation_drop_pct: number;
  supply_apy: number;
  borrow_apy: number;
  utilization_pct: number;
  available_withdraw_usd: number;
  risk_flags: string[];
  risk_status: string;
  source: string;
}

export interface PerpPosition {
  protocol: string;
  chain: string;
  market: string;
  side: "LONG" | "SHORT" | string;
  leverage: number;
  size_usd: number;
  margin_usd: number;
  entry_price: number;
  mark_price: number;
  liquidation_price: number;
  liq_distance_pct: number;
  unrealized_pnl_usd: number;
  risk_flag: string;
  source: string;
}

export interface PredictionPosition {
  platform: string;
  market: string;
  outcome: string;
  shares: number;
  avg_price: number;
  current_price: number;
  value_usd: number;
  pnl_usd: number;
  pnl_pct: number;
  source: string;
}

export interface ApprovalItem {
  chain: string;
  token: string;
  spender: string;
  protocol: string;
  allowance: string;
  risk_level: "High" | "Medium" | "Safe" | string;
  reason: string;
}

export interface TxActivity {
  hash: string;
  chain: string;
  action: string;
  category?: string;
  direction?: "in" | "out" | "neutral" | string;
  token_symbol?: string;
  token_amount?: string;
  counterparty?: string;
  summary: string;
  value_usd: number;
  timestamp: string;
  unix_time?: number;
  explorer_url?: string;
  status: string;
}

export interface WalletScanResult {
  address: string;
  total_net_worth_usd: number;
  wallet_usd: number;
  defi_net_usd: number;
  perp_equity_usd: number;
  prediction_usd: number;
  total_debt_usd: number;
  daily_yield_usd: number;
  monthly_yield_usd: number;
  yearly_yield_usd: number;
  overall_health_factor: number;
  chains: ChainBalance[];
  tokens: WalletToken[];
  defi_positions: DeFiPosition[];
  perp_positions: PerpPosition[];
  prediction_positions: PredictionPosition[];
  approvals: ApprovalItem[];
  activity: TxActivity[];
}

export interface YieldOpportunity {
  asset: string;
  current_hold_usd: number;
  current_source: string;
  current_apy: number;
  best_protocol: string;
  best_chain: string;
  best_pool: string;
  best_apy: number;
  pool_tvl_usd: number;
  extra_yearly_usd: number;
  reason: string;
}

export interface VenueFundingQuote {
  venue: string;
  venue_type?: string;
  funding_apr_pct: number;
  maker_fee_bps: number;
  taker_fee_bps: number;
  net_cost_score: number;
  is_recommended: boolean;
}

export interface PerpAdvice {
  market: string;
  user_side: string;
  user_size_usd: number;
  current_venue: string;
  current_apr_pct: number;
  best_venue: string;
  best_apr_pct: number;
  monthly_save_usd: number;
  recommendation: string;
  venue_comparisons: VenueFundingQuote[];
}

export interface TokenMover {
  symbol: string;
  name: string;
  chain: string;
  coin_id: number;
  value_usd: number;
  change_24h_pct: number;
  impact_24h_usd: number;
  weight_pct: number;
}

export interface AIActionItem {
  category: string;
  severity: "high" | "medium" | "opportunity" | string;
  title: string;
  detail: string;
  estimated_impact_usd: number;
}

export interface MarketRegimeSnapshot {
  fear_greed_value: number;
  fear_greed_label: string;
  btc_dominance: number;
  eth_dominance: number;
  total_market_cap_usd: number;
  total_volume_24h_usd: number;
  regime_verdict: string;
  portfolio_alignment: string;
}

export interface TokenRiskAudit {
  symbol: string;
  coin_id: number;
  value_usd: number;
  float_pct: number;
  liquidity_pct: number;
  fdv_ratio: number;
  signal: string;
  risk_note: string;
  date_launched?: string;
  website?: string;
}

export interface SectorItem {
  name: string;
  num_tokens: number;
  market_cap: number;
  market_cap_change_24h: number;
  avg_price_change_24h: number;
  volume_24h: number;
}

export interface DilutionAuditSummary {
  high_dilution_usd: number;
  thin_liquidity_usd: number;
  audited_tokens: TokenRiskAudit[];
}

export interface RWAParityItem {
  symbol: string;
  name: string;
  coin_id: number;
  token_price_usd: number;
  physical_spot_usd: number;
  spread_pct: number;
  status: string;
}

export interface AIAdvisorReport {
  address: string;
  generated_at: string;
  health_score: number;
  risk_verdict: string;
  executive_summary: string;
  total_24h_delta_usd: number;
  total_24h_delta_pct: number;
  market_regime?: MarketRegimeSnapshot;
  sector_rotation?: SectorItem[];
  dilution_audit?: DilutionAuditSummary;
  rwa_parity?: RWAParityItem[];
  top_gainers: TokenMover[];
  top_losers: TokenMover[];
  yield_opportunities: YieldOpportunity[];
  perp_advices: PerpAdvice[];
  action_items: AIActionItem[];
  data_sources: string[];
}
