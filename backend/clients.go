package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"strconv"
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

type FearGreedMetric struct {
	Value     int    `json:"value"`
	Label     string `json:"label"`
	Source    string `json:"source"`
	UpdatedAt string `json:"updated_at"`
}

type CMCCallReceipt struct {
	Endpoint  string `json:"endpoint"`
	Method    string `json:"method"`
	Status    int    `json:"status"`
	LatencyMs int64  `json:"latency_ms"`
	Mode      string `json:"mode"`
	Timestamp string `json:"timestamp"`
	SHA256    string `json:"sha256"`
	Sample    string `json:"sample"`
}

var (
	receiptMu    sync.RWMutex
	cmcReceipts  = make([]CMCCallReceipt, 0, 12)
)

func recordCMCReceipt(endpoint, method string, status int, latencyMs int64, mode string, raw []byte) {
	sum := sha256.Sum256(raw)
	sample := string(raw)
	if len(sample) > 420 {
		sample = sample[:420] + "..."
	}
	rec := CMCCallReceipt{
		Endpoint:  endpoint,
		Method:    method,
		Status:    status,
		LatencyMs: latencyMs,
		Mode:      mode,
		Timestamp: time.Now().UTC().Format(time.RFC3339),
		SHA256:    hex.EncodeToString(sum[:12]),
		Sample:    sample,
	}
	receiptMu.Lock()
	defer receiptMu.Unlock()
	// Replace existing receipt for same endpoint or prepend
	for i := range cmcReceipts {
		if cmcReceipts[i].Endpoint == endpoint {
			cmcReceipts[i] = rec
			return
		}
	}
	cmcReceipts = append([]CMCCallReceipt{rec}, cmcReceipts...)
	if len(cmcReceipts) > 10 {
		cmcReceipts = cmcReceipts[:10]
	}
}

func GetCMCReceipts() []CMCCallReceipt {
	receiptMu.RLock()
	defer receiptMu.RUnlock()
	out := make([]CMCCallReceipt, len(cmcReceipts))
	copy(out, cmcReceipts)
	return out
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
		// No Pro API key yet: fetch live market data from CMC public listing before falling back to static
		if liveCoins, ms, raw := fetchCMCPublicListings200(); len(liveCoins) > 0 {
			cache.Set("cmc_listings", struct {
				Coins []CoinMarket
				Live  bool
				Raw   json.RawMessage
			}{Coins: liveCoins, Live: false, Raw: raw}, 60*time.Second)
			return liveCoins, false, ms, raw
		}
		coins := fallbackListings()
		raw, _ := json.MarshalIndent(coins[:3], "", "  ")
		return coins, false, 0, raw
	}

	start := time.Now()
	url := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200&convert=USD"
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")

	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		if liveCoins, ms, raw := fetchCMCPublicListings200(); len(liveCoins) > 0 {
			return liveCoins, false, ms, raw
		}
		coins := fallbackListings()
		raw, _ := json.MarshalIndent(coins[:3], "", "  ")
		return coins, false, 0, raw
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	elapsed := time.Since(start).Milliseconds()
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200", "GET", resp.StatusCode, elapsed, "CMC Pro API", body)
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

func fetchCMCPublicListings200() ([]CoinMarket, int64, json.RawMessage) {
	start := time.Now()
	u := "https://api.coinmarketcap.com/data-api/v3/cryptocurrency/listing?start=1&limit=200&sortBy=market_cap&sortType=desc&convert=USD"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil, 0, nil
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	elapsed := time.Since(start).Milliseconds()
	var parsed struct {
		Data struct {
			CryptoCurrencyList []struct {
				ID                int     `json:"id"`
				Name              string  `json:"name"`
				Symbol            string  `json:"symbol"`
				CMCRank           int     `json:"cmcRank"`
				CirculatingSupply float64 `json:"circulatingSupply"`
				TotalSupply       float64 `json:"totalSupply"`
				MaxSupply         float64 `json:"maxSupply"`
				Quotes            []struct {
					Price            float64 `json:"price"`
					Volume24h        float64 `json:"volume24h"`
					PercentChange1h  float64 `json:"percentChange1h"`
					PercentChange24h float64 `json:"percentChange24h"`
					PercentChange7d  float64 `json:"percentChange7d"`
					MarketCap        float64 `json:"marketCap"`
					FDV              float64 `json:"fullyDilluttedMarketCap"`
				} `json:"quotes"`
			} `json:"cryptoCurrencyList"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil || len(parsed.Data.CryptoCurrencyList) == 0 {
		return nil, elapsed, nil
	}
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200", "GET", resp.StatusCode, elapsed, "CMC Public Live (awaiting Pro Key)", body)
	out := make([]CoinMarket, 0, len(parsed.Data.CryptoCurrencyList))
	for _, d := range parsed.Data.CryptoCurrencyList {
		if len(d.Quotes) == 0 {
			continue
		}
		usd := d.Quotes[0]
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
		fdv := usd.FDV
		if fdv <= 0 && supplyRef > 0 {
			fdv = supplyRef * usd.Price
		}
		out = append(out, CoinMarket{
			ID:               d.ID,
			Symbol:           strings.ToUpper(d.Symbol),
			Name:             d.Name,
			Rank:             d.CMCRank,
			Price:            usd.Price,
			PercentChange1h:  usd.PercentChange1h,
			PercentChange24h: usd.PercentChange24h,
			PercentChange7d:  usd.PercentChange7d,
			Volume24h:        usd.Volume24h,
			MarketCap:        usd.MarketCap,
			FDV:              fdv,
			Circulating:      d.CirculatingSupply,
			MaxSupply:        supplyRef,
			LiquidityPct:     liqPct,
			FloatPct:         floatPct,
			Signal:           computeSignal(liqPct, floatPct, usd.PercentChange24h),
		})
	}
	return out, elapsed, body
}

func FetchCMCFearAndGreed(cache *TTLCache) FearGreedMetric {
	if cached, ok := cache.Get("cmc_fng"); ok {
		return cached.(FearGreedMetric)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey != "" {
		start := time.Now()
		u := "https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest"
		req, _ := http.NewRequest("GET", u, nil)
		req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
		req.Header.Set("Accept", "application/json")
		if resp, err := httpClient.Do(req); err == nil && resp.StatusCode < 400 {
			defer resp.Body.Close()
			body, _ := io.ReadAll(resp.Body)
			recordCMCReceipt(u, "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)
			var parsed struct {
				Data struct {
					Value               int    `json:"value"`
					ValueClassification string `json:"value_classification"`
					UpdateTime          string `json:"update_time"`
				} `json:"data"`
			}
			if json.Unmarshal(body, &parsed) == nil && parsed.Data.Value > 0 {
				m := FearGreedMetric{
					Value:     parsed.Data.Value,
					Label:     parsed.Data.ValueClassification,
					Source:    "CMC Pro v3",
					UpdatedAt: parsed.Data.UpdateTime,
				}
				cache.Set("cmc_fng", m, 5*time.Minute)
				return m
			}
		}
	}

	// Live public Fear & Greed fallback when Pro API key is not configured yet
	start := time.Now()
	if resp, err := httpClient.Get("https://api.alternative.me/fng/?limit=1"); err == nil && resp.StatusCode < 400 {
		defer resp.Body.Close()
		body, _ := io.ReadAll(resp.Body)
		var parsed struct {
			Data []struct {
				Value               string `json:"value"`
				ValueClassification string `json:"value_classification"`
			} `json:"data"`
		}
		if json.Unmarshal(body, &parsed) == nil && len(parsed.Data) > 0 {
			v, _ := strconv.Atoi(parsed.Data[0].Value)
			m := FearGreedMetric{
				Value:     v,
				Label:     parsed.Data[0].ValueClassification,
				Source:    "Live Sentiment Feed",
				UpdatedAt: time.Now().UTC().Format(time.RFC3339),
			}
			recordCMCReceipt("https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "Public Live (awaiting Pro Key)", body)
			cache.Set("cmc_fng", m, 5*time.Minute)
			return m
		}
	}
	return FearGreedMetric{Value: 50, Label: "Neutral", Source: "Fallback", UpdatedAt: time.Now().UTC().Format(time.RFC3339)}
}

func FetchGlobalMetrics(cache *TTLCache) GlobalMetrics {
	if cached, ok := cache.Get("cmc_global"); ok {
		return cached.(GlobalMetrics)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey != "" {
		start := time.Now()
		u := "https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest"
		req, _ := http.NewRequest("GET", u, nil)
		req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
		if resp, err := httpClient.Do(req); err == nil && resp.StatusCode < 400 {
			defer resp.Body.Close()
			body, _ := io.ReadAll(resp.Body)
			recordCMCReceipt(u, "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)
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
			if json.Unmarshal(body, &parsed) == nil {
				usd := parsed.Data.Quote["USD"]
				gm := GlobalMetrics{
					BTCDominance:   math.Round(parsed.Data.BTCDominance*100) / 100,
					ETHDominance:   math.Round(parsed.Data.ETHDominance*100) / 100,
					TotalMarketCap: usd.TotalMarketCap,
					TotalVolume24h: usd.TotalVolume24h,
				}
				cache.Set("cmc_global", gm, 90*time.Second)
				return gm
			}
		}
	}

	// Derive live global metrics from CMC top-200 listings if no Pro key
	coins, _, _, _ := FetchCMCListings(cache)
	var sumMC, sumVol, btcMC, ethMC float64
	for _, c := range coins {
		sumMC += c.MarketCap
		sumVol += c.Volume24h
		if c.Symbol == "BTC" {
			btcMC = c.MarketCap
		} else if c.Symbol == "ETH" {
			ethMC = c.MarketCap
		}
	}
	if sumMC > 0 {
		gm := GlobalMetrics{
			BTCDominance:   math.Round((btcMC/sumMC)*10000) / 100,
			ETHDominance:   math.Round((ethMC/sumMC)*10000) / 100,
			TotalMarketCap: sumMC,
			TotalVolume24h: sumVol,
		}
		cache.Set("cmc_global", gm, 90*time.Second)
		return gm
	}
	return GlobalMetrics{BTCDominance: 57.4, ETHDominance: 12.8, TotalMarketCap: 3180000000000, TotalVolume24h: 142000000000}
}

func fallbackListings() []CoinMarket {
	return []CoinMarket{
		{ID: 1, Symbol: "BTC", Name: "Bitcoin", Rank: 1, Price: 97420.50, PercentChange1h: 0.42, PercentChange24h: 1.85, PercentChange7d: 5.40, Volume24h: 48200000000, MarketCap: 1928000000000, FDV: 2045830500000, Circulating: 19790000, MaxSupply: 21000000, LiquidityPct: 2.50, FloatPct: 94.2, Signal: "Healthy"},
		{ID: 1027, Symbol: "ETH", Name: "Ethereum", Rank: 2, Price: 3680.20, PercentChange1h: 0.65, PercentChange24h: 2.15, PercentChange7d: 7.90, Volume24h: 26100000000, MarketCap: 443000000000, FDV: 443000000000, Circulating: 120400000, MaxSupply: 120400000, LiquidityPct: 5.89, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 5426, Symbol: "SOL", Name: "Solana", Rank: 4, Price: 234.80, PercentChange1h: 1.15, PercentChange24h: 5.40, PercentChange7d: 14.20, Volume24h: 18400000000, MarketCap: 111500000000, FDV: 138297200000, Circulating: 474800000, MaxSupply: 589000000, LiquidityPct: 16.50, FloatPct: 80.6, Signal: "Breakout"},
		{ID: 52, Symbol: "XRP", Name: "XRP", Rank: 3, Price: 2.38, PercentChange1h: 0.80, PercentChange24h: 6.10, PercentChange7d: 19.50, Volume24h: 21800000000, MarketCap: 136000000000, FDV: 237966680000, Circulating: 57100000000, MaxSupply: 100000000000, LiquidityPct: 16.03, FloatPct: 57.1, Signal: "Breakout"},
		{ID: 74, Symbol: "DOGE", Name: "Dogecoin", Rank: 7, Price: 0.421, PercentChange1h: -0.30, PercentChange24h: 3.10, PercentChange7d: 8.80, Volume24h: 6200000000, MarketCap: 61900000000, FDV: 61900000000, Circulating: 147000000000, MaxSupply: 147000000000, LiquidityPct: 10.02, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 11419, Symbol: "TON", Name: "Toncoin", Rank: 12, Price: 6.45, PercentChange1h: 0.12, PercentChange24h: -1.40, PercentChange7d: 2.10, Volume24h: 320000000, MarketCap: 16400000000, FDV: 32900000000, Circulating: 2540000000, MaxSupply: 5110000000, LiquidityPct: 1.95, FloatPct: 49.7, Signal: "Healthy"},
		{ID: 21159, Symbol: "ONDO", Name: "Ondo", Rank: 54, Price: 1.64, PercentChange1h: 1.40, PercentChange24h: 7.20, Volume24h: 490000000, MarketCap: 2280000000, FDV: 16400000000, Circulating: 1389000000, MaxSupply: 10000000000, LiquidityPct: 21.49, FloatPct: 13.9, Signal: "Breakout"},
		{ID: 7278, Symbol: "AAVE", Name: "Aave", Rank: 35, Price: 268.40, PercentChange1h: 0.25, PercentChange24h: 1.90, PercentChange7d: 8.30, Volume24h: 590000000, MarketCap: 4020000000, FDV: 4294400000, Circulating: 14980000, MaxSupply: 16000000, LiquidityPct: 14.68, FloatPct: 93.6, Signal: "Healthy"},
		{ID: 3773, Symbol: "FET", Name: "Artificial Superintelligence Alliance", Rank: 31, Price: 1.88, PercentChange1h: -0.45, PercentChange24h: 2.75, PercentChange7d: 9.60, Volume24h: 460000000, MarketCap: 4580000000, FDV: 5111720000, Circulating: 2436000000, MaxSupply: 2719000000, LiquidityPct: 10.04, FloatPct: 89.6, Signal: "Healthy"},
		{ID: 28752, Symbol: "ENA", Name: "Ethena", Rank: 58, Price: 0.94, PercentChange1h: 0.90, PercentChange24h: 4.80, Volume24h: 510000000, MarketCap: 2680000000, FDV: 14100000000, Circulating: 2850000000, MaxSupply: 15000000000, LiquidityPct: 19.03, FloatPct: 19.0, Signal: "Breakout"},
		{ID: 4705, Symbol: "PAXG", Name: "PAX Gold", Rank: 112, Price: 2652.10, PercentChange1h: 0.05, PercentChange24h: 0.35, PercentChange7d: 1.20, Volume24h: 28000000, MarketCap: 530000000, FDV: 530000000, Circulating: 199800, MaxSupply: 199800, LiquidityPct: 5.28, FloatPct: 100.0, Signal: "Healthy"},
		{ID: 24478, Symbol: "PEPE", Name: "Pepe", Rank: 21, Price: 0.0000214, PercentChange1h: -1.20, PercentChange24h: -4.10, PercentChange7d: 12.40, Volume24h: 2900000000, MarketCap: 9000000000, FDV: 9000000000, Circulating: 420690000000000, MaxSupply: 420690000000000, LiquidityPct: 32.22, FloatPct: 100.0, Signal: "Healthy"},
	}
}

type CMCRWAToken struct {
	ID        int     `json:"id"`
	Symbol    string  `json:"symbol"`
	Name      string  `json:"name"`
	Price     float64 `json:"price"`
	Change24h float64 `json:"percent_change_24h"`
	MarketCap float64 `json:"market_cap"`
	LogoURL   string  `json:"logo_url"`
	Category  string  `json:"category"`
}

func fetchCMCTagListings(tagSlug, category string, limit int) []CMCRWAToken {
	u := fmt.Sprintf("https://api.coinmarketcap.com/data-api/v3/cryptocurrency/listing?start=1&limit=%d&sortBy=market_cap&sortType=desc&convert=USD&tagSlugs=%s", limit, tagSlug)
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	var parsed struct {
		Data struct {
			CryptoCurrencyList []struct {
				ID     int    `json:"id"`
				Name   string `json:"name"`
				Symbol string `json:"symbol"`
				Quotes []struct {
					Price            float64 `json:"price"`
					PercentChange24h float64 `json:"percentChange24h"`
					MarketCap        float64 `json:"marketCap"`
				} `json:"quotes"`
			} `json:"cryptoCurrencyList"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil
	}
	out := make([]CMCRWAToken, 0, len(parsed.Data.CryptoCurrencyList))
	for _, it := range parsed.Data.CryptoCurrencyList {
		if len(it.Quotes) == 0 || it.Quotes[0].Price <= 0 {
			continue
		}
		q := it.Quotes[0]
		out = append(out, CMCRWAToken{
			ID:        it.ID,
			Symbol:    strings.ToUpper(it.Symbol),
			Name:      it.Name,
			Price:     q.Price,
			Change24h: math.Round(q.PercentChange24h*100) / 100,
			MarketCap: q.MarketCap,
			LogoURL:   fmt.Sprintf("https://s2.coinmarketcap.com/static/img/coins/64x64/%d.png", it.ID),
			Category:  category,
		})
	}
	return out
}

func FetchCMCRWATokens(cache *TTLCache) []CMCRWAToken {
	if cached, ok := cache.Get("cmc_rwa_tokens"); ok {
		return cached.([]CMCRWAToken)
	}
	var (
		proRWATokens []CMCRWAToken
		goldTokens   []CMCRWAToken
		silverTokens []CMCRWAToken
		stockTokens  []CMCRWAToken
		etfTokens    []CMCRWAToken
		assetTokens  []CMCRWAToken
		wg           sync.WaitGroup
	)
	wg.Add(6)
	go func() {
		defer wg.Done()
		proRWATokens = fetchCMCProRWAV5(cache, 50)
	}()
	go func() {
		defer wg.Done()
		goldTokens = fetchCMCTagListings("tokenized-gold", "Tokenized Gold", 25)
	}()
	go func() {
		defer wg.Done()
		silverTokens = fetchCMCTagListings("tokenized-silver", "Tokenized Silver", 15)
	}()
	go func() {
		defer wg.Done()
		stockTokens = fetchCMCTagListings("tokenized-stock", "Tokenized Stock", 40)
	}()
	go func() {
		defer wg.Done()
		etfTokens = fetchCMCTagListings("tokenized-etfs", "Tokenized ETF", 25)
	}()
	go func() {
		defer wg.Done()
		assetTokens = fetchCMCTagListings("tokenized-assets", "Tokenized Asset", 40)
	}()
	wg.Wait()

	seen := map[int]bool{}
	seenSym := map[string]bool{}
	merged := make([]CMCRWAToken, 0, 160)
	appendUnique := func(list []CMCRWAToken) {
		for _, t := range list {
			symKey := strings.ToUpper(t.Symbol)
			if t.ID > 0 && seen[t.ID] {
				continue
			}
			if t.ID == 0 && seenSym[symKey] {
				continue
			}
			if t.ID > 0 {
				seen[t.ID] = true
			}
			seenSym[symKey] = true
			merged = append(merged, t)
		}
	}
	appendUnique(goldTokens)
	appendUnique(silverTokens)
	appendUnique(etfTokens)
	appendUnique(stockTokens)
	appendUnique(assetTokens)
	appendUnique(proRWATokens)

	if len(merged) > 0 {
		cache.Set("cmc_rwa_tokens", merged, 10*time.Minute)
	}
	return merged
}

// fetchCMCProRWAV5 queries CoinMarketCap's official v5 Real-World Assets endpoint when CMC_API_KEY is configured.
func fetchCMCProRWAV5(cache *TTLCache, limit int) []CMCRWAToken {
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return nil
	}
	if cached, ok := cache.Get("cmc_pro_rwa_v5"); ok {
		return cached.([]CMCRWAToken)
	}
	start := time.Now()
	u := fmt.Sprintf("https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=%d", limit)
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=50", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API v5 RWA", body)

	var parsed struct {
		Data struct {
			RWAAssets []struct {
				RWAID                 int     `json:"rwa_id"`
				Name                  string  `json:"name"`
				Symbol                string  `json:"symbol"`
				AssetType             string  `json:"asset_type"`
				AverageTokenizedPrice float64 `json:"average_tokenized_price"`
				TokenizedMarketCap    float64 `json:"tokenized_market_cap"`
			} `json:"rwa_assets"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil
	}
	out := make([]CMCRWAToken, 0, len(parsed.Data.RWAAssets))
	for _, a := range parsed.Data.RWAAssets {
		if a.AverageTokenizedPrice <= 0 || a.Symbol == "" {
			continue
		}
		cat := "Tokenized RWA"
		switch strings.ToLower(a.AssetType) {
		case "commodity":
			cat = "Tokenized Commodity"
		case "stock":
			cat = "Tokenized Stock"
		case "etf":
			cat = "Tokenized ETF"
		case "treasury", "bond":
			cat = "Tokenized Treasury"
		}
		out = append(out, CMCRWAToken{
			ID:        900000 + a.RWAID,
			Symbol:    strings.ToUpper(a.Symbol),
			Name:      a.Name,
			Price:     math.Round(a.AverageTokenizedPrice*10000) / 10000,
			MarketCap: a.TokenizedMarketCap,
			Category:  cat,
		})
	}
	if len(out) > 0 {
		cache.Set("cmc_pro_rwa_v5", out, 15*time.Minute)
	}
	return out
}

type CMCKeyInfo struct {
	PlanMonthlyLimit int `json:"plan_monthly_limit"`
	CreditsUsed      int `json:"credits_used"`
	CreditsLeft      int `json:"credits_left"`
}

func FetchCMCKeyInfo(cache *TTLCache) *CMCKeyInfo {
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return nil
	}
	if cached, ok := cache.Get("cmc_key_info"); ok {
		v := cached.(CMCKeyInfo)
		return &v
	}
	start := time.Now()
	u := "https://pro-api.coinmarketcap.com/v1/key/info"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt(u, "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)

	var parsed struct {
		Data struct {
			Plan struct {
				CreditLimitMonthly int `json:"credit_limit_monthly"`
			} `json:"plan"`
			Usage struct {
				CurrentMonth struct {
					CreditsUsed int `json:"credits_used"`
					CreditsLeft int `json:"credits_left"`
				} `json:"current_month"`
			} `json:"usage"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil
	}
	info := CMCKeyInfo{
		PlanMonthlyLimit: parsed.Data.Plan.CreditLimitMonthly,
		CreditsUsed:      parsed.Data.Usage.CurrentMonth.CreditsUsed,
		CreditsLeft:      parsed.Data.Usage.CurrentMonth.CreditsLeft,
	}
	cache.Set("cmc_key_info", info, 5*time.Minute)
	return &info
}

type CMCSectorItem struct {
	Name              string  `json:"name"`
	NumTokens         int     `json:"num_tokens"`
	MarketCap         float64 `json:"market_cap"`
	MarketCapChange24 float64 `json:"market_cap_change_24h"`
	AvgPriceChange24  float64 `json:"avg_price_change_24h"`
	Volume24h         float64 `json:"volume_24h"`
}

func FetchCMCCategories(cache *TTLCache) []CMCSectorItem {
	if cached, ok := cache.Get("cmc_categories_v1"); ok {
		return cached.([]CMCSectorItem)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return nil
	}
	start := time.Now()
	u := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories?limit=18"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories?limit=18", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)

	var parsed struct {
		Data []struct {
			Name            string  `json:"name"`
			NumTokens       int     `json:"num_tokens"`
			MarketCap       float64 `json:"market_cap"`
			MarketCapChange float64 `json:"market_cap_change"`
			AvgPriceChange  float64 `json:"avg_price_change"`
			Volume          float64 `json:"volume"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil
	}
	out := make([]CMCSectorItem, 0, len(parsed.Data))
	for _, c := range parsed.Data {
		if c.MarketCap <= 0 || c.NumTokens < 3 {
			continue
		}
		out = append(out, CMCSectorItem{
			Name:              c.Name,
			NumTokens:         c.NumTokens,
			MarketCap:         c.MarketCap,
			MarketCapChange24: math.Round(c.MarketCapChange*100) / 100,
			AvgPriceChange24:  math.Round(c.AvgPriceChange*100) / 100,
			Volume24h:         c.Volume,
		})
	}
	if len(out) > 6 {
		out = out[:6]
	}
	if len(out) > 0 {
		cache.Set("cmc_categories_v1", out, 15*time.Minute)
	}
	return out
}

type CMCTokenMeta struct {
	Symbol       string `json:"symbol"`
	DateLaunched string `json:"date_launched"`
	Category     string `json:"category"`
	Website      string `json:"website"`
}

func FetchCMCTokenInfo(cache *TTLCache, symbols []string) map[string]CMCTokenMeta {
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" || len(symbols) == 0 {
		return nil
	}
	uniq := make([]string, 0, len(symbols))
	seen := map[string]bool{}
	for _, s := range symbols {
		u := strings.ToUpper(strings.TrimSpace(s))
		if u == "" || seen[u] || len(u) > 10 {
			continue
		}
		seen[u] = true
		uniq = append(uniq, u)
		if len(uniq) >= 8 {
			break
		}
	}
	if len(uniq) == 0 {
		return nil
	}
	cacheKey := "cmc_info_v2_" + strings.Join(uniq, ",")
	if cached, ok := cache.Get(cacheKey); ok {
		return cached.(map[string]CMCTokenMeta)
	}
	start := time.Now()
	u := "https://pro-api.coinmarketcap.com/v2/cryptocurrency/info?symbol=" + strings.Join(uniq, ",")
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v2/cryptocurrency/info", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)

	var parsed struct {
		Data map[string][]struct {
			Symbol       string `json:"symbol"`
			Category     string `json:"category"`
			DateLaunched string `json:"date_launched"`
			URLs         struct {
				Website []string `json:"website"`
			} `json:"urls"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil
	}
	out := make(map[string]CMCTokenMeta, len(parsed.Data))
	for sym, arr := range parsed.Data {
		if len(arr) == 0 {
			continue
		}
		item := arr[0]
		web := ""
		if len(item.URLs.Website) > 0 {
			web = item.URLs.Website[0]
		}
		launched := item.DateLaunched
		if len(launched) >= 10 {
			launched = launched[:10]
		}
		out[strings.ToUpper(sym)] = CMCTokenMeta{
			Symbol:       strings.ToUpper(sym),
			DateLaunched: launched,
			Category:     item.Category,
			Website:      web,
		}
	}
	if len(out) > 0 {
		cache.Set(cacheKey, out, 6*time.Hour)
	}
	return out
}

type cmcMapItem struct {
	ID     int    `json:"id"`
	Name   string `json:"name"`
	Symbol string `json:"symbol"`
	Rank   int    `json:"rank"`
}

func fetchCMCActiveMap(cache *TTLCache) []cmcMapItem {
	if cached, ok := cache.Get("cmc_active_map_5000"); ok {
		return cached.([]cmcMapItem)
	}
	// Prefer official CoinMarketCap Pro /v1/cryptocurrency/map (0 credits!) when CMC_API_KEY is configured
	if apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY")); apiKey != "" {
		start := time.Now()
		proURL := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?listing_status=active&limit=5000"
		req, _ := http.NewRequest("GET", proURL, nil)
		req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
		req.Header.Set("Accept", "application/json")
		if resp, err := httpClient.Do(req); err == nil && resp.StatusCode < 400 {
			defer resp.Body.Close()
			body, _ := io.ReadAll(resp.Body)
			recordCMCReceipt("https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?limit=5000", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)
			var proParsed struct {
				Data []cmcMapItem `json:"data"`
			}
			if json.Unmarshal(body, &proParsed) == nil && len(proParsed.Data) > 0 {
				cache.Set("cmc_active_map_5000", proParsed.Data, 60*time.Minute)
				return proParsed.Data
			}
		}
	}
	u := "https://api.coinmarketcap.com/data-api/v3/map/all?listing_status=active&start=1&limit=5000"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()
	var parsed struct {
		Data struct {
			CryptoCurrencyMap []cmcMapItem `json:"cryptoCurrencyMap"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil
	}
	if len(parsed.Data.CryptoCurrencyMap) > 0 {
		cache.Set("cmc_active_map_5000", parsed.Data.CryptoCurrencyMap, 30*time.Minute)
	}
	return parsed.Data.CryptoCurrencyMap
}

func fetchCMCLiteQuote(cache *TTLCache, id int) (float64, float64, float64) {
	cacheKey := fmt.Sprintf("cmc_lite_q_%d", id)
	if cached, ok := cache.Get(cacheKey); ok {
		q := cached.([3]float64)
		return q[0], q[1], q[2]
	}
	client := &http.Client{Timeout: 4 * time.Second}
	u := fmt.Sprintf("https://api.coinmarketcap.com/data-api/v3/cryptocurrency/detail/lite?id=%d", id)
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return 0, 0, 0
	}
	defer resp.Body.Close()
	var parsed struct {
		Data struct {
			Statistics struct {
				Price                float64 `json:"price"`
				PriceChangePercent24 float64 `json:"priceChangePercentage24h"`
				MarketCap            float64 `json:"marketCap"`
			} `json:"statistics"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return 0, 0, 0
	}
	st := parsed.Data.Statistics
	res := [3]float64{st.Price, math.Round(st.PriceChangePercent24*100) / 100, st.MarketCap}
	if st.Price > 0 {
		cache.Set(cacheKey, res, 2*time.Minute)
	}
	return res[0], res[1], res[2]
}

func FetchCMCCryptoTokens(cache *TTLCache, query string, limit int) []CMCRWAToken {
	if limit <= 0 || limit > 25 {
		limit = 15
	}
	q := strings.ToLower(strings.TrimSpace(query))

	// Fast path: top listings (cached 3m, lightweight)
	var topList []CMCRWAToken
	if cached, ok := cache.Get("cmc_crypto_top50"); ok {
		topList = cached.([]CMCRWAToken)
	} else {
		u := "https://api.coinmarketcap.com/data-api/v3/cryptocurrency/listing?start=1&limit=50&sortBy=market_cap&sortType=desc&convert=USD"
		req, _ := http.NewRequest("GET", u, nil)
		req.Header.Set("Accept", "application/json")
		req.Header.Set("User-Agent", "Mozilla/5.0")
		if resp, err := httpClient.Do(req); err == nil && resp.StatusCode < 400 {
			defer resp.Body.Close()
			var parsed struct {
				Data struct {
					CryptoCurrencyList []struct {
						ID     int    `json:"id"`
						Name   string `json:"name"`
						Symbol string `json:"symbol"`
						Quotes []struct {
							Price            float64 `json:"price"`
							PercentChange24h float64 `json:"percentChange24h"`
							MarketCap        float64 `json:"marketCap"`
						} `json:"quotes"`
					} `json:"cryptoCurrencyList"`
				} `json:"data"`
			}
			if json.NewDecoder(resp.Body).Decode(&parsed) == nil {
				for _, it := range parsed.Data.CryptoCurrencyList {
					if len(it.Quotes) == 0 || it.Quotes[0].Price <= 0 {
						continue
					}
					qt := it.Quotes[0]
					topList = append(topList, CMCRWAToken{
						ID:        it.ID,
						Symbol:    strings.ToUpper(it.Symbol),
						Name:      it.Name,
						Price:     qt.Price,
						Change24h: math.Round(qt.PercentChange24h*100) / 100,
						MarketCap: qt.MarketCap,
						LogoURL:   fmt.Sprintf("https://s2.coinmarketcap.com/static/img/coins/64x64/%d.png", it.ID),
						Category:  "Crypto",
					})
				}
				if len(topList) > 0 {
					cache.Set("cmc_crypto_top50", topList, 3*time.Minute)
				}
			}
		}
	}

	if q == "" {
		if len(topList) > limit {
			return topList[:limit]
		}
		return topList
	}

	// Build lookup map of already-priced top50
	pricedByID := make(map[int]CMCRWAToken, len(topList))
	for _, t := range topList {
		pricedByID[t.ID] = t
	}

	// Search across all 5,000 active CMC coins
	allMap := fetchCMCActiveMap(cache)
	type scoredMatch struct {
		item  cmcMapItem
		score int
	}
	matches := make([]scoredMatch, 0, 32)
	for _, it := range allMap {
		symL := strings.ToLower(it.Symbol)
		nameL := strings.ToLower(it.Name)
		sc := 0
		if symL == q {
			sc = 100
		} else if strings.HasPrefix(symL, q) {
			sc = 80
		} else if nameL == q {
			sc = 75
		} else if strings.HasPrefix(nameL, q) {
			sc = 60
		} else if strings.Contains(symL, q) || strings.Contains(nameL, q) {
			sc = 40
		}
		if sc > 0 {
			matches = append(matches, scoredMatch{item: it, score: sc})
		}
	}

	// Sort by match score desc, then CMC rank asc
	for i := 0; i < len(matches); i++ {
		for j := i + 1; j < len(matches); j++ {
			better := matches[j].score > matches[i].score
			if matches[j].score == matches[i].score {
				ri, rj := matches[i].item.Rank, matches[j].item.Rank
				if ri == 0 {
					ri = 999999
				}
				if rj == 0 {
					rj = 999999
				}
				better = rj < ri
			}
			if better {
				matches[i], matches[j] = matches[j], matches[i]
			}
		}
	}
	if len(matches) > limit {
		matches = matches[:limit]
	}

	// Concurrently hydrate live prices for matched coins not in top50
	results := make([]CMCRWAToken, len(matches))
	var wg sync.WaitGroup
	for i, m := range matches {
		if existing, ok := pricedByID[m.item.ID]; ok {
			results[i] = existing
			continue
		}
		idx := i
		item := m.item
		wg.Add(1)
		go func() {
			defer wg.Done()
			px, chg, mc := fetchCMCLiteQuote(cache, item.ID)
			results[idx] = CMCRWAToken{
				ID:        item.ID,
				Symbol:    strings.ToUpper(item.Symbol),
				Name:      item.Name,
				Price:     px,
				Change24h: chg,
				MarketCap: mc,
				LogoURL:   fmt.Sprintf("https://s2.coinmarketcap.com/static/img/coins/64x64/%d.png", item.ID),
				Category:  "Crypto",
			}
		}()
	}
	wg.Wait()

	final := make([]CMCRWAToken, 0, len(results))
	for _, r := range results {
		if r.ID > 0 && r.Price > 0 {
			final = append(final, r)
		}
	}
	return final
}
