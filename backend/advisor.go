package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type YieldOpportunity struct {
	Asset          string  `json:"asset"`
	CurrentHoldUSD float64 `json:"current_hold_usd"`
	CurrentSource  string  `json:"current_source"`
	CurrentAPY     float64 `json:"current_apy"`
	BestProtocol   string  `json:"best_protocol"`
	BestChain      string  `json:"best_chain"`
	BestPool       string  `json:"best_pool"`
	BestAPY        float64 `json:"best_apy"`
	PoolTVL        float64 `json:"pool_tvl_usd"`
	ExtraYearlyUSD float64 `json:"extra_yearly_usd"`
	Reason         string  `json:"reason"`
}

type VenueFundingQuote struct {
	Venue         string  `json:"venue"`
	VenueType     string  `json:"venue_type"`
	FundingAPR    float64 `json:"funding_apr_pct"`
	MakerFeeBps   float64 `json:"maker_fee_bps"`
	TakerFeeBps   float64 `json:"taker_fee_bps"`
	NetCostScore  float64 `json:"net_cost_score"`
	IsRecommended bool    `json:"is_recommended"`
}

type PerpAdvice struct {
	Market           string              `json:"market"`
	UserSide         string              `json:"user_side"`
	UserSizeUSD      float64             `json:"user_size_usd"`
	CurrentVenue     string              `json:"current_venue"`
	CurrentAPR       float64             `json:"current_apr_pct"`
	BestVenue        string              `json:"best_venue"`
	BestAPR          float64             `json:"best_apr_pct"`
	MonthlySaveUSD   float64             `json:"monthly_save_usd"`
	Recommendation   string              `json:"recommendation"`
	VenueComparisons []VenueFundingQuote `json:"venue_comparisons"`
}

type TokenMover struct {
	Symbol       string  `json:"symbol"`
	Name         string  `json:"name"`
	Chain        string  `json:"chain"`
	CoinID       int     `json:"coin_id"`
	ValueUSD     float64 `json:"value_usd"`
	Change24hPct float64 `json:"change_24h_pct"`
	Impact24hUSD float64 `json:"impact_24h_usd"`
	WeightPct    float64 `json:"weight_pct"`
}

type AIActionItem struct {
	Category          string  `json:"category"`
	Severity          string  `json:"severity"`
	Title             string  `json:"title"`
	Detail            string  `json:"detail"`
	EstimatedImpactUSD float64 `json:"estimated_impact_usd"`
}

type ManualAssetInput struct {
	Category string  `json:"category"`
	Symbol   string  `json:"symbol"`
	Label    string  `json:"label"`
	Amount   float64 `json:"amount"`
	Unit     string  `json:"unit"`
	ValueUSD float64 `json:"value_usd"`
}

type MarketRegimeSnapshot struct {
	FearGreedValue     int     `json:"fear_greed_value"`
	FearGreedLabel     string  `json:"fear_greed_label"`
	BTCDominance       float64 `json:"btc_dominance"`
	ETHDominance       float64 `json:"eth_dominance"`
	TotalMarketCapUSD  float64 `json:"total_market_cap_usd"`
	TotalVolume24hUSD  float64 `json:"total_volume_24h_usd"`
	RegimeVerdict      string  `json:"regime_verdict"`
	PortfolioAlignment string  `json:"portfolio_alignment"`
}

type TokenRiskAudit struct {
	Symbol       string  `json:"symbol"`
	CoinID       int     `json:"coin_id"`
	ValueUSD     float64 `json:"value_usd"`
	FloatPct     float64 `json:"float_pct"`
	LiquidityPct float64 `json:"liquidity_pct"`
	FDVRatio     float64 `json:"fdv_ratio"`
	Signal       string  `json:"signal"`
	RiskNote     string  `json:"risk_note"`
	DateLaunched string  `json:"date_launched,omitempty"`
	Website      string  `json:"website,omitempty"`
}

type DilutionAuditSummary struct {
	HighDilutionUSD  float64          `json:"high_dilution_usd"`
	ThinLiquidityUSD float64          `json:"thin_liquidity_usd"`
	AuditedTokens    []TokenRiskAudit `json:"audited_tokens"`
}

type RWAParityItem struct {
	Symbol       string  `json:"symbol"`
	Name         string  `json:"name"`
	CoinID       int     `json:"coin_id"`
	TokenPrice   float64 `json:"token_price_usd"`
	PhysicalSpot float64 `json:"physical_spot_usd"`
	SpreadPct    float64 `json:"spread_pct"`
	Status       string  `json:"status"`
}

type AIAdvisorReport struct {
	Address            string                `json:"address"`
	GeneratedAt        string                `json:"generated_at"`
	HealthScore        int                   `json:"health_score"`
	RiskVerdict        string                `json:"risk_verdict"`
	ExecutiveSummary   string                `json:"executive_summary"`
	Total24hDeltaUSD   float64               `json:"total_24h_delta_usd"`
	Total24hDeltaPct   float64               `json:"total_24h_delta_pct"`
	MarketRegime       *MarketRegimeSnapshot `json:"market_regime,omitempty"`
	SectorRotation     []CMCSectorItem       `json:"sector_rotation,omitempty"`
	DilutionAudit      *DilutionAuditSummary `json:"dilution_audit,omitempty"`
	RWAParity          []RWAParityItem       `json:"rwa_parity,omitempty"`
	TopGainers         []TokenMover          `json:"top_gainers"`
	TopLosers          []TokenMover          `json:"top_losers"`
	YieldOpportunities []YieldOpportunity    `json:"yield_opportunities"`
	PerpAdvices        []PerpAdvice          `json:"perp_advices"`
	ActionItems        []AIActionItem        `json:"action_items"`
	DataSources        []string              `json:"data_sources"`
}

type llamaPool struct {
	Chain   string  `json:"chain"`
	Project string  `json:"project"`
	Symbol  string  `json:"symbol"`
	TVLUsd  float64 `json:"tvlUsd"`
	APY     float64 `json:"apy"`
}

func fetchDeFiLlamaPools(cache *TTLCache) []llamaPool {
	if cached, ok := cache.Get("defillama_pools"); ok {
		return cached.([]llamaPool)
	}
	req, _ := http.NewRequest("GET", "https://yields.llama.fi/pools", nil)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return fallbackLlamaPools()
	}
	defer resp.Body.Close()
	var parsed struct {
		Data []llamaPool `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || len(parsed.Data) == 0 {
		return fallbackLlamaPools()
	}

	trusted := map[string]bool{
		"aave-v3":      true,
		"morpho-blue":  true,
		"morpho":       true,
		"compound-v3":  true,
		"kamino-lend":  true,
		"pendle":       true,
		"lido":         true,
		"jito":         true,
		"ethena":       true,
		"spark":        true,
		"drift":        true,
		"aerodrome-v2": true,
		"raydium":      true,
	}

	filtered := make([]llamaPool, 0, 120)
	for _, p := range parsed.Data {
		if p.TVLUsd < 5_000_000 || p.APY <= 0.2 || p.APY > 85 {
			continue
		}
		if !trusted[strings.ToLower(p.Project)] {
			continue
		}
		filtered = append(filtered, p)
	}
	if len(filtered) == 0 {
		return fallbackLlamaPools()
	}
	sort.Slice(filtered, func(i, j int) bool {
		return filtered[i].APY > filtered[j].APY
	})
	cache.Set("defillama_pools", filtered, 10*time.Minute)
	return filtered
}

func fallbackLlamaPools() []llamaPool {
	return []llamaPool{
		{Chain: "Ethereum", Project: "ethena", Symbol: "SUSDE", TVLUsd: 3200000000, APY: 14.8},
		{Chain: "Arbitrum", Project: "aave-v3", Symbol: "USDC", TVLUsd: 420000000, APY: 9.4},
		{Chain: "Base", Project: "morpho-blue", Symbol: "USDC", TVLUsd: 185000000, APY: 11.2},
		{Chain: "Solana", Project: "kamino-lend", Symbol: "USDC", TVLUsd: 290000000, APY: 10.6},
		{Chain: "Solana", Project: "jito", Symbol: "JITOSOL", TVLUsd: 2400000000, APY: 7.9},
		{Chain: "Ethereum", Project: "lido", Symbol: "STETH", TVLUsd: 28000000000, APY: 3.4},
		{Chain: "Arbitrum", Project: "pendle", Symbol: "WETH", TVLUsd: 95000000, APY: 8.1},
		{Chain: "Ethereum", Project: "aave-v3", Symbol: "USDT", TVLUsd: 1400000000, APY: 8.6},
		{Chain: "Ethereum", Project: "spark", Symbol: "DAI", TVLUsd: 920000000, APY: 8.5},
		{Chain: "Arbitrum", Project: "aave-v3", Symbol: "WBTC", TVLUsd: 310000000, APY: 1.8},
	}
}

func normalizeYieldAsset(sym string) string {
	s := strings.ToUpper(strings.TrimSpace(sym))
	switch s {
	case "WETH", "STETH", "WSTETH", "CBETH":
		return "ETH"
	case "WSOL", "JITOSOL", "MSOL":
		return "SOL"
	case "USDC.E", "USDBC":
		return "USDC"
	case "WBTC", "CBBTC":
		return "BTC"
	default:
		return s
	}
}

func findBestPoolForAsset(pools []llamaPool, sym string) (llamaPool, bool) {
	norm := normalizeYieldAsset(sym)
	var best llamaPool
	found := false
	for _, p := range pools {
		psym := strings.ToUpper(p.Symbol)
		match := false
		switch norm {
		case "USDC", "USDT", "DAI":
			match = psym == norm || psym == "SUSDE" && norm == "USDC"
		case "ETH":
			match = psym == "ETH" || psym == "WETH" || psym == "STETH" || psym == "WSTETH"
		case "SOL":
			match = psym == "SOL" || psym == "JITOSOL" || psym == "MSOL"
		case "BTC":
			match = psym == "WBTC" || psym == "CBBTC"
		default:
			match = psym == norm
		}
		if match && (!found || p.APY > best.APY) {
			best = p
			found = true
		}
	}
	return best, found
}

func fetchHyperliquidFundingMap(cache *TTLCache) map[string]float64 {
	if cached, ok := cache.Get("hl_funding_map"); ok {
		return cached.(map[string]float64)
	}
	out := map[string]float64{
		"BTC": 10.95,
		"ETH": 12.40,
		"SOL": 18.25,
	}
	payload := []byte(`{"type":"metaAndAssetCtxs"}`)
	req, _ := http.NewRequest("POST", "https://api.hyperliquid.xyz/info", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()

	var raw []json.RawMessage
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil || len(raw) < 2 {
		return out
	}
	var meta struct {
		Universe []struct {
			Name string `json:"name"`
		} `json:"universe"`
	}
	var ctxs []struct {
		Funding string `json:"funding"`
	}
	if err := json.Unmarshal(raw[0], &meta); err != nil || json.Unmarshal(raw[1], &ctxs) != nil {
		return out
	}
	for i := 0; i < len(meta.Universe) && i < len(ctxs); i++ {
		hr, err := strconv.ParseFloat(ctxs[i].Funding, 64)
		if err == nil {
			// Hyperliquid funding is hourly -> annualized %
			out[strings.ToUpper(meta.Universe[i].Name)] = math.Round(hr*24*365*100*100) / 100
		}
	}
	cache.Set("hl_funding_map", out, 2*time.Minute)
	return out
}

func fetchBinanceFundingMap(cache *TTLCache) map[string]float64 {
	if cached, ok := cache.Get("binance_funding_map"); ok {
		return cached.(map[string]float64)
	}
	out := map[string]float64{
		"BTC": 10.95,
		"ETH": 10.95,
		"SOL": 14.60,
	}
	req, _ := http.NewRequest("GET", "https://fapi.binance.com/fapi/v1/premiumIndex", nil)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var items []struct {
		Symbol          string `json:"symbol"`
		LastFundingRate string `json:"lastFundingRate"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&items); err != nil {
		return out
	}
	for _, it := range items {
		if !strings.HasSuffix(it.Symbol, "USDT") {
			continue
		}
		base := strings.TrimSuffix(it.Symbol, "USDT")
		r8h, err := strconv.ParseFloat(it.LastFundingRate, 64)
		if err == nil {
			// Binance funding is every 8h (3x/day) -> annualized %
			out[base] = math.Round(r8h*3*365*100*100) / 100
		}
	}
	cache.Set("binance_funding_map", out, 2*time.Minute)
	return out
}

func fetchBybitFundingMap(cache *TTLCache) map[string]float64 {
	if cached, ok := cache.Get("bybit_funding_map"); ok {
		return cached.(map[string]float64)
	}
	out := map[string]float64{}
	req, _ := http.NewRequest("GET", "https://api.bybit.com/v5/market/tickers?category=linear", nil)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var parsed struct {
		Result struct {
			List []struct {
				Symbol      string `json:"symbol"`
				FundingRate string `json:"fundingRate"`
			} `json:"list"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	for _, it := range parsed.Result.List {
		if !strings.HasSuffix(it.Symbol, "USDT") {
			continue
		}
		base := strings.TrimSuffix(it.Symbol, "USDT")
		r8h, err := strconv.ParseFloat(it.FundingRate, 64)
		if err == nil {
			out[base] = math.Round(r8h*3*365*100*100) / 100
		}
	}
	cache.Set("bybit_funding_map", out, 2*time.Minute)
	return out
}

func fetchDydxFundingMap(cache *TTLCache) map[string]float64 {
	if cached, ok := cache.Get("dydx_funding_map"); ok {
		return cached.(map[string]float64)
	}
	out := map[string]float64{}
	req, _ := http.NewRequest("GET", "https://indexer.dydx.trade/v4/perpetualMarkets", nil)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var parsed struct {
		Markets map[string]struct {
			Ticker          string `json:"ticker"`
			NextFundingRate string `json:"nextFundingRate"`
		} `json:"markets"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	for _, m := range parsed.Markets {
		if !strings.HasSuffix(m.Ticker, "-USD") {
			continue
		}
		base := strings.TrimSuffix(m.Ticker, "-USD")
		hr, err := strconv.ParseFloat(m.NextFundingRate, 64)
		if err == nil {
			out[strings.ToUpper(base)] = math.Round(hr*24*365*100*100) / 100
		}
	}
	cache.Set("dydx_funding_map", out, 2*time.Minute)
	return out
}

func fetchOrderlyFundingMap(cache *TTLCache) map[string]float64 {
	if cached, ok := cache.Get("orderly_funding_map"); ok {
		return cached.(map[string]float64)
	}
	out := map[string]float64{}
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("GET", "https://api-evm.orderly.org/v1/public/funding_rates", nil)
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var parsed struct {
		Data struct {
			Rows []struct {
				Symbol         string  `json:"symbol"`
				EstFundingRate float64 `json:"est_funding_rate"`
			} `json:"rows"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	for _, r := range parsed.Data.Rows {
		if !strings.HasPrefix(r.Symbol, "PERP_") || !strings.HasSuffix(r.Symbol, "_USDC") {
			continue
		}
		base := strings.TrimSuffix(strings.TrimPrefix(r.Symbol, "PERP_"), "_USDC")
		// Orderly funding is 8h -> annualized %
		out[strings.ToUpper(base)] = math.Round(r.EstFundingRate*3*365*100*100) / 100
	}
	cache.Set("orderly_funding_map", out, 2*time.Minute)
	return out
}

func fetchExtraPerpVenues(cache *TTLCache, sym string) []VenueFundingQuote {
	s := strings.ToUpper(strings.TrimSuffix(strings.TrimSuffix(sym, "-PERP"), "USDT"))
	cacheKey := "extra_perp_" + s
	if cached, ok := cache.Get(cacheKey); ok {
		return cached.([]VenueFundingQuote)
	}

	client := &http.Client{Timeout: 4 * time.Second}
	var mu sync.Mutex
	var wg sync.WaitGroup
	quotes := make([]VenueFundingQuote, 0, 5)
	addQuote := func(q VenueFundingQuote) {
		mu.Lock()
		quotes = append(quotes, q)
		mu.Unlock()
	}

	// 1. OKX Perps (CEX, 8h)
	wg.Add(1)
	go func() {
		defer wg.Done()
		u := fmt.Sprintf("https://www.okx.com/api/v5/public/funding-rate?instId=%s-USDT-SWAP", s)
		resp, err := client.Get(u)
		if err != nil || resp.StatusCode >= 400 {
			return
		}
		defer resp.Body.Close()
		var parsed struct {
			Data []struct {
				FundingRate string `json:"fundingRate"`
			} `json:"data"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil && len(parsed.Data) > 0 {
			if r8h, err := strconv.ParseFloat(parsed.Data[0].FundingRate, 64); err == nil {
				addQuote(VenueFundingQuote{
					Venue:       "OKX Perps",
					VenueType:   "CEX",
					FundingAPR:  math.Round(r8h*3*365*100*100) / 100,
					MakerFeeBps: 2.0,
					TakerFeeBps: 5.0,
				})
			}
		}
	}()

	// 2. Bitget Futures (CEX, 8h)
	wg.Add(1)
	go func() {
		defer wg.Done()
		u := fmt.Sprintf("https://api.bitget.com/api/v2/mix/market/current-fund-rate?productType=usdt-futures&symbol=%sUSDT", s)
		resp, err := client.Get(u)
		if err != nil || resp.StatusCode >= 400 {
			return
		}
		defer resp.Body.Close()
		var parsed struct {
			Data []struct {
				FundingRate string `json:"fundingRate"`
			} `json:"data"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil && len(parsed.Data) > 0 {
			if r8h, err := strconv.ParseFloat(parsed.Data[0].FundingRate, 64); err == nil {
				addQuote(VenueFundingQuote{
					Venue:       "Bitget Futures",
					VenueType:   "CEX",
					FundingAPR:  math.Round(r8h*3*365*100*100) / 100,
					MakerFeeBps: 2.0,
					TakerFeeBps: 6.0,
				})
			}
		}
	}()

	// 3. Gate.io Futures (CEX, 8h)
	wg.Add(1)
	go func() {
		defer wg.Done()
		u := fmt.Sprintf("https://api.gateio.ws/api/v4/futures/usdt/contracts/%s_USDT", s)
		resp, err := client.Get(u)
		if err != nil || resp.StatusCode >= 400 {
			return
		}
		defer resp.Body.Close()
		var parsed struct {
			FundingRate string `json:"funding_rate"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil && parsed.FundingRate != "" {
			if r8h, err := strconv.ParseFloat(parsed.FundingRate, 64); err == nil {
				addQuote(VenueFundingQuote{
					Venue:       "Gate.io Futures",
					VenueType:   "CEX",
					FundingAPR:  math.Round(r8h*3*365*100*100) / 100,
					MakerFeeBps: 2.0,
					TakerFeeBps: 5.0,
				})
			}
		}
	}()

	// 4. MEXC Futures (CEX, 8h)
	wg.Add(1)
	go func() {
		defer wg.Done()
		u := fmt.Sprintf("https://contract.mexc.com/api/v1/contract/funding_rate/%s_USDT", s)
		resp, err := client.Get(u)
		if err != nil || resp.StatusCode >= 400 {
			return
		}
		defer resp.Body.Close()
		var parsed struct {
			Data struct {
				FundingRate float64 `json:"fundingRate"`
			} `json:"data"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil {
			addQuote(VenueFundingQuote{
				Venue:       "MEXC Futures",
				VenueType:   "CEX",
				FundingAPR:  math.Round(parsed.Data.FundingRate*3*365*100*100) / 100,
				MakerFeeBps: 0.0,
				TakerFeeBps: 2.0,
			})
		}
	}()

	// 5. Paradex (DEX, 8h)
	wg.Add(1)
	go func() {
		defer wg.Done()
		u := fmt.Sprintf("https://api.prod.paradex.trade/v1/markets/summary?market=%s-USD-PERP", s)
		resp, err := client.Get(u)
		if err != nil || resp.StatusCode >= 400 {
			return
		}
		defer resp.Body.Close()
		var parsed struct {
			Results []struct {
				FundingRate string `json:"funding_rate"`
			} `json:"results"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil && len(parsed.Results) > 0 {
			if r8h, err := strconv.ParseFloat(parsed.Results[0].FundingRate, 64); err == nil {
				addQuote(VenueFundingQuote{
					Venue:       "Paradex",
					VenueType:   "DEX",
					FundingAPR:  math.Round(r8h*3*365*100*100) / 100,
					MakerFeeBps: 0.0,
					TakerFeeBps: 2.0,
				})
			}
		}
	}()

	wg.Wait()
	cache.Set(cacheKey, quotes, 2*time.Minute)
	return quotes
}

func fetchSpotGoldUSD(cache *TTLCache) float64 {
	if cached, ok := cache.Get("spot_xau_usd"); ok {
		return cached.(float64)
	}
	client := &http.Client{Timeout: 4 * time.Second}
	resp, err := client.Get("https://api.gold-api.com/price/XAU")
	if err == nil && resp.StatusCode < 400 {
		defer resp.Body.Close()
		var parsed struct {
			Price float64 `json:"price"`
		}
		if json.NewDecoder(resp.Body).Decode(&parsed) == nil && parsed.Price > 1000 {
			cache.Set("spot_xau_usd", parsed.Price, 3*time.Minute)
			return parsed.Price
		}
	}
	return 3795.15
}

func BuildAIAdvice(cache *TTLCache, w WalletScanResult, manualAssets ...ManualAssetInput) AIAdvisorReport {
	var (
		pools          []llamaPool
		hlFunding      map[string]float64
		bnFunding      map[string]float64
		bybitFunding   map[string]float64
		dydxFunding    map[string]float64
		orderlyFunding map[string]float64
		cmcCoins       []CoinMarket
		globalMetrics  GlobalMetrics
		fng            FearGreedMetric
		spotGold       float64
	)
	var wg sync.WaitGroup
	wg.Add(10)
	go func() { defer wg.Done(); pools = fetchDeFiLlamaPools(cache) }()
	go func() { defer wg.Done(); hlFunding = fetchHyperliquidFundingMap(cache) }()
	go func() { defer wg.Done(); bnFunding = fetchBinanceFundingMap(cache) }()
	go func() { defer wg.Done(); bybitFunding = fetchBybitFundingMap(cache) }()
	go func() { defer wg.Done(); dydxFunding = fetchDydxFundingMap(cache) }()
	go func() { defer wg.Done(); orderlyFunding = fetchOrderlyFundingMap(cache) }()
	go func() { defer wg.Done(); cmcCoins, _, _, _ = FetchCMCListings(cache) }()
	go func() { defer wg.Done(); globalMetrics = FetchGlobalMetrics(cache) }()
	go func() { defer wg.Done(); fng = FetchCMCFearAndGreed(cache) }()
	go func() { defer wg.Done(); spotGold = fetchSpotGoldUSD(cache) }()
	wg.Wait()

	cmcBySym := make(map[string]CoinMarket, len(cmcCoins))
	for _, c := range cmcCoins {
		cmcBySym[strings.ToUpper(c.Symbol)] = c
	}

	// Build CMC Market Regime & Portfolio Alignment
	regimeVerdict := "Neutral Consolidation"
	if fng.Value <= 25 {
		regimeVerdict = "Extreme Fear (Defensive)"
	} else if fng.Value <= 42 {
		regimeVerdict = "Risk-Off / Fear"
	} else if fng.Value >= 72 {
		regimeVerdict = "Greed / Overheated"
	} else if globalMetrics.BTCDominance >= 56 {
		regimeVerdict = "BTC Dominance Regime"
	}

	var perpGross, maxLev float64
	for _, p := range w.Perps {
		perpGross += p.SizeUSD
		if p.Leverage > maxLev {
			maxLev = p.Leverage
		}
	}
	alignment := "Balanced exposure relative to current CMC market regime."
	if fng.Value <= 38 && maxLev >= 10 {
		alignment = fmt.Sprintf("Regime warning: CMC Fear & Greed is %d (%s) while you carry %.0fx leveraged perps ($%.0f notional).", fng.Value, fng.Label, maxLev, perpGross)
	} else if fng.Value >= 70 && w.TotalDebtUSD > 0 {
		alignment = fmt.Sprintf("Elevated greed (%d/100) with $%.0f active DeFi debt. Consider trimming leverage or locking profits.", fng.Value, w.TotalDebtUSD)
	} else if len(w.Perps) == 0 && w.WalletUSD > 0 {
		alignment = fmt.Sprintf("Spot-heavy posture aligns cleanly with %s (BTC Dom %.1f%%).", regimeVerdict, globalMetrics.BTCDominance)
	}

	// Build CMC Liquidity & Dilution Risk Audit strictly for user's held tokens
	auditedTokens := make([]TokenRiskAudit, 0, len(w.Tokens))
	seenAudit := map[string]bool{}
	var highDilutionUSD, thinLiqUSD float64
	for _, t := range w.Tokens {
		if t.ValueUSD < 10 {
			continue
		}
		sym := strings.ToUpper(t.Symbol)
		if seenAudit[sym] {
			continue
		}
		seenAudit[sym] = true
		cm, ok := cmcBySym[sym]
		if !ok {
			continue
		}
		fdvRatio := 1.0
		if cm.MarketCap > 0 && cm.FDV > 0 {
			fdvRatio = math.Round((cm.FDV/cm.MarketCap)*100) / 100
		}
		note := "Healthy float & deep liquidity"
		if cm.FloatPct < 35 {
			highDilutionUSD += t.ValueUSD
			note = fmt.Sprintf("High dilution risk: only %.1f%% circulating (FDV/MCap %.1fx)", cm.FloatPct, fdvRatio)
		} else if cm.LiquidityPct < 1.5 {
			thinLiqUSD += t.ValueUSD
			note = fmt.Sprintf("Thin 24h liquidity: %.2f%% Vol/MCap ratio", cm.LiquidityPct)
		}
		auditedTokens = append(auditedTokens, TokenRiskAudit{
			Symbol:       sym,
			CoinID:       cm.ID,
			ValueUSD:     math.Round(t.ValueUSD*100) / 100,
			FloatPct:     cm.FloatPct,
			LiquidityPct: cm.LiquidityPct,
			FDVRatio:     fdvRatio,
			Signal:       cm.Signal,
			RiskNote:     note,
		})
	}
	sort.Slice(auditedTokens, func(i, j int) bool {
		return auditedTokens[i].ValueUSD > auditedTokens[j].ValueUSD
	})

	// Build Tokenized Gold (XAUT/PAXG on CMC) vs Physical Gold Spot Parity
	rwaParity := make([]RWAParityItem, 0, 2)
	for _, goldSym := range []string{"XAUT", "PAXG"} {
		if cm, ok := cmcBySym[goldSym]; ok && cm.Price > 0 && spotGold > 0 {
			spread := math.Round(((cm.Price-spotGold)/spotGold)*10000) / 100
			st := "At Parity"
			if spread >= 0.35 {
				st = "Premium"
			} else if spread <= -0.35 {
				st = "Discount"
			}
			rwaParity = append(rwaParity, RWAParityItem{
				Symbol:       goldSym,
				Name:         cm.Name,
				CoinID:       cm.ID,
				TokenPrice:   math.Round(cm.Price*100) / 100,
				PhysicalSpot: math.Round(spotGold*100) / 100,
				SpreadPct:    spread,
				Status:       st,
			})
		}
	}

	// Enrich audited tokens with CMC Pro /v2/cryptocurrency/info metadata (launch date + website)
	if len(auditedTokens) > 0 {
		syms := make([]string, 0, len(auditedTokens))
		for _, at := range auditedTokens {
			syms = append(syms, at.Symbol)
		}
		if metaMap := FetchCMCTokenInfo(cache, syms); len(metaMap) > 0 {
			for i := range auditedTokens {
				if m, ok := metaMap[strings.ToUpper(auditedTokens[i].Symbol)]; ok {
					auditedTokens[i].DateLaunched = m.DateLaunched
					auditedTokens[i].Website = m.Website
				}
			}
		}
	}

	sectors := FetchCMCCategories(cache)

	report := AIAdvisorReport{
		Address:     w.Address,
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		MarketRegime: &MarketRegimeSnapshot{
			FearGreedValue:     fng.Value,
			FearGreedLabel:     fng.Label,
			BTCDominance:       globalMetrics.BTCDominance,
			ETHDominance:       globalMetrics.ETHDominance,
			TotalMarketCapUSD:  globalMetrics.TotalMarketCap,
			TotalVolume24hUSD:  globalMetrics.TotalVolume24h,
			RegimeVerdict:      regimeVerdict,
			PortfolioAlignment: alignment,
		},
		SectorRotation: sectors,
		DilutionAudit: &DilutionAuditSummary{
			HighDilutionUSD:  math.Round(highDilutionUSD*100) / 100,
			ThinLiquidityUSD: math.Round(thinLiqUSD*100) / 100,
			AuditedTokens:    auditedTokens,
		},
		RWAParity: rwaParity,
		DataSources: []string{
			"CoinMarketCap Pro API",
			"DeFiLlama Yields",
			"Hyperliquid",
			"dYdX v4",
			"Orderly Network",
			"Paradex",
			"Binance Futures",
			"Bybit Perps",
			"OKX Perps",
			"Bitget Futures",
			"Gate.io Futures",
			"MEXC Futures",
		},
	}

	// 1. Gainers & Losers across wallet tokens
	var totalSpotValue, totalDeltaUSD float64
	movers := make([]TokenMover, 0, len(w.Tokens))
	for _, t := range w.Tokens {
		if t.ValueUSD < 1 {
			continue
		}
		totalSpotValue += t.ValueUSD
	}
	for _, t := range w.Tokens {
		if t.ValueUSD < 1 {
			continue
		}
		impact := t.ValueUSD * (t.Change24 / 100.0)
		totalDeltaUSD += impact
		weight := 0.0
		if totalSpotValue > 0 {
			weight = math.Round((t.ValueUSD/totalSpotValue)*1000) / 10
		}
		movers = append(movers, TokenMover{
			Symbol:       t.Symbol,
			Name:         t.Name,
			Chain:        t.Chain,
			CoinID:       t.CoinID,
			ValueUSD:     math.Round(t.ValueUSD*100) / 100,
			Change24hPct: math.Round(t.Change24*100) / 100,
			Impact24hUSD: math.Round(impact*100) / 100,
			WeightPct:    weight,
		})
	}
	report.Total24hDeltaUSD = math.Round(totalDeltaUSD*100) / 100
	if totalSpotValue > 0 {
		report.Total24hDeltaPct = math.Round((totalDeltaUSD/totalSpotValue)*10000) / 100
	}

	gainers := make([]TokenMover, 0)
	losers := make([]TokenMover, 0)
	for _, m := range movers {
		if m.Change24hPct >= 0 {
			gainers = append(gainers, m)
		} else {
			losers = append(losers, m)
		}
	}
	sort.Slice(gainers, func(i, j int) bool {
		return gainers[i].Impact24hUSD > gainers[j].Impact24hUSD
	})
	sort.Slice(losers, func(i, j int) bool {
		return losers[i].Impact24hUSD < losers[j].Impact24hUSD
	})
	if len(gainers) > 5 {
		gainers = gainers[:5]
	}
	if len(losers) > 5 {
		losers = losers[:5]
	}
	report.TopGainers = gainers
	report.TopLosers = losers

	// 2. Yield Optimizer (idle spot tokens + existing DeFi positions)
	yieldOps := make([]YieldOpportunity, 0)
	seenAsset := map[string]bool{}
	for _, t := range w.Tokens {
		if t.ValueUSD < 25 {
			continue
		}
		norm := normalizeYieldAsset(t.Symbol)
		if seenAsset[norm+"_"+t.Chain] {
			continue
		}
		if best, ok := findBestPoolForAsset(pools, t.Symbol); ok && best.APY >= 1.5 {
			seenAsset[norm+"_"+t.Chain] = true
			extra := math.Round(t.ValueUSD*(best.APY/100.0)*100) / 100
			yieldOps = append(yieldOps, YieldOpportunity{
				Asset:          t.Symbol,
				CurrentHoldUSD: math.Round(t.ValueUSD*100) / 100,
				CurrentSource:  fmt.Sprintf("Idle on %s", t.Chain),
				CurrentAPY:     0,
				BestProtocol:   best.Project,
				BestChain:      best.Chain,
				BestPool:       best.Symbol,
				BestAPY:        math.Round(best.APY*100) / 100,
				PoolTVL:        best.TVLUsd,
				ExtraYearlyUSD: extra,
				Reason:         fmt.Sprintf("Move idle %s ($%.0f) into %s (%s) for %.2f%% APY instead of earning 0%%.", t.Symbol, t.ValueUSD, best.Project, best.Chain, best.APY),
			})
		}
	}
	for _, d := range w.DeFi {
		if d.SuppliedUSD < 50 {
			continue
		}
		guessAsset := "USDC"
		if strings.Contains(strings.ToLower(d.Category), "staking") || strings.Contains(strings.ToLower(d.Protocol), "lido") {
			guessAsset = "ETH"
		} else if strings.Contains(strings.ToLower(d.Chain), "solana") {
			guessAsset = "SOL"
		}
		if best, ok := findBestPoolForAsset(pools, guessAsset); ok && best.APY > d.SupplyAPY+1.0 {
			extra := math.Round(d.SuppliedUSD*((best.APY-d.SupplyAPY)/100.0)*100) / 100
			yieldOps = append(yieldOps, YieldOpportunity{
				Asset:          guessAsset,
				CurrentHoldUSD: math.Round(d.SuppliedUSD*100) / 100,
				CurrentSource:  fmt.Sprintf("%s (%s)", d.Protocol, d.Chain),
				CurrentAPY:     math.Round(d.SupplyAPY*100) / 100,
				BestProtocol:   best.Project,
				BestChain:      best.Chain,
				BestPool:       best.Symbol,
				BestAPY:        math.Round(best.APY*100) / 100,
				PoolTVL:        best.TVLUsd,
				ExtraYearlyUSD: extra,
				Reason:         fmt.Sprintf("%s currently yields %.2f%% APY; %s (%s) offers %.2f%% APY (+$%.0f/yr).", d.Protocol, d.SupplyAPY, best.Project, best.Chain, best.APY, extra),
			})
		}
	}
	sort.Slice(yieldOps, func(i, j int) bool {
		return yieldOps[i].ExtraYearlyUSD > yieldOps[j].ExtraYearlyUSD
	})
	if len(yieldOps) > 5 {
		yieldOps = yieldOps[:5]
	}
	report.YieldOpportunities = yieldOps

	// 3. Perp Funding & Fee Optimizer (10 Live CEX & DEX Venues)
	collectExtra := func(market string) []VenueFundingQuote {
		sym := strings.ToUpper(strings.TrimSuffix(strings.TrimSuffix(market, "-PERP"), "USDT"))
		extras := make([]VenueFundingQuote, 0, 6)
		if ordAPR, ok := orderlyFunding[sym]; ok {
			extras = append(extras, VenueFundingQuote{
				Venue:       "Orderly Network",
				VenueType:   "DEX",
				FundingAPR:  ordAPR,
				MakerFeeBps: 0.0,
				TakerFeeBps: 3.0,
			})
		}
		extras = append(extras, fetchExtraPerpVenues(cache, sym)...)
		return extras
	}

	perpAdvices := make([]PerpAdvice, 0)
	// Strictly analyze ONLY open perpetual positions actually held by the user
	for _, p := range w.Perps {
		perpAdvices = append(perpAdvices, evaluatePerpVenue(p.Market, p.Side, p.SizeUSD, p.Protocol, hlFunding, bnFunding, bybitFunding, dydxFunding, collectExtra(p.Market)...))
	}
	report.PerpAdvices = perpAdvices

	// 4. Health Score & Prioritized Action Items
	score := 88
	actions := make([]AIActionItem, 0)

	for _, d := range w.DeFi {
		if d.BorrowedUSD > 0 && d.HealthFactor < 1.5 {
			score -= 22
			actions = append(actions, AIActionItem{
				Category:           "DEFI",
				Severity:           "high",
				Title:              fmt.Sprintf("Low Health Factor on %s (HF %.2f)", d.Protocol, d.HealthFactor),
				Detail:             fmt.Sprintf("A %.1f%% collateral drop triggers liquidation. Repay debt or add collateral to raise HF above 1.80.", d.LiquidationDropPct),
				EstimatedImpactUSD: d.BorrowedUSD,
			})
		} else if d.BorrowedUSD > 0 && d.HealthFactor < 2.0 {
			score -= 8
			actions = append(actions, AIActionItem{
				Category:           "DEFI",
				Severity:           "medium",
				Title:              fmt.Sprintf("Monitor %s Borrow Position (HF %.2f)", d.Protocol, d.HealthFactor),
				Detail:             fmt.Sprintf("Borrowing $%.0f at %.2f%% APY. Keep an alert armed for a %.1f%% market dip.", d.BorrowedUSD, d.BorrowAPY, d.LiquidationDropPct),
				EstimatedImpactUSD: d.BorrowedUSD,
			})
		}
	}

	for _, p := range w.Perps {
		if p.LiqDistancePct > 0 && p.LiqDistancePct < 15 {
			score -= 18
			actions = append(actions, AIActionItem{
				Category:           "PERP",
				Severity:           "high",
				Title:              fmt.Sprintf("Tight Liquidation Distance on %s %s (%.1f%%)", p.Market, p.Side, p.LiqDistancePct),
				Detail:             fmt.Sprintf("%.1fx leverage on %s with $%.0f size. Add margin or trim size to widen liquidation buffer.", p.Leverage, p.Protocol, p.SizeUSD),
				EstimatedImpactUSD: p.MarginUSD,
			})
		}
	}

	if len(yieldOps) > 0 && yieldOps[0].ExtraYearlyUSD >= 20 {
		actions = append(actions, AIActionItem{
			Category:           "YIELD",
			Severity:           "opportunity",
			Title:              fmt.Sprintf("Earn +$%.0f/yr on %s via %s", yieldOps[0].ExtraYearlyUSD, yieldOps[0].Asset, yieldOps[0].BestProtocol),
			Detail:             yieldOps[0].Reason,
			EstimatedImpactUSD: yieldOps[0].ExtraYearlyUSD,
		})
	}

	for _, pa := range perpAdvices {
		if pa.MonthlySaveUSD >= 5 && !strings.EqualFold(pa.CurrentVenue, pa.BestVenue) {
			actions = append(actions, AIActionItem{
				Category:           "PERP",
				Severity:           "opportunity",
				Title:              fmt.Sprintf("Lower %s Funding on %s", pa.Market, pa.BestVenue),
				Detail:             pa.Recommendation,
				EstimatedImpactUSD: math.Round(pa.MonthlySaveUSD*12*100) / 100,
			})
		}
	}

	if len(losers) > 0 && losers[0].Impact24hUSD < -25 {
		actions = append(actions, AIActionItem{
			Category:           "SPOT",
			Severity:           "medium",
			Title:              fmt.Sprintf("Top Portfolio Drag: %s (%.2f%%)", losers[0].Symbol, losers[0].Change24hPct),
			Detail:             fmt.Sprintf("%s accounted for -$%.2f of 24h portfolio drawdown (%.1f%% of spot weight).", losers[0].Symbol, math.Abs(losers[0].Impact24hUSD), losers[0].WeightPct),
			EstimatedImpactUSD: math.Abs(losers[0].Impact24hUSD),
		})
	}

	if score < 25 {
		score = 25
	}
	if score > 98 {
		score = 98
	}
	report.HealthScore = score
	if score >= 80 {
		report.RiskVerdict = "Healthy & Optimizable"
	} else if score >= 55 {
		report.RiskVerdict = "Moderate Risk"
	} else {
		report.RiskVerdict = "Action Required"
	}

	report.ActionItems = actions
	report.ExecutiveSummary = buildSummaryText(w, report, manualAssets)
	if llmSummary := tryLLMSummary(cache, w, report, manualAssets); llmSummary != "" {
		report.ExecutiveSummary = llmSummary
	}

	return report
}

func evaluatePerpVenue(market, side string, sizeUSD float64, currentVenue string, hlMap, bnMap, bybitMap, dydxMap map[string]float64, extra ...VenueFundingQuote) PerpAdvice {
	sym := strings.ToUpper(strings.TrimSuffix(strings.TrimSuffix(market, "-PERP"), "USDT"))
	venues := make([]VenueFundingQuote, 0, 10)
	if hlAPR, ok := hlMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Hyperliquid", VenueType: "DEX", FundingAPR: hlAPR, MakerFeeBps: 1.5, TakerFeeBps: 4.5})
	}
	if dydxAPR, ok := dydxMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "dYdX v4", VenueType: "DEX", FundingAPR: dydxAPR, MakerFeeBps: 1.0, TakerFeeBps: 5.0})
	}
	if bnAPR, ok := bnMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Binance Futures", VenueType: "CEX", FundingAPR: bnAPR, MakerFeeBps: 2.0, TakerFeeBps: 5.0})
	}
	if bybitAPR, ok := bybitMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Bybit Perps", VenueType: "CEX", FundingAPR: bybitAPR, MakerFeeBps: 2.0, TakerFeeBps: 5.5})
	}
	for _, ex := range extra {
		venues = append(venues, ex)
	}
	if len(venues) == 0 {
		return PerpAdvice{Market: sym, UserSide: side, UserSizeUSD: sizeUSD, CurrentVenue: currentVenue}
	}
	hlAPR := venues[0].FundingAPR

	isShort := strings.EqualFold(side, "SHORT")
	for i := range venues {
		// Lower funding cost is better for LONG; higher positive funding (paid to shorts) is better for SHORT
		effectiveFundingCost := venues[i].FundingAPR
		if isShort {
			effectiveFundingCost = -venues[i].FundingAPR
		}
		// Include annualized 1 round-trip taker fee weight
		venues[i].NetCostScore = math.Round((effectiveFundingCost+venues[i].TakerFeeBps*0.1)*100) / 100
	}
	sort.Slice(venues, func(i, j int) bool {
		return venues[i].NetCostScore < venues[j].NetCostScore
	})
	bestIdx := 0
	venues[bestIdx].IsRecommended = true

	currAPR := hlAPR
	for _, v := range venues {
		if strings.Contains(strings.ToLower(v.Venue), strings.ToLower(currentVenue)) {
			currAPR = v.FundingAPR
			break
		}
	}

	best := venues[bestIdx]
	aprDiff := currAPR - best.FundingAPR
	if isShort {
		aprDiff = best.FundingAPR - currAPR
	}
	if aprDiff < 0 {
		aprDiff = 0
	}
	monthlySave := math.Round((sizeUSD*(aprDiff/100.0)/12.0)*100) / 100
	rec := fmt.Sprintf("Best venue for %s %s is %s (%.2f%% APR funding, %.1f bps taker fee).", sym, side, best.Venue, best.FundingAPR, best.TakerFeeBps)
	if monthlySave > 1 && !strings.EqualFold(currentVenue, best.Venue) {
		rec = fmt.Sprintf("%s %s on %s pays %.2f%% APR vs %.2f%% on %s, saving ~$%.2f/mo on $%.0f size.", sym, side, currentVenue, currAPR, best.FundingAPR, best.Venue, monthlySave, sizeUSD)
	}

	return PerpAdvice{
		Market:           sym,
		UserSide:         side,
		UserSizeUSD:      math.Round(sizeUSD*100) / 100,
		CurrentVenue:     currentVenue,
		CurrentAPR:       currAPR,
		BestVenue:        best.Venue,
		BestAPR:          best.FundingAPR,
		MonthlySaveUSD:   monthlySave,
		Recommendation:   rec,
		VenueComparisons: venues,
	}
}

func buildSummaryText(w WalletScanResult, r AIAdvisorReport, manualAssets []ManualAssetInput) string {
	var offchainUSD float64
	for _, m := range manualAssets {
		offchainUSD += m.ValueUSD
	}
	totalNW := w.TotalNetWorth + offchainUSD

	sign := "+"
	if r.Total24hDeltaUSD < 0 {
		sign = "-"
	}
	absDelta := math.Abs(r.Total24hDeltaUSD)
	parts := []string{
		fmt.Sprintf("Your portfolio net worth is $%.0f (Wallet $%.0f, DeFi $%.0f, Perps $%.0f, Cash/Metals/RWA $%.0f).", totalNW, w.WalletUSD, w.DeFiNetUSD, w.PerpEquityUSD, offchainUSD),
	}
	if len(r.TopGainers) > 0 && len(r.TopLosers) > 0 {
		parts = append(parts, fmt.Sprintf("24h spot delta is %+.2f%% (%s$%.0f), led by %s (%+.2f%%) and dragged by %s (%.2f%%).", r.Total24hDeltaPct, sign, absDelta, r.TopGainers[0].Symbol, r.TopGainers[0].Change24hPct, r.TopLosers[0].Symbol, r.TopLosers[0].Change24hPct))
	} else if len(r.TopGainers) > 0 {
		parts = append(parts, fmt.Sprintf("24h spot delta is %+.2f%% (%s$%.0f), led by %s (%+.2f%%).", r.Total24hDeltaPct, sign, absDelta, r.TopGainers[0].Symbol, r.TopGainers[0].Change24hPct))
	}
	if len(r.YieldOpportunities) > 0 {
		parts = append(parts, fmt.Sprintf("Top yield upgrade on your held assets: %s on %s at %.2f%% APY (+$%.0f/yr).", r.YieldOpportunities[0].Asset, r.YieldOpportunities[0].BestProtocol, r.YieldOpportunities[0].BestAPY, r.YieldOpportunities[0].ExtraYearlyUSD))
	}
	return strings.Join(parts, " ")
}

func tryLLMSummary(cache *TTLCache, w WalletScanResult, r AIAdvisorReport, manualAssets []ManualAssetInput) string {
	var offchainUSD float64
	offchainItems := make([]string, 0, len(manualAssets))
	for _, m := range manualAssets {
		offchainUSD += m.ValueUSD
		offchainItems = append(offchainItems, fmt.Sprintf("%s (%s %.4g %s = $%.0f)", m.Label, m.Symbol, m.Amount, m.Unit, m.ValueUSD))
	}
	cacheKey := fmt.Sprintf("ai_summary_%s_%.0f_%d", strings.ToLower(w.Address), offchainUSD, len(manualAssets))
	if cached, ok := cache.Get(cacheKey); ok {
		return cached.(string)
	}

	apiKey := strings.TrimSpace(os.Getenv("OPENCODE_API_KEY"))
	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("OPENCODE_BASE_URL")), "/")
	model := strings.TrimSpace(os.Getenv("OPENCODE_MODEL"))
	if apiKey == "" {
		apiKey = strings.TrimSpace(os.Getenv("OPENAI_API_KEY"))
		baseURL = "https://api.openai.com/v1"
		model = "gpt-4o-mini"
	} else {
		if baseURL == "" {
			baseURL = "https://opencode.ai/zen/go/v1"
		}
		if model == "" {
			model = "deepseek-v4.1-flash"
		}
	}
	if apiKey == "" {
		return ""
	}

	heldTokens := make([]string, 0, len(w.Tokens))
	for _, t := range w.Tokens {
		if t.ValueUSD >= 1 {
			heldTokens = append(heldTokens, fmt.Sprintf("%s=$%.0f (%+.1f%%)", t.Symbol, t.ValueUSD, t.Change24))
		}
	}
	heldPerps := make([]string, 0, len(w.Perps))
	for _, p := range w.Perps {
		heldPerps = append(heldPerps, fmt.Sprintf("%s %s %.0fx size=$%.0f pnl=$%+.0f", p.Market, p.Side, p.Leverage, p.SizeUSD, p.UnrealizedPnL))
	}
	heldDeFi := make([]string, 0, len(w.DeFi))
	for _, d := range w.DeFi {
		heldDeFi = append(heldDeFi, fmt.Sprintf("%s supplied=$%.0f borrowed=$%.0f HF=%.2f", d.Protocol, d.SuppliedUSD, d.BorrowedUSD, d.HealthFactor))
	}

	joinOrNone := func(list []string) string {
		if len(list) == 0 {
			return "none"
		}
		if len(list) > 8 {
			list = list[:8]
		}
		return strings.Join(list, ", ")
	}

	totalNW := w.TotalNetWorth + offchainUSD
	prompt := fmt.Sprintf(
		"Portfolio snapshot ONLY (do not mention any asset not listed here): TotalNetWorth=$%.0f | SpotTokens=[%s] | OpenPerps=[%s] | DeFi=[%s] | CashMetalsRWA=[%s]. Summarize the user's current holdings, main concentration or risk, and top optimization strictly on these held assets in 2 crisp sentences with exact dollar figures.",
		totalNW,
		joinOrNone(heldTokens),
		joinOrNone(heldPerps),
		joinOrNone(heldDeFi),
		joinOrNone(offchainItems),
	)

	body, _ := json.Marshal(map[string]any{
		"model": model,
		"messages": []map[string]string{
			{"role": "system", "content": "You are a strict portfolio-only advisor. Analyze ONLY the exact assets, positions, and numbers present in the user's portfolio. NEVER mention, suggest, or talk about any coin, market, or position the user does not hold. Reply in 2 concise, direct sentences using exact numbers and zero em-dashes."},
			{"role": "user", "content": prompt},
		},
		"max_tokens":  600,
		"temperature": 0.15,
	})
	req, _ := http.NewRequest("POST", baseURL+"/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "opencode/1.0")
	req.Header.Set("x-opencode-session", "prism-advisor-"+strings.ToLower(w.Address))
	client := &http.Client{Timeout: 25 * time.Second}
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return ""
	}
	defer resp.Body.Close()
	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || len(parsed.Choices) == 0 {
		return ""
	}
	out := strings.ReplaceAll(strings.TrimSpace(parsed.Choices[0].Message.Content), "—", "-")
	if out != "" {
		cache.Set(cacheKey, out, 3*time.Minute)
	}
	return out
}
