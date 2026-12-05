package main

import (
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

type CacheEntry struct {
	Data      any
	ExpiresAt time.Time
}

type TTLCache struct {
	mu    sync.RWMutex
	items map[string]CacheEntry
}

func NewTTLCache() *TTLCache {
	return &TTLCache{items: make(map[string]CacheEntry)}
}

func (c *TTLCache) Get(key string) (any, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	entry, ok := c.items[key]
	if !ok || time.Now().After(entry.ExpiresAt) {
		return nil, false
	}
	return entry.Data, true
}

func (c *TTLCache) Set(key string, data any, ttl time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.items[key] = CacheEntry{
		Data:      data,
		ExpiresAt: time.Now().Add(ttl),
	}
}

type CoinMarket struct {
	ID               int     `json:"id"`
	Symbol           string  `json:"symbol"`
	Name             string  `json:"name"`
	Rank             int     `json:"rank"`
	Price            float64 `json:"price"`
	PercentChange1h  float64 `json:"percent_change_1h"`
	PercentChange24h float64 `json:"percent_change_24h"`
	PercentChange7d  float64 `json:"percent_change_7d"`
	Volume24h        float64 `json:"volume_24h"`
	MarketCap        float64 `json:"market_cap"`
	FDV              float64 `json:"fdv"`
	Circulating      float64 `json:"circulating_supply"`
	MaxSupply        float64 `json:"max_supply"`
	LiquidityPct     float64 `json:"liquidity_pct"`
	FloatPct         float64 `json:"float_pct"`
	Signal           string  `json:"signal"`
}

type GlobalMetrics struct {
	BTCDominance   float64 `json:"btc_dominance"`
	ETHDominance   float64 `json:"eth_dominance"`
	TotalMarketCap float64 `json:"total_market_cap"`
	TotalVolume24h float64 `json:"total_volume_24h"`
}

var httpClient = &http.Client{Timeout: 12 * time.Second}

func loadEnvFile(path string) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return
	}
	for _, line := range strings.Split(string(raw), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) != 2 {
			continue
		}
		k := strings.TrimSpace(parts[0])
		v := strings.Trim(strings.TrimSpace(parts[1]), `"'`)
		if os.Getenv(k) == "" && v != "" {
			_ = os.Setenv(k, v)
		}
	}
}

func computeSignal(liqPct, floatPct, chg24h float64) string {
	if liqPct >= 15 && chg24h >= 4 {
		return "Breakout"
	}
	if floatPct > 0 && floatPct < 35 {
		return "High Dilution"
	}
	if liqPct < 1.5 {
		return "Thin Liquidity"
	}
	return "Healthy"
}

func FetchCMCListings(cache *TTLCache) ([]CoinMarket, bool, int64, json.RawMessage) {
	if cached, ok := cache.Get("cmc_listings"); ok {
		res := cached.(struct {
			Coins []CoinMarket
			Live  bool
			Raw   json.RawMessage
		})
		return res.Coins, res.Live, 0, res.Raw
	}

	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		coins := fallbackListings()
		raw, _ := json.MarshalIndent(coins[:3], "", "  ")
		return coins, false, 0, raw
	}

	start := time.Now()
	url := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=35&convert=USD"
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")

	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		coins := fallbackListings()
		raw, _ := json.MarshalIndent(coins[:3], "", "  ")
		return coins, false, 0, raw
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	var parsed struct {
		Data []struct {
			ID                int     `json:"id"`
			Name              string  `json:"name"`
			Symbol            string  `json:"symbol"`
			CMCRank           int     `json:"cmc_rank"`
			CirculatingSupply float64 `json:"circulating_supply"`
			TotalSupply       float64 `json:"total_supply"`
			MaxSupply         float64 `json:"max_supply"`
			Quote             map[string]struct {
				Price            float64 `json:"price"`
				Volume24h        float64 `json:"volume_24h"`
				PercentChange1h  float64 `json:"percent_change_1h"`
				PercentChange24h float64 `json:"percent_change_24h"`
				PercentChange7d  float64 `json:"percent_change_7d"`
				MarketCap        float64 `json:"market_cap"`
				FDV              float64 `json:"fully_diluted_market_cap"`
			} `json:"quote"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		coins := fallbackListings()
		raw, _ := json.MarshalIndent(coins[:3], "", "  ")
		return coins, false, 0, raw
	}

	out := make([]CoinMarket, 0, len(parsed.Data))
	for _, d := range parsed.Data {
		usd := d.Quote["USD"]
		liqPct := 0.0
		if usd.MarketCap > 0 {
			liqPct = math.Round((usd.Volume24h/usd.MarketCap)*10000) / 100
		}
		supplyRef := d.MaxSupply
		if supplyRef <= 0 {
			supplyRef = d.TotalSupply
		}
		floatPct := 100.0
		if supplyRef > 0 && d.CirculatingSupply > 0 {
			floatPct = math.Round((d.CirculatingSupply/supplyRef)*1000) / 10
			if floatPct > 100 {
				floatPct = 100
			}
		}
		out = append(out, CoinMarket{
			ID:               d.ID,
			Symbol:           d.Symbol,
			Name:             d.Name,
			Rank:             d.CMCRank,
			Price:            usd.Price,
			PercentChange1h:  usd.PercentChange1h,
			PercentChange24h: usd.PercentChange24h,
			PercentChange7d:  usd.PercentChange7d,
			Volume24h:        usd.Volume24h,
			MarketCap:        usd.MarketCap,
			FDV:              usd.FDV,
			Circulating:      d.CirculatingSupply,
			MaxSupply:        supplyRef,
			LiquidityPct:     liqPct,
			FloatPct:         floatPct,
			Signal:           computeSignal(liqPct, floatPct, usd.PercentChange24h),
		})
	}

	cache.Set("cmc_listings", struct {
		Coins []CoinMarket
		Live  bool
		Raw   json.RawMessage
	}{Coins: out, Live: true, Raw: body}, 60*time.Second)

	return out, true, time.Since(start).Milliseconds(), body
}

func FetchCoinBySymbol(cache *TTLCache, symbol string) (CoinMarket, bool, error) {
	sym := strings.ToUpper(strings.TrimSpace(symbol))
	listings, live, _, _ := FetchCMCListings(cache)
	for _, c := range listings {
		if strings.EqualFold(c.Symbol, sym) {
			return c, live, nil
		}
	}

	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return CoinMarket{}, false, fmt.Errorf("coin %s not found", sym)
	}

	url := "https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest?symbol=" + sym
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return CoinMarket{}, false, fmt.Errorf("coin %s lookup failed", sym)
	}
	defer resp.Body.Close()
	var parsed struct {
		Data map[string][]struct {
			ID                int     `json:"id"`
			Name              string  `json:"name"`
			Symbol            string  `json:"symbol"`
			CMCRank           int     `json:"cmc_rank"`
			CirculatingSupply float64 `json:"circulating_supply"`
			TotalSupply       float64 `json:"total_supply"`
			MaxSupply         float64 `json:"max_supply"`
			Quote             map[string]struct {
				Price            float64 `json:"price"`
				Volume24h        float64 `json:"volume_24h"`
				PercentChange1h  float64 `json:"percent_change_1h"`
				PercentChange24h float64 `json:"percent_change_24h"`
				PercentChange7d  float64 `json:"percent_change_7d"`
				MarketCap        float64 `json:"market_cap"`
				FDV              float64 `json:"fully_diluted_market_cap"`
			} `json:"quote"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || len(parsed.Data[sym]) == 0 {
		return CoinMarket{}, false, fmt.Errorf("coin %s not found", sym)
	}
	d := parsed.Data[sym][0]
	usd := d.Quote["USD"]
	liqPct := 0.0
	if usd.MarketCap > 0 {
		liqPct = math.Round((usd.Volume24h/usd.MarketCap)*10000) / 100
	}
	supplyRef := d.MaxSupply
	if supplyRef <= 0 {
		supplyRef = d.TotalSupply
	}
	floatPct := 100.0
	if supplyRef > 0 && d.CirculatingSupply > 0 {
		floatPct = math.Round((d.CirculatingSupply/supplyRef)*1000) / 10
	}
	return CoinMarket{
		ID:               d.ID,
		Symbol:           d.Symbol,
		Name:             d.Name,
		Rank:             d.CMCRank,
		Price:            usd.Price,
		PercentChange1h:  usd.PercentChange1h,
		PercentChange24h: usd.PercentChange24h,
		PercentChange7d:  usd.PercentChange7d,
		Volume24h:        usd.Volume24h,
		MarketCap:        usd.MarketCap,
		FDV:              usd.FDV,
		Circulating:      d.CirculatingSupply,
		MaxSupply:        supplyRef,
		LiquidityPct:     liqPct,
		FloatPct:         floatPct,
		Signal:           computeSignal(liqPct, floatPct, usd.PercentChange24h),
	}, true, nil
}

func FetchGlobalMetrics(cache *TTLCache) GlobalMetrics {
	if cached, ok := cache.Get("cmc_global"); ok {
		return cached.(GlobalMetrics)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return GlobalMetrics{BTCDominance: 57.4, ETHDominance: 12.8, TotalMarketCap: 3180000000000, TotalVolume24h: 142000000000}
	}
	req, _ := http.NewRequest("GET", "https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest", nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return GlobalMetrics{BTCDominance: 57.4, ETHDominance: 12.8, TotalMarketCap: 3180000000000, TotalVolume24h: 142000000000}
	}
	defer resp.Body.Close()
	var parsed struct {
		Data struct {
			BTCDominance float64 `json:"btc_dominance"`
			ETHDominance float64 `json:"eth_dominance"`
			Quote        map[string]struct {
				TotalMarketCap float64 `json:"total_market_cap"`
				TotalVolume24h float64 `json:"total_volume_24h"`
			} `json:"quote"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return GlobalMetrics{BTCDominance: 57.4, ETHDominance: 12.8, TotalMarketCap: 3180000000000, TotalVolume24h: 142000000000}
	}
	usd := parsed.Data.Quote["USD"]
	gm := GlobalMetrics{
		BTCDominance:   parsed.Data.BTCDominance,
		ETHDominance:   parsed.Data.ETHDominance,
		TotalMarketCap: usd.TotalMarketCap,
		TotalVolume24h: usd.TotalVolume24h,
	}
	cache.Set("cmc_global", gm, 90*time.Second)
	return gm
}

func fallbackListings() []CoinMarket {
	return []CoinMarket{
		{ID: 1, Symbol: "BTC", Name: "Bitcoin", Rank: 1, Price: 97420.50, PercentChange1h: 0.42, PercentChange24h: 1.85, PercentChange7d: 5.40, Volume24h: 48200000000, MarketCap: 1928000000000, FDV: 2045830500000, Circulating: 19790000, MaxSupply: 21000000, LiquidityPct: 2.50, FloatPct: 94.2, Signal: "Healthy"},
		{ID: 1027, Symbol: "ETH", Name: "Ethereum", Rank: 2, Price: 3680.20, PercentChange1h: 0.65, PercentChange24h: 2.15, PercentChange7d: 7.90, Volume24h: 26100000000, MarketCap: 443000000000, FDV: 443000000000, Circulating: 120400000, MaxSupply: 120400000, LiquidityPct: 5.89, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 5426, Symbol: "SOL", Name: "Solana", Rank: 4, Price: 234.80, PercentChange1h: 1.15, PercentChange24h: 5.40, PercentChange7d: 14.20, Volume24h: 18400000000, MarketCap: 111500000000, FDV: 138297200000, Circulating: 474800000, MaxSupply: 589000000, LiquidityPct: 16.50, FloatPct: 80.6, Signal: "Breakout"},
		{ID: 52, Symbol: "XRP", Name: "XRP", Rank: 3, Price: 2.38, PercentChange1h: 0.80, PercentChange24h: 6.10, PercentChange7d: 19.50, Volume24h: 21800000000, MarketCap: 136000000000, FDV: 237966680000, Circulating: 57100000000, MaxSupply: 100000000000, LiquidityPct: 16.03, FloatPct: 57.1, Signal: "Breakout"},
		{ID: 74, Symbol: "DOGE", Name: "Dogecoin", Rank: 7, Price: 0.421, PercentChange1h: -0.30, PercentChange24h: 3.10, PercentChange7d: 8.80, Volume24h: 6200000000, MarketCap: 61900000000, FDV: 61900000000, Circulating: 147000000000, MaxSupply: 147000000000, LiquidityPct: 10.02, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 11419, Symbol: "TON", Name: "Toncoin", Rank: 12, Price: 6.45, PercentChange1h: 0.12, PercentChange24h: -1.40, PercentChange7d: 2.10, Volume24h: 320000000, MarketCap: 16400000000, FDV: 32900000000, Circulating: 2540000000, MaxSupply: 5110000000, LiquidityPct: 1.95, FloatPct: 49.7, Signal: "Healthy"},
		{ID: 29270, Symbol: "ONDO", Name: "Ondo", Rank: 54, Price: 1.64, PercentChange1h: 1.40, PercentChange24h: 7.20, Volume24h: 490000000, MarketCap: 2280000000, FDV: 16400000000, Circulating: 1389000000, MaxSupply: 10000000000, LiquidityPct: 21.49, FloatPct: 13.9, Signal: "Breakout"},
		{ID: 7278, Symbol: "AAVE", Name: "Aave", Rank: 35, Price: 268.40, PercentChange1h: 0.25, PercentChange24h: 1.90, PercentChange7d: 8.30, Volume24h: 590000000, MarketCap: 4020000000, FDV: 4294400000, Circulating: 14980000, MaxSupply: 16000000, LiquidityPct: 14.68, FloatPct: 93.6, Signal: "Healthy"},
		{ID: 3773, Symbol: "FET", Name: "Artificial Superintelligence Alliance", Rank: 31, Price: 1.88, PercentChange1h: -0.45, PercentChange24h: 2.75, PercentChange7d: 9.60, Volume24h: 460000000, MarketCap: 4580000000, FDV: 5111720000, Circulating: 2436000000, MaxSupply: 2719000000, LiquidityPct: 10.04, FloatPct: 89.6, Signal: "Healthy"},
		{ID: 28752, Symbol: "ENA", Name: "Ethena", Rank: 58, Price: 0.94, PercentChange1h: 0.90, PercentChange24h: 4.80, Volume24h: 510000000, MarketCap: 2680000000, FDV: 14100000000, Circulating: 2850000000, MaxSupply: 15000000000, LiquidityPct: 19.03, FloatPct: 19.0, Signal: "Breakout"},
		{ID: 4705, Symbol: "PAXG", Name: "PAX Gold", Rank: 112, Price: 2652.10, PercentChange1h: 0.05, PercentChange24h: 0.35, PercentChange7d: 1.20, Volume24h: 28000000, MarketCap: 530000000, FDV: 530000000, Circulating: 199800, MaxSupply: 199800, LiquidityPct: 5.28, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 24478, Symbol: "PEPE", Name: "Pepe", Rank: 21, Price: 0.0000214, PercentChange1h: -1.20, PercentChange24h: -4.10, PercentChange7d: 12.40, Volume24h: 2900000000, MarketCap: 9000000000, FDV: 9000000000, Circulating: 420690000000000, MaxSupply: 420690000000000, LiquidityPct: 32.22, FloatPct: 100.0, Signal: "Healthy"},
	}
}
