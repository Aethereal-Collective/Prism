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

type AIAdvisorReport struct {
	Address            string             `json:"address"`
	GeneratedAt        string             `json:"generated_at"`
	HealthScore        int                `json:"health_score"`
	RiskVerdict        string             `json:"risk_verdict"`
	ExecutiveSummary   string             `json:"executive_summary"`
	Total24hDeltaUSD   float64            `json:"total_24h_delta_usd"`
	Total24hDeltaPct   float64            `json:"total_24h_delta_pct"`
	TopGainers         []TokenMover       `json:"top_gainers"`
	TopLosers          []TokenMover       `json:"top_losers"`
	YieldOpportunities []YieldOpportunity `json:"yield_opportunities"`
	PerpAdvices        []PerpAdvice       `json:"perp_advices"`
	ActionItems        []AIActionItem     `json:"action_items"`
	DataSources        []string           `json:"data_sources"`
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

func BuildAIAdvice(cache *TTLCache, w WalletScanResult) AIAdvisorReport {
	pools := fetchDeFiLlamaPools(cache)
	hlFunding := fetchHyperliquidFundingMap(cache)
	bnFunding := fetchBinanceFundingMap(cache)
	bybitFunding := fetchBybitFundingMap(cache)
	dydxFunding := fetchDydxFundingMap(cache)

	report := AIAdvisorReport{
		Address:     w.Address,
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		DataSources: []string{"DeFiLlama Yields API", "Hyperliquid Perps Info", "Binance Futures Funding", "Bybit v5 Linear", "dYdX v4 Indexer"},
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

	// 3. Perp Funding & Fee Optimizer
	perpAdvices := make([]PerpAdvice, 0)
	if len(w.Perps) > 0 {
		for _, p := range w.Perps {
			perpAdvices = append(perpAdvices, evaluatePerpVenue(p.Market, p.Side, p.SizeUSD, p.Protocol, hlFunding, bnFunding, bybitFunding, dydxFunding))
		}
	} else {
		// Provide market benchmarks for BTC & ETH so user can see best venue before opening
		perpAdvices = append(perpAdvices, evaluatePerpVenue("ETH", "LONG", 10000, "Hyperliquid", hlFunding, bnFunding, bybitFunding, dydxFunding))
		perpAdvices = append(perpAdvices, evaluatePerpVenue("BTC", "LONG", 10000, "Hyperliquid", hlFunding, bnFunding, bybitFunding, dydxFunding))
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
	report.ExecutiveSummary = buildSummaryText(w, report)
	if llmSummary := tryLLMSummary(cache, w, report); llmSummary != "" {
		report.ExecutiveSummary = llmSummary
	}

	return report
}

func evaluatePerpVenue(market, side string, sizeUSD float64, currentVenue string, hlMap, bnMap, bybitMap, dydxMap map[string]float64) PerpAdvice {
	sym := strings.ToUpper(strings.TrimSuffix(strings.TrimSuffix(market, "-PERP"), "USDT"))
	venues := make([]VenueFundingQuote, 0, 4)
	if hlAPR, ok := hlMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Hyperliquid", FundingAPR: hlAPR, MakerFeeBps: 1.5, TakerFeeBps: 4.5})
	}
	if bnAPR, ok := bnMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Binance Futures", FundingAPR: bnAPR, MakerFeeBps: 2.0, TakerFeeBps: 5.0})
	}
	if bybitAPR, ok := bybitMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "Bybit Perps", FundingAPR: bybitAPR, MakerFeeBps: 2.0, TakerFeeBps: 5.5})
	}
	if dydxAPR, ok := dydxMap[sym]; ok {
		venues = append(venues, VenueFundingQuote{Venue: "dYdX v4", FundingAPR: dydxAPR, MakerFeeBps: 1.0, TakerFeeBps: 5.0})
	}
	if len(venues) == 0 {
		return PerpAdvice{Market: sym, UserSide: side, UserSizeUSD: sizeUSD, CurrentVenue: currentVenue}
	}
	hlAPR := venues[0].FundingAPR

	isShort := strings.EqualFold(side, "SHORT")
	bestIdx := 0
	for i := range venues {
		// Lower funding cost is better for LONG; higher positive funding (paid to shorts) is better for SHORT
		effectiveFundingCost := venues[i].FundingAPR
		if isShort {
			effectiveFundingCost = -venues[i].FundingAPR
		}
		// Include annualized 1 round-trip taker fee weight
		venues[i].NetCostScore = math.Round((effectiveFundingCost+venues[i].TakerFeeBps*0.1)*100) / 100
		if venues[i].NetCostScore < venues[bestIdx].NetCostScore {
			bestIdx = i
		}
	}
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

func buildSummaryText(w WalletScanResult, r AIAdvisorReport) string {
	sign := "+"
	if r.Total24hDeltaUSD < 0 {
		sign = "-"
	}
	absDelta := math.Abs(r.Total24hDeltaUSD)
	parts := []string{
		fmt.Sprintf("Net worth $%.0f across %d chains (Wallet $%.0f, DeFi $%.0f, Perps $%.0f).", w.TotalNetWorth, len(w.Chains), w.WalletUSD, w.DeFiNetUSD, w.PerpEquityUSD),
	}
	if len(r.TopGainers) > 0 && len(r.TopLosers) > 0 {
		parts = append(parts, fmt.Sprintf("24h spot delta is %+.2f%% (%s$%.0f), led by %s (%+.2f%%) and dragged by %s (%.2f%%).", r.Total24hDeltaPct, sign, absDelta, r.TopGainers[0].Symbol, r.TopGainers[0].Change24hPct, r.TopLosers[0].Symbol, r.TopLosers[0].Change24hPct))
	} else if len(r.TopGainers) > 0 {
		parts = append(parts, fmt.Sprintf("24h spot delta is %+.2f%% (%s$%.0f), led by %s (%+.2f%%).", r.Total24hDeltaPct, sign, absDelta, r.TopGainers[0].Symbol, r.TopGainers[0].Change24hPct))
	}
	if len(r.YieldOpportunities) > 0 {
		parts = append(parts, fmt.Sprintf("Top yield upgrade: %s on %s at %.2f%% APY (+$%.0f/yr).", r.YieldOpportunities[0].Asset, r.YieldOpportunities[0].BestProtocol, r.YieldOpportunities[0].BestAPY, r.YieldOpportunities[0].ExtraYearlyUSD))
	}
	return strings.Join(parts, " ")
}

func tryLLMSummary(cache *TTLCache, w WalletScanResult, r AIAdvisorReport) string {
	cacheKey := "ai_summary_" + strings.ToLower(w.Address)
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

	topGainer := "none"
	if len(r.TopGainers) > 0 {
		topGainer = fmt.Sprintf("%s (%+.2f%%, +$%.0f)", r.TopGainers[0].Symbol, r.TopGainers[0].Change24hPct, r.TopGainers[0].Impact24hUSD)
	}
	topLoser := "none"
	if len(r.TopLosers) > 0 {
		topLoser = fmt.Sprintf("%s (%.2f%%, $%.0f)", r.TopLosers[0].Symbol, r.TopLosers[0].Change24hPct, r.TopLosers[0].Impact24hUSD)
	}
	topYield := "none"
	if len(r.YieldOpportunities) > 0 {
		y := r.YieldOpportunities[0]
		topYield = fmt.Sprintf("%s on %s (%s) at %.2f%% APY (+$%.0f/yr)", y.Asset, y.BestProtocol, y.BestChain, y.BestAPY, y.ExtraYearlyUSD)
	}
	topPerp := "none"
	if len(r.PerpAdvices) > 0 {
		p := r.PerpAdvices[0]
		topPerp = fmt.Sprintf("%s %s best on %s (%.2f%% APR, save ~$%.0f/mo)", p.Market, p.UserSide, p.BestVenue, p.BestAPR, p.MonthlySaveUSD)
	}

	prompt := fmt.Sprintf(
		"Analyze this crypto portfolio in 2 crisp, direct sentences with exact dollar figures and zero em-dashes: NetWorth=$%.0f (Wallet=$%.0f, DeFi=$%.0f, Debt=$%.0f, HF=%.2f, Perps=$%.0f), 24hDelta=%+.2f%% ($%.0f), TopGainer=%s, TopLoser=%s, BestYieldUpgrade=%s, BestPerpVenue=%s.",
		w.TotalNetWorth, w.WalletUSD, w.DeFiNetUSD, w.TotalDebtUSD, w.HealthFactor, w.PerpEquityUSD,
		r.Total24hDeltaPct, r.Total24hDeltaUSD, topGainer, topLoser, topYield, topPerp,
	)

	body, _ := json.Marshal(map[string]any{
		"model": model,
		"messages": []map[string]string{
			{"role": "system", "content": "You are a sharp quantitative DeFi and Perpetual Futures portfolio advisor. Reply in 2 concise, direct sentences using exact numbers. Never use em-dashes or fluff."},
			{"role": "user", "content": prompt},
		},
		"max_tokens":  600,
		"temperature": 0.2,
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
