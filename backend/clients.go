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
		SHA256:    hex.EncodeToString(sum[:]),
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
		return nil, false, 0, nil
	}

	start := time.Now()
	url := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200&convert=USD"
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")

	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil, false, time.Since(start).Milliseconds(), nil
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
		return nil, false, elapsed, nil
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

	start := time.Now()
	url := "https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest?symbol=" + sym
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return CoinMarket{}, false, fmt.Errorf("coin %s lookup failed", sym)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)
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
	if err := json.Unmarshal(body, &parsed); err != nil || len(parsed.Data[sym]) == 0 {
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

func FetchCMCFearAndGreed(cache *TTLCache) FearGreedMetric {
	if cached, ok := cache.Get("cmc_fng"); ok {
		return cached.(FearGreedMetric)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return FearGreedMetric{Value: 0, Label: "Unavailable", Source: "CMC Pro v3 (API key required)"}
	}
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
	return FearGreedMetric{Value: 0, Label: "Unavailable", Source: "CMC Pro v3"}
}

func FetchGlobalMetrics(cache *TTLCache) GlobalMetrics {
	if cached, ok := cache.Get("cmc_global"); ok {
		return cached.(GlobalMetrics)
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return GlobalMetrics{}
	}
	start := time.Now()
	u := "https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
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
	return GlobalMetrics{}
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

func FetchCMCRWATokens(cache *TTLCache) []CMCRWAToken {
	return fetchCMCProRWAV5(cache, 100)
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
	recordCMCReceipt(u, "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API v5 RWA", body)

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
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return nil
	}
	start := time.Now()
	proURL := "https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?listing_status=active&limit=5000"
	req, _ := http.NewRequest("GET", proURL, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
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
	return nil
}

func fetchCMCProQuotesByIDs(cache *TTLCache, ids []int) map[int][3]float64 {
	out := make(map[int][3]float64, len(ids))
	missing := make([]string, 0, len(ids))
	for _, id := range ids {
		ck := fmt.Sprintf("cmc_pro_qid_%d", id)
		if cached, ok := cache.Get(ck); ok {
			out[id] = cached.([3]float64)
			continue
		}
		missing = append(missing, strconv.Itoa(id))
	}
	if len(missing) == 0 {
		return out
	}
	apiKey := strings.TrimSpace(os.Getenv("CMC_API_KEY"))
	if apiKey == "" {
		return out
	}
	start := time.Now()
	u := "https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest?id=" + strings.Join(missing, ",") + "&convert=USD"
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("X-CMC_PRO_API_KEY", apiKey)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	recordCMCReceipt("https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest", "GET", resp.StatusCode, time.Since(start).Milliseconds(), "CMC Pro API", body)
	var parsed struct {
		Data map[string]struct {
			ID    int `json:"id"`
			Quote map[string]struct {
				Price            float64 `json:"price"`
				PercentChange24h float64 `json:"percent_change_24h"`
				MarketCap        float64 `json:"market_cap"`
			} `json:"quote"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &parsed) != nil {
		return out
	}
	for _, item := range parsed.Data {
		usd := item.Quote["USD"]
		if usd.Price <= 0 {
			continue
		}
		val := [3]float64{usd.Price, math.Round(usd.PercentChange24h*100) / 100, usd.MarketCap}
		out[item.ID] = val
		cache.Set(fmt.Sprintf("cmc_pro_qid_%d", item.ID), val, 2*time.Minute)
	}
	return out
}

func FetchCMCCryptoTokens(cache *TTLCache, query string, limit int) []CMCRWAToken {
	if limit <= 0 || limit > 25 {
		limit = 15
	}
	q := strings.ToLower(strings.TrimSpace(query))

	// Use official CoinMarketCap Pro /v1/cryptocurrency/listings/latest (cached)
	listings, _, _, _ := FetchCMCListings(cache)
	topList := make([]CMCRWAToken, 0, len(listings))
	for _, it := range listings {
		if it.Price <= 0 {
			continue
		}
		topList = append(topList, CMCRWAToken{
			ID:        it.ID,
			Symbol:    strings.ToUpper(it.Symbol),
			Name:      it.Name,
			Price:     it.Price,
			Change24h: math.Round(it.PercentChange24h*100) / 100,
			MarketCap: it.MarketCap,
			LogoURL:   fmt.Sprintf("https://s2.coinmarketcap.com/static/img/coins/64x64/%d.png", it.ID),
			Category:  "Crypto",
		})
	}

	if q == "" {
		if len(topList) > limit {
			return topList[:limit]
		}
		return topList
	}

	pricedByID := make(map[int]CMCRWAToken, len(topList))
	for _, t := range topList {
		pricedByID[t.ID] = t
	}

	// Search across all 5,000 active CMC coins via official Pro /v1/cryptocurrency/map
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

	// Batch-hydrate live quotes for matched coins not in top-200 via 1 Pro /v2/cryptocurrency/quotes/latest call
	needIDs := make([]int, 0, len(matches))
	for _, m := range matches {
		if _, ok := pricedByID[m.item.ID]; !ok {
			needIDs = append(needIDs, m.item.ID)
		}
	}
	hydrated := fetchCMCProQuotesByIDs(cache, needIDs)

	final := make([]CMCRWAToken, 0, len(matches))
	for _, m := range matches {
		if existing, ok := pricedByID[m.item.ID]; ok {
			final = append(final, existing)
			continue
		}
		if qv, ok := hydrated[m.item.ID]; ok && qv[0] > 0 {
			final = append(final, CMCRWAToken{
				ID:        m.item.ID,
				Symbol:    strings.ToUpper(m.item.Symbol),
				Name:      m.item.Name,
				Price:     qv[0],
				Change24h: qv[1],
				MarketCap: qv[2],
				LogoURL:   fmt.Sprintf("https://s2.coinmarketcap.com/static/img/coins/64x64/%d.png", m.item.ID),
				Category:  "Crypto",
			})
		}
	}
	return final
}
