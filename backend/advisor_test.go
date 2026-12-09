package main

import (
	"encoding/json"
	"testing"
	"time"
)

func TestTTLCache(t *testing.T) {
	c := NewTTLCache()
	c.Set("k1", "v1", 50*time.Millisecond)
	if val, ok := c.Get("k1"); !ok || val != "v1" {
		t.Fatalf("expected cached value v1, got %v (ok=%v)", val, ok)
	}
	time.Sleep(70 * time.Millisecond)
	if _, ok := c.Get("k1"); ok {
		t.Fatalf("expected key k1 to expire")
	}
}

func TestComputeSignal(t *testing.T) {
	cases := []struct {
		liq, flt, chg float64
		want          string
	}{
		{18.0, 80.0, 5.2, "Breakout"},
		{8.0, 20.0, 1.0, "High Dilution"},
		{0.9, 90.0, 0.5, "Thin Liquidity"},
		{10.0, 85.0, 1.2, "Healthy"},
	}
	for _, tc := range cases {
		got := computeSignal(tc.liq, tc.flt, tc.chg)
		if got != tc.want {
			t.Errorf("computeSignal(%.1f, %.1f, %.1f) = %q, want %q", tc.liq, tc.flt, tc.chg, got, tc.want)
		}
	}
}

func TestNormalizeYieldAsset(t *testing.T) {
	cases := map[string]string{
		"WETH":    "ETH",
		"stETH":   "ETH",
		"jitoSOL": "SOL",
		"USDC.e":  "USDC",
		"WBTC":    "BTC",
		"USDT":    "USDT",
	}
	for in, want := range cases {
		if got := normalizeYieldAsset(in); got != want {
			t.Errorf("normalizeYieldAsset(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestFindBestPoolForAsset(t *testing.T) {
	pools := fallbackLlamaPools()
	best, ok := findBestPoolForAsset(pools, "USDC")
	if !ok {
		t.Fatalf("expected to find USDC yield pool")
	}
	if best.APY < 9.0 {
		t.Errorf("expected top USDC pool APY >= 9.0, got %.2f (%s)", best.APY, best.Project)
	}
}

func TestEvaluatePerpVenueLongVsShort(t *testing.T) {
	hl := map[string]float64{"ETH": 12.0}
	bn := map[string]float64{"ETH": 6.0}
	bb := map[string]float64{"ETH": 8.0}
	dy := map[string]float64{"ETH": -2.0}

	longAdv := evaluatePerpVenue("ETH", "LONG", 10000, "Hyperliquid", hl, bn, bb, dy)
	if longAdv.BestVenue != "dYdX v4" {
		t.Errorf("LONG expected best venue dYdX v4 (-2%% APR), got %s", longAdv.BestVenue)
	}
	if longAdv.MonthlySaveUSD <= 0 {
		t.Errorf("LONG expected positive monthly savings, got %.2f", longAdv.MonthlySaveUSD)
	}

	shortAdv := evaluatePerpVenue("ETH", "SHORT", 10000, "dYdX v4", hl, bn, bb, dy)
	if shortAdv.BestVenue != "Hyperliquid" {
		t.Errorf("SHORT expected best venue Hyperliquid (+12%% APR paid to shorts), got %s", shortAdv.BestVenue)
	}
}

func TestComputeNetYield(t *testing.T) {
	defi := []DeFiPosition{
		{SuppliedUSD: 10000, SupplyAPY: 10.0, BorrowedUSD: 4000, BorrowAPY: 5.0},
	}
	d, m, y := computeNetYield(defi)
	// Yearly = 1000 - 200 = 800
	if y != 800 {
		t.Errorf("expected yearly net yield 800, got %.2f", y)
	}
	if m <= 66 || m >= 67 {
		t.Errorf("expected monthly ~66.67, got %.2f", m)
	}
	if d <= 2.1 || d >= 2.3 {
		t.Errorf("expected daily ~2.19, got %.2f", d)
	}
}

func TestBuildAIAdviceScoringAndMovers(t *testing.T) {
	cache := NewTTLCache()
	// Pre-populate caches so unit test is 100% deterministic & offline
	cache.Set("defillama_pools", fallbackLlamaPools(), time.Minute)
	cache.Set("hl_funding_map", map[string]float64{"ETH": 11.0, "BTC": 10.0}, time.Minute)
	cache.Set("binance_funding_map", map[string]float64{"ETH": 5.0, "BTC": 6.0}, time.Minute)
	cache.Set("bybit_funding_map", map[string]float64{"ETH": 6.0, "BTC": 5.5}, time.Minute)
	cache.Set("dydx_funding_map", map[string]float64{"ETH": -1.5, "BTC": 2.0}, time.Minute)
	cache.Set("orderly_funding_map", map[string]float64{"ETH": 4.2, "BTC": 5.1}, time.Minute)
	cache.Set("extra_perp_ETH", []VenueFundingQuote{}, time.Minute)
	cache.Set("extra_perp_BTC", []VenueFundingQuote{}, time.Minute)
	testCoins := []CoinMarket{
		{ID: 1, Symbol: "BTC", Name: "Bitcoin", Rank: 1, Price: 97420.50, PercentChange24h: 1.85, Volume24h: 48200000000, MarketCap: 1928000000000, FDV: 2045830500000, LiquidityPct: 2.50, FloatPct: 94.2, Signal: "Healthy"},
		{ID: 1027, Symbol: "ETH", Name: "Ethereum", Rank: 2, Price: 3680.20, PercentChange24h: 2.15, Volume24h: 26100000000, MarketCap: 443000000000, FDV: 443000000000, LiquidityPct: 5.89, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 24478, Symbol: "PEPE", Name: "Pepe", Rank: 21, Price: 0.0000214, PercentChange24h: -4.10, Volume24h: 2900000000, MarketCap: 9000000000, FDV: 9000000000, LiquidityPct: 32.22, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 4705, Symbol: "PAXG", Name: "PAX Gold", Rank: 112, Price: 3780.10, PercentChange24h: 0.35, Volume24h: 28000000, MarketCap: 530000000, FDV: 530000000, LiquidityPct: 5.28, FloatPct: 100.0, Signal: "Healthy"},
	}
	cache.Set("cmc_listings", struct {
		Coins []CoinMarket
		Live  bool
		Raw   json.RawMessage
	}{Coins: testCoins, Live: true}, time.Minute)
	cache.Set("cmc_global", GlobalMetrics{BTCDominance: 57.4, ETHDominance: 12.8, TotalMarketCap: 3180000000000, TotalVolume24h: 142000000000}, time.Minute)
	cache.Set("cmc_fng", FearGreedMetric{Value: 45, Label: "Neutral", Source: "CMC Pro v3"}, time.Minute)
	cache.Set("spot_xau_usd", 3795.15, time.Minute)

	wallet := WalletScanResult{
		Address:       "0x1111111111111111111111111111111111111111",
		TotalNetWorth: 25000,
		WalletUSD:     15000,
		DeFiNetUSD:    6000,
		PerpEquityUSD: 4000,
		TotalDebtUSD:  4000,
		HealthFactor:  1.32,
		Tokens: []WalletToken{
			{Chain: "Ethereum", Symbol: "ETH", Name: "Ethereum", ValueUSD: 10000, Change24: 4.5},
			{Chain: "Ethereum", Symbol: "PEPE", Name: "Pepe", ValueUSD: 5000, Change24: -8.0},
		},
		DeFi: []DeFiPosition{
			{Protocol: "Aave V3", Chain: "Ethereum", SuppliedUSD: 10000, BorrowedUSD: 4000, HealthFactor: 1.32, LiquidationDropPct: 24.0, SupplyAPY: 2.0, BorrowAPY: 5.5},
		},
		Perps: []PerpPosition{
			{Protocol: "Hyperliquid", Market: "ETH", Side: "LONG", Leverage: 10, SizeUSD: 20000, MarginUSD: 2000, LiqDistancePct: 9.5},
		},
	}

	rep := BuildAIAdvice(cache, wallet)
	if len(rep.TopGainers) != 1 || rep.TopGainers[0].Symbol != "ETH" {
		t.Fatalf("expected ETH as top gainer, got %+v", rep.TopGainers)
	}
	if len(rep.TopLosers) != 1 || rep.TopLosers[0].Symbol != "PEPE" {
		t.Fatalf("expected PEPE as top loser, got %+v", rep.TopLosers)
	}
	if rep.HealthScore >= 70 {
		t.Errorf("expected penalized health score (<70) due to HF 1.32 and tight perp liq, got %d", rep.HealthScore)
	}
	if len(rep.YieldOpportunities) == 0 {
		t.Errorf("expected idle yield opportunities for ETH")
	}
	if len(rep.ActionItems) < 3 {
		t.Errorf("expected at least 3 prioritized action items, got %d", len(rep.ActionItems))
	}
	if rep.MarketRegime == nil || rep.MarketRegime.FearGreedValue != 45 {
		t.Errorf("expected MarketRegime with FearGreedValue 45, got %+v", rep.MarketRegime)
	}
	if rep.DilutionAudit == nil || len(rep.DilutionAudit.AuditedTokens) == 0 {
		t.Errorf("expected DilutionAudit tokens for held wallet assets")
	}
}

func TestCMCProOfficialDocSchemas(t *testing.T) {
	// Verify official CMC /v3/fear-and-greed/latest doc response parses cleanly
	fngDoc := `{"data":{"value":40,"value_classification":"Neutral","update_time":"2026-12-08T02:54:56.017Z"},"status":{"error_code":0,"credit_count":1}}`
	var fngParsed struct {
		Data struct {
			Value               int    `json:"value"`
			ValueClassification string `json:"value_classification"`
			UpdateTime          string `json:"update_time"`
		} `json:"data"`
	}
	if err := json.Unmarshal([]byte(fngDoc), &fngParsed); err != nil || fngParsed.Data.Value != 40 || fngParsed.Data.ValueClassification != "Neutral" {
		t.Fatalf("failed parsing CMC v3 fear-and-greed schema: %v %+v", err, fngParsed)
	}

	// Verify official CMC /v1/global-metrics/quotes/latest doc response parses cleanly
	gmDoc := `{"data":{"btc_dominance":57.42,"eth_dominance":12.84,"quote":{"USD":{"total_market_cap":3180000000000,"total_volume_24h":142000000000}}}}`
	var gmParsed struct {
		Data struct {
			BTCDominance float64 `json:"btc_dominance"`
			ETHDominance float64 `json:"eth_dominance"`
			Quote        map[string]struct {
				TotalMarketCap float64 `json:"total_market_cap"`
				TotalVolume24h float64 `json:"total_volume_24h"`
			} `json:"quote"`
		} `json:"data"`
	}
	if err := json.Unmarshal([]byte(gmDoc), &gmParsed); err != nil || gmParsed.Data.BTCDominance != 57.42 || gmParsed.Data.Quote["USD"].TotalMarketCap <= 0 {
		t.Fatalf("failed parsing CMC v1 global-metrics schema: %v %+v", err, gmParsed)
	}
}
