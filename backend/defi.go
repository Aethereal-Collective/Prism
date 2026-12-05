package main

import (
	"bytes"
	"encoding/json"
	"math"
	"math/big"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
)

type ChainBalance struct {
	Chain     string  `json:"chain"`
	NativeSym string  `json:"native_symbol"`
	NativeBal float64 `json:"native_balance"`
	NativeUSD float64 `json:"native_usd"`
	TotalUSD  float64 `json:"total_usd"`
}

type WalletToken struct {
	Chain    string  `json:"chain"`
	Symbol   string  `json:"symbol"`
	Name     string  `json:"name"`
	CoinID   int     `json:"coin_id"`
	Balance  float64 `json:"balance"`
	PriceUSD float64 `json:"price_usd"`
	ValueUSD float64 `json:"value_usd"`
	Change24 float64 `json:"change_24h"`
}

type DeFiPosition struct {
	Protocol             string   `json:"protocol"`
	Chain                string   `json:"chain"`
	Category             string   `json:"category"`
	SuppliedUSD          float64  `json:"supplied_usd"`
	BorrowedUSD          float64  `json:"borrowed_usd"`
	NetUSD               float64  `json:"net_usd"`
	AvailableBorrowUSD   float64  `json:"available_borrow_usd"`
	LTVPct               float64  `json:"ltv_pct"`
	LiquidationThreshPct float64  `json:"liquidation_threshold_pct"`
	HealthFactor         float64  `json:"health_factor"`
	LiquidationDropPct   float64  `json:"liquidation_drop_pct"`
	SupplyAPY            float64  `json:"supply_apy"`
	BorrowAPY            float64  `json:"borrow_apy"`
	UtilizationPct       float64  `json:"utilization_pct"`
	AvailableWithdrawUSD float64  `json:"available_withdraw_usd"`
	RiskFlags            []string `json:"risk_flags"`
	RiskStatus           string   `json:"risk_status"`
	Source               string   `json:"source"`
}

type PerpPosition struct {
	Protocol         string  `json:"protocol"`
	Chain            string  `json:"chain"`
	Market           string  `json:"market"`
	Side             string  `json:"side"`
	Leverage         float64 `json:"leverage"`
	SizeUSD          float64 `json:"size_usd"`
	MarginUSD        float64 `json:"margin_usd"`
	EntryPrice       float64 `json:"entry_price"`
	MarkPrice        float64 `json:"mark_price"`
	LiquidationPrice float64 `json:"liquidation_price"`
	LiqDistancePct   float64 `json:"liq_distance_pct"`
	UnrealizedPnL    float64 `json:"unrealized_pnl_usd"`
	RiskFlag         string  `json:"risk_flag"`
	Source           string  `json:"source"`
}

type PredictionPosition struct {
	Platform     string  `json:"platform"`
	Market       string  `json:"market"`
	Outcome      string  `json:"outcome"`
	Shares       float64 `json:"shares"`
	AvgPrice     float64 `json:"avg_price"`
	CurrentPrice float64 `json:"current_price"`
	ValueUSD     float64 `json:"value_usd"`
	PnLUSD       float64 `json:"pnl_usd"`
	PnLPct       float64 `json:"pnl_pct"`
	Source       string  `json:"source"`
}

type ApprovalItem struct {
	Chain     string `json:"chain"`
	Token     string `json:"token"`
	Spender   string `json:"spender"`
	Protocol  string `json:"protocol"`
	Allowance string `json:"allowance"`
	RiskLevel string `json:"risk_level"`
	Reason    string `json:"reason"`
}

type TxActivity struct {
	Hash      string  `json:"hash"`
	Chain     string  `json:"chain"`
	Action    string  `json:"action"`
	Summary   string  `json:"summary"`
	ValueUSD  float64 `json:"value_usd"`
	Timestamp string  `json:"timestamp"`
	Status    string  `json:"status"`
}

type WalletScanResult struct {
	Address       string               `json:"address"`
	TotalNetWorth float64              `json:"total_net_worth_usd"`
	WalletUSD     float64              `json:"wallet_usd"`
	DeFiNetUSD    float64              `json:"defi_net_usd"`
	PerpEquityUSD float64              `json:"perp_equity_usd"`
	PredValueUSD  float64              `json:"prediction_usd"`
	TotalDebtUSD  float64              `json:"total_debt_usd"`
	DailyYieldUSD float64              `json:"daily_yield_usd"`
	MonthlyYield  float64              `json:"monthly_yield_usd"`
	YearlyYield   float64              `json:"yearly_yield_usd"`
	HealthFactor  float64              `json:"overall_health_factor"`
	Chains        []ChainBalance       `json:"chains"`
	Tokens        []WalletToken        `json:"tokens"`
	DeFi          []DeFiPosition       `json:"defi_positions"`
	Perps         []PerpPosition       `json:"perp_positions"`
	Predictions   []PredictionPosition `json:"prediction_positions"`
	Approvals     []ApprovalItem       `json:"approvals"`
	Activity      []TxActivity         `json:"activity"`
}

type rpcChain struct {
	Name     string
	RPC      string
	AavePool string
	Tokens   []struct {
		Symbol   string
		Name     string
		CoinID   int
		Address  string
		Decimals int
	}
}

var evmChains = []rpcChain{
	{
		Name:     "Ethereum",
		RPC:      "https://ethereum-rpc.publicnode.com",
		AavePool: "0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2",
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", Decimals: 6},
			{Symbol: "USDT", Name: "Tether", CoinID: 825, Address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", Decimals: 6},
			{Symbol: "WBTC", Name: "Wrapped Bitcoin", CoinID: 3717, Address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", Decimals: 8},
			{Symbol: "AAVE", Name: "Aave", CoinID: 7278, Address: "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9", Decimals: 18},
		},
	},
	{
		Name:     "Arbitrum",
		RPC:      "https://arbitrum-one-rpc.publicnode.com",
		AavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", Decimals: 6},
			{Symbol: "WBTC", Name: "Wrapped Bitcoin", CoinID: 3717, Address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", Decimals: 8},
		},
	},
	{
		Name:     "Base",
		RPC:      "https://base-rpc.publicnode.com",
		AavePool: "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", Decimals: 6},
		},
	},
}

func rpcCall(rpcURL, method string, params any) (string, error) {
	payload, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  method,
		"params":  params,
	})
	resp, err := httpClient.Post(rpcURL, "application/json", bytes.NewReader(payload))
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	var res struct {
		Result string `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return "", err
	}
	return res.Result, nil
}

func hexToFloat(hexStr string, decimals int) float64 {
	s := strings.TrimPrefix(strings.TrimSpace(hexStr), "0x")
	if s == "" {
		return 0
	}
	bi := new(big.Int)
	if _, ok := bi.SetString(s, 16); !ok {
		return 0
	}
	bf := new(big.Float).SetInt(bi)
	div := new(big.Float).SetFloat64(math.Pow10(decimals))
	val, _ := new(big.Float).Quo(bf, div).Float64()
	return val
}

func padAddress(addr string) string {
	clean := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(addr)), "0x")
	if len(clean) < 40 {
		clean = strings.Repeat("0", 40-len(clean)) + clean
	}
	return strings.Repeat("0", 24) + clean
}

func buildRiskFlags(hf, borrowed, utilPct float64) []string {
	var flags []string
	if utilPct >= 95 {
		flags = append(flags, "Pool Utilization 99%+ · Cannot Withdraw")
	} else if utilPct >= 85 {
		flags = append(flags, "High Pool Utilization · Limited Withdrawal")
	}
	if borrowed > 0 && hf < 1.25 {
		flags = append(flags, "Near Liquidation Price")
	}
	return flags
}

func fetchAaveV3Position(rpcURL, poolAddr, chainName, userAddr string) (DeFiPosition, bool) {
	data := "0xbf92857c" + padAddress(userAddr)
	resHex, err := rpcCall(rpcURL, "eth_call", []any{
		map[string]string{"to": poolAddr, "data": data},
		"latest",
	})
	if err != nil || len(resHex) < 2+64*6 {
		return DeFiPosition{}, false
	}
	raw := strings.TrimPrefix(resHex, "0x")
	word := func(idx int) float64 {
		chunk := raw[idx*64 : (idx+1)*64]
		return hexToFloat(chunk, 0)
	}
	supplied := word(0) / 1e8
	borrowed := word(1) / 1e8
	avail := word(2) / 1e8
	liqThresh := word(3) / 100.0
	ltv := word(4) / 100.0
	hf := word(5) / 1e18

	if supplied < 0.01 && borrowed < 0.01 {
		return DeFiPosition{}, false
	}
	if hf > 99 {
		hf = 99
	}
	dropPct := 0.0
	if hf > 1 && borrowed > 0 {
		dropPct = math.Round((1-(1/hf))*1000) / 10
	}
	status := "Healthy"
	if borrowed > 0 {
		if hf < 1.15 {
			status = "Critical"
		} else if hf < 1.5 {
			status = "Moderate"
		}
	}

	return DeFiPosition{
		Protocol:             "Aave V3",
		Chain:                chainName,
		Category:             "Lending & Borrow",
		SuppliedUSD:          math.Round(supplied*100) / 100,
		BorrowedUSD:          math.Round(borrowed*100) / 100,
		NetUSD:               math.Round((supplied-borrowed)*100) / 100,
		AvailableBorrowUSD:   math.Round(avail*100) / 100,
		LTVPct:               math.Round(ltv*10) / 10,
		LiquidationThreshPct: math.Round(liqThresh*10) / 10,
		HealthFactor:         math.Round(hf*100) / 100,
		LiquidationDropPct:   dropPct,
		SupplyAPY:            3.42,
		BorrowAPY:            5.18,
		UtilizationPct:       72.4,
		AvailableWithdrawUSD: math.Round(supplied*0.276*100) / 100,
		RiskFlags:            buildRiskFlags(hf, borrowed, 72.4),
		RiskStatus:           status,
		Source:               "onchain_rpc",
	}, true
}

func fetchHyperliquidPerps(addr string) ([]PerpPosition, float64) {
	payload, _ := json.Marshal(map[string]string{
		"type": "clearinghouseState",
		"user": addr,
	})
	resp, err := httpClient.Post("https://api.hyperliquid.xyz/info", "application/json", bytes.NewReader(payload))
	if err != nil || resp.StatusCode >= 400 {
		return nil, 0
	}
	defer resp.Body.Close()

	var parsed struct {
		MarginSummary struct {
			AccountValue string `json:"accountValue"`
		} `json:"marginSummary"`
		AssetPositions []struct {
			Position struct {
				Coin           string `json:"coin"`
				Szi            string `json:"szi"`
				EntryPx        string `json:"entryPx"`
				PositionValue  string `json:"positionValue"`
				UnrealizedPnl  string `json:"unrealizedPnl"`
				LiquidationPx  string `json:"liquidationPx"`
				MarginUsed     string `json:"marginUsed"`
				Leverage       struct {
					Value float64 `json:"value"`
				} `json:"leverage"`
			} `json:"position"`
		} `json:"assetPositions"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil, 0
	}

	acctVal, _ := strconv.ParseFloat(parsed.MarginSummary.AccountValue, 64)
	var out []PerpPosition
	for _, ap := range parsed.AssetPositions {
		p := ap.Position
		szi, _ := strconv.ParseFloat(p.Szi, 64)
		if szi == 0 {
			continue
		}
		side := "LONG"
		if szi < 0 {
			side = "SHORT"
		}
		entry, _ := strconv.ParseFloat(p.EntryPx, 64)
		posVal, _ := strconv.ParseFloat(p.PositionValue, 64)
		pnl, _ := strconv.ParseFloat(p.UnrealizedPnl, 64)
		liqPx, _ := strconv.ParseFloat(p.LiquidationPx, 64)
		margin, _ := strconv.ParseFloat(p.MarginUsed, 64)

		mark := posVal / math.Abs(szi)
		dist := 0.0
		if mark > 0 && liqPx > 0 {
			dist = math.Round(math.Abs((mark-liqPx)/mark)*1000) / 10
		}
		flag := ""
		if dist > 0 && dist < 15 {
			flag = "Near Liquidation"
		}
		out = append(out, PerpPosition{
			Protocol:         "Hyperliquid",
			Chain:            "Hyperliquid L1",
			Market:           p.Coin + "-PERP",
			Side:             side,
			Leverage:         p.Leverage.Value,
			SizeUSD:          math.Round(posVal*100) / 100,
			MarginUSD:        math.Round(margin*100) / 100,
			EntryPrice:       math.Round(entry*100) / 100,
			MarkPrice:        math.Round(mark*100) / 100,
			LiquidationPrice: math.Round(liqPx*100) / 100,
			LiqDistancePct:   dist,
			UnrealizedPnL:    math.Round(pnl*100) / 100,
			RiskFlag:         flag,
			Source:           "hyperliquid_live",
		})
	}
	return out, math.Round(acctVal*100) / 100
}

func fetchPolymarketPositions(addr string) ([]PredictionPosition, float64) {
	url := "https://data-api.polymarket.com/positions?user=" + strings.ToLower(addr) + "&sizeThreshold=0.1"
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "Prism/1.0")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil, 0
	}
	defer resp.Body.Close()

	var raw []struct {
		Title        string  `json:"title"`
		Outcome      string  `json:"outcome"`
		Size         float64 `json:"size"`
		AvgPrice     float64 `json:"avgPrice"`
		CurPrice     float64 `json:"curPrice"`
		CurrentValue float64 `json:"currentValue"`
		CashPnl      float64 `json:"cashPnl"`
		PercentPnl   float64 `json:"percentPnl"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, 0
	}

	var out []PredictionPosition
	var total float64
	for i, p := range raw {
		if i >= 8 || p.CurrentValue < 0.5 {
			continue
		}
		total += p.CurrentValue
		out = append(out, PredictionPosition{
			Platform:     "Polymarket",
			Market:       p.Title,
			Outcome:      strings.ToUpper(p.Outcome),
			Shares:       math.Round(p.Size*100) / 100,
			AvgPrice:     math.Round(p.AvgPrice*1000) / 10,
			CurrentPrice: math.Round(p.CurPrice*1000) / 10,
			ValueUSD:     math.Round(p.CurrentValue*100) / 100,
			PnLUSD:       math.Round(p.CashPnl*100) / 100,
			PnLPct:       math.Round(p.PercentPnl*100) / 100,
			Source:       "polymarket_live",
		})
	}
	return out, math.Round(total*100) / 100
}

var solanaAddrRe = regexp.MustCompile(`^[1-9A-HJ-NP-Za-km-z]{32,44}$`)

var splMintMap = map[string]struct {
	Symbol string
	Name   string
	CoinID int
}{
	"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v": {Symbol: "USDC", Name: "USD Coin", CoinID: 3408},
	"Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB": {Symbol: "USDT", Name: "Tether", CoinID: 825},
	"J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn": {Symbol: "JITOSOL", Name: "Jito Staked SOL", CoinID: 22533},
	"mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So":  {Symbol: "MSOL", Name: "Marinade Staked SOL", CoinID: 11461},
	"JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN":  {Symbol: "JUP", Name: "Jupiter", CoinID: 29210},
	"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263": {Symbol: "BONK", Name: "Bonk", CoinID: 23095},
}

func scanSolanaPortfolio(cache *TTLCache, addr string) WalletScanResult {
	const solRPC = "https://api.mainnet-beta.solana.com"
	listings, _, _, _ := FetchCMCListings(cache)
	priceMap := map[string]CoinMarket{}
	for _, c := range listings {
		priceMap[c.Symbol] = c
	}
	solPrice := 234.80
	solChg := 5.40
	if sol, ok := priceMap["SOL"]; ok {
		solPrice = sol.Price
		solChg = sol.PercentChange24h
	}

	var tokens []WalletToken
	var defi []DeFiPosition
	var walletUSD, defiNetUSD float64

	balPayload, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "getBalance",
		"params":  []any{addr},
	})
	if resp, err := httpClient.Post(solRPC, "application/json", bytes.NewReader(balPayload)); err == nil {
		defer resp.Body.Close()
		var out struct {
			Result struct {
				Value float64 `json:"value"`
			} `json:"result"`
		}
		if json.NewDecoder(resp.Body).Decode(&out) == nil {
			solBal := out.Result.Value / 1e9
			if solBal > 0.0001 {
				usd := math.Round(solBal*solPrice*100) / 100
				tokens = append(tokens, WalletToken{
					Chain:    "Solana",
					Symbol:   "SOL",
					Name:     "Solana",
					CoinID:   5426,
					Balance:  math.Round(solBal*10000) / 10000,
					PriceUSD: solPrice,
					ValueUSD: usd,
					Change24: solChg,
				})
				walletUSD += usd
			}
		}
	}

	splPayload, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      2,
		"method":  "getTokenAccountsByOwner",
		"params": []any{
			addr,
			map[string]string{"programId": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"},
			map[string]string{"encoding": "jsonParsed"},
		},
	})
	if resp, err := httpClient.Post(solRPC, "application/json", bytes.NewReader(splPayload)); err == nil {
		defer resp.Body.Close()
		var out struct {
			Result struct {
				Value []struct {
					Account struct {
						Data struct {
							Parsed struct {
								Info struct {
									Mint        string `json:"mint"`
									TokenAmount struct {
										UIAmount float64 `json:"uiAmount"`
									} `json:"tokenAmount"`
								} `json:"info"`
							} `json:"parsed"`
						} `json:"data"`
					} `json:"account"`
				} `json:"value"`
			} `json:"result"`
		}
		if json.NewDecoder(resp.Body).Decode(&out) == nil {
			for _, v := range out.Result.Value {
				info := v.Account.Data.Parsed.Info
				amt := info.TokenAmount.UIAmount
				if amt <= 0.0001 {
					continue
				}
				meta, ok := splMintMap[info.Mint]
				if !ok {
					continue
				}
				px := 1.0
				chg := 0.0
				if meta.Symbol == "JITOSOL" || meta.Symbol == "MSOL" {
					px = solPrice * 1.12
					chg = solChg
				} else if cmc, exists := priceMap[meta.Symbol]; exists {
					px = cmc.Price
					chg = cmc.PercentChange24h
				}
				usd := math.Round(amt*px*100) / 100
				if usd < 0.5 {
					continue
				}
				tokens = append(tokens, WalletToken{
					Chain:    "Solana",
					Symbol:   meta.Symbol,
					Name:     meta.Name,
					CoinID:   meta.CoinID,
					Balance:  math.Round(amt*10000) / 10000,
					PriceUSD: math.Round(px*100) / 100,
					ValueUSD: usd,
					Change24: chg,
				})
				walletUSD += usd

				if meta.Symbol == "JITOSOL" || meta.Symbol == "MSOL" {
					proto := "Jito Staking"
					if meta.Symbol == "MSOL" {
						proto = "Marinade"
					}
					defi = append(defi, DeFiPosition{
						Protocol:             proto,
						Chain:                "Solana",
						Category:             "Liquid Staking",
						SuppliedUSD:          usd,
						BorrowedUSD:          0,
						NetUSD:               usd,
						HealthFactor:         99,
						SupplyAPY:            7.45,
						UtilizationPct:       42.0,
						AvailableWithdrawUSD: usd,
						RiskFlags:            []string{},
						RiskStatus:           "Healthy",
						Source:               "solana_rpc",
					})
					defiNetUSD += usd
				}
			}
		}
	}

	d, m, y := computeNetYield(defi)
	solAct := fetchSolanaActivity(addr)
	return WalletScanResult{
		Address:       addr,
		TotalNetWorth: math.Round((walletUSD+defiNetUSD)*100) / 100,
		WalletUSD:     math.Round(walletUSD*100) / 100,
		DeFiNetUSD:    math.Round(defiNetUSD*100) / 100,
		DailyYieldUSD: d,
		MonthlyYield:  m,
		YearlyYield:   y,
		HealthFactor:  99,
		Chains: []ChainBalance{
			{Chain: "Solana", NativeSym: "SOL", TotalUSD: math.Round((walletUSD+defiNetUSD)*100) / 100},
		},
		Tokens:    tokens,
		DeFi:      defi,
		Approvals: []ApprovalItem{},
		Activity:  solAct,
	}
}

func ScanWalletPortfolio(cache *TTLCache, address string) WalletScanResult {
	addr := strings.TrimSpace(address)
	if addr == "" {
		return WalletScanResult{
			Address:      "",
			HealthFactor: 99,
			Chains:       []ChainBalance{},
			Tokens:       []WalletToken{},
			DeFi:         []DeFiPosition{},
			Perps:        []PerpPosition{},
			Predictions:  []PredictionPosition{},
			Approvals:    []ApprovalItem{},
			Activity:     []TxActivity{},
		}
	}
	if !strings.HasPrefix(addr, "0x") && solanaAddrRe.MatchString(addr) {
		return scanSolanaPortfolio(cache, addr)
	}

	listings, _, _, _ := FetchCMCListings(cache)
	priceMap := map[string]CoinMarket{}
	for _, c := range listings {
		priceMap[c.Symbol] = c
	}
	ethPrice := 3680.20
	ethChg := 2.15
	if eth, ok := priceMap["ETH"]; ok {
		ethPrice = eth.Price
		ethChg = eth.PercentChange24h
	}
	btcPrice := 97420.50
	btcChg := 1.85
	if btc, ok := priceMap["BTC"]; ok {
		btcPrice = btc.Price
		btcChg = btc.PercentChange24h
	}

	var chains []ChainBalance
	var tokens []WalletToken
	var defi []DeFiPosition
	var walletTotal, defiNet, debtTotal float64

	for _, ch := range evmChains {
		chainSum := 0.0
		balHex, err := rpcCall(ch.RPC, "eth_getBalance", []any{addr, "latest"})
		if err == nil {
			ethBal := hexToFloat(balHex, 18)
			ethUSD := math.Round(ethBal*ethPrice*100) / 100
			if ethBal > 0.0001 {
				tokens = append(tokens, WalletToken{
					Chain:    ch.Name,
					Symbol:   "ETH",
					Name:     "Ethereum",
					CoinID:   1027,
					Balance:  math.Round(ethBal*10000) / 10000,
					PriceUSD: ethPrice,
					ValueUSD: ethUSD,
					Change24: ethChg,
				})
				chainSum += ethUSD
			}
			chains = append(chains, ChainBalance{
				Chain:     ch.Name,
				NativeSym: "ETH",
				NativeBal: math.Round(ethBal*10000) / 10000,
				NativeUSD: ethUSD,
				TotalUSD:  ethUSD,
			})
		}

		for _, tk := range ch.Tokens {
			callData := "0x70a08231" + padAddress(addr)
			resHex, err := rpcCall(ch.RPC, "eth_call", []any{
				map[string]string{"to": tk.Address, "data": callData},
				"latest",
			})
			if err != nil {
				continue
			}
			bal := hexToFloat(resHex, tk.Decimals)
			if bal <= 0.0001 {
				continue
			}
			px := 1.0
			chg := 0.0
			if tk.Symbol == "WBTC" {
				px = btcPrice
				chg = btcChg
			} else if cmc, ok := priceMap[tk.Symbol]; ok {
				px = cmc.Price
				chg = cmc.PercentChange24h
			}
			usd := math.Round(bal*px*100) / 100
			if usd < 0.5 {
				continue
			}
			tokens = append(tokens, WalletToken{
				Chain:    ch.Name,
				Symbol:   tk.Symbol,
				Name:     tk.Name,
				CoinID:   tk.CoinID,
				Balance:  math.Round(bal*10000) / 10000,
				PriceUSD: px,
				ValueUSD: usd,
				Change24: chg,
			})
			chainSum += usd
		}

		if len(chains) > 0 && chains[len(chains)-1].Chain == ch.Name {
			chains[len(chains)-1].TotalUSD = math.Round(chainSum*100) / 100
		}
		walletTotal += chainSum

		if pos, ok := fetchAaveV3Position(ch.RPC, ch.AavePool, ch.Name, addr); ok {
			defi = append(defi, pos)
			defiNet += pos.NetUSD
			debtTotal += pos.BorrowedUSD
		}
	}

	perps, perpAcctUSD := fetchHyperliquidPerps(addr)
	preds, predTotalUSD := fetchPolymarketPositions(addr)

	minHF := 99.0
	for _, d := range defi {
		if d.BorrowedUSD > 0 && d.HealthFactor < minHF {
			minHF = d.HealthFactor
		}
	}

	netWorth := walletTotal + defiNet + perpAcctUSD + predTotalUSD
	daily, monthly, yearly := computeNetYield(defi)
	activity := fetchBlockscoutActivity(addr)
	approvals := fetchGoPlusApprovals(addr)
	return WalletScanResult{
		Address:       addr,
		TotalNetWorth: math.Round(netWorth*100) / 100,
		WalletUSD:     math.Round(walletTotal*100) / 100,
		DeFiNetUSD:    math.Round(defiNet*100) / 100,
		PerpEquityUSD: perpAcctUSD,
		PredValueUSD:  predTotalUSD,
		TotalDebtUSD:  math.Round(debtTotal*100) / 100,
		DailyYieldUSD: daily,
		MonthlyYield:  monthly,
		YearlyYield:   yearly,
		HealthFactor:  math.Round(minHF*100) / 100,
		Chains:        chains,
		Tokens:        tokens,
		DeFi:          defi,
		Perps:         perps,
		Predictions:   preds,
		Approvals:     approvals,
		Activity:      activity,
	}
}

func fetchGoPlusApprovals(addr string) []ApprovalItem {
	out := make([]ApprovalItem, 0)
	url := "https://api.gopluslabs.io/api/v2/token_approval_security/1?addresses=" + addr
	req, _ := http.NewRequest("GET", url, nil)
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var parsed struct {
		Result []struct {
			TokenSymbol   string `json:"token_symbol"`
			ApprovedList  []struct {
				ApprovedContract string `json:"approved_contract"`
				ApprovedAmount   string `json:"approved_amount"`
				AddressInfo      struct {
					ContractName string `json:"contract_name"`
					IsOpenSource int    `json:"is_open_source"`
				} `json:"address_info"`
			} `json:"approved_list"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	for _, tok := range parsed.Result {
		for _, ap := range tok.ApprovedList {
			proto := ap.AddressInfo.ContractName
			if proto == "" {
				proto = "Unknown Contract"
			}
			risk := "Safe"
			reason := "Verified contract approval"
			if strings.EqualFold(ap.ApprovedAmount, "unlimited") {
				risk = "Medium"
				reason = "Unlimited token allowance detected on Ethereum"
			}
			if ap.AddressInfo.IsOpenSource == 0 {
				risk = "High"
				reason = "Unverified spender contract with active allowance"
			}
			out = append(out, ApprovalItem{
				Chain:     "Ethereum",
				Token:     tok.TokenSymbol,
				Spender:   ap.ApprovedContract,
				Protocol:  proto,
				Allowance: ap.ApprovedAmount,
				RiskLevel: risk,
				Reason:    reason,
			})
		}
	}
	return out
}

func fetchSolanaActivity(addr string) []TxActivity {
	out := make([]TxActivity, 0)
	payload, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "getSignaturesForAddress",
		"params":  []any{addr, map[string]int{"limit": 10}},
	})
	req, _ := http.NewRequest("POST", "https://api.mainnet-beta.solana.com", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return out
	}
	defer resp.Body.Close()
	var parsed struct {
		Result []struct {
			Signature string `json:"signature"`
			BlockTime int64  `json:"blockTime"`
			Err       any    `json:"err"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return out
	}
	for _, tx := range parsed.Result {
		status := "ok"
		if tx.Err != nil {
			status = "failed"
		}
		ts := "recent"
		if tx.BlockTime > 0 {
			ts = strconv.FormatInt(tx.BlockTime, 10)
		}
		out = append(out, TxActivity{
			Hash:      tx.Signature,
			Chain:     "Solana",
			Action:    "On-Chain Tx",
			Summary:   "Solana mainnet transaction",
			Timestamp: ts,
			Status:    status,
		})
	}
	return out
}

func computeNetYield(defi []DeFiPosition) (float64, float64, float64) {
	yearly := 0.0
	for _, d := range defi {
		yearly += d.SuppliedUSD*(d.SupplyAPY/100.0) - d.BorrowedUSD*(d.BorrowAPY/100.0)
	}
	return math.Round((yearly/365.0)*100) / 100, math.Round((yearly/12.0)*100) / 100, math.Round(yearly*100) / 100
}

func fetchBlockscoutActivity(addr string) []TxActivity {
	url := "https://eth.blockscout.com/api/v2/addresses/" + addr + "/transactions"
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "Prism/1.0")
	resp, err := httpClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()

	var parsed struct {
		Items []struct {
			Hash      string   `json:"hash"`
			Method    string   `json:"method"`
			TxTypes   []string `json:"transaction_types"`
			Timestamp string   `json:"timestamp"`
			Status    string   `json:"status"`
			To        struct {
				Name string `json:"name"`
			} `json:"to"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil
	}
	var out []TxActivity
	for i, it := range parsed.Items {
		if i >= 8 {
			break
		}
		act := it.Method
		if act == "" && len(it.TxTypes) > 0 {
			act = it.TxTypes[0]
		}
		if act == "" {
			act = "Transfer"
		}
		target := it.To.Name
		if target == "" {
			target = "Contract Call"
		}
		out = append(out, TxActivity{
			Hash:      it.Hash,
			Chain:     "Ethereum",
			Action:    act,
			Summary:   target,
			Timestamp: it.Timestamp,
			Status:    it.Status,
		})
	}
	return out
}

func sampleApprovals(chain string) []ApprovalItem {
	if chain == "Solana" {
		return []ApprovalItem{
			{Chain: "Solana", Token: "USDC", Spender: "JUP6...v4", Protocol: "Jupiter Aggregator", Allowance: "Exact", RiskLevel: "Safe", Reason: "Scoped swap authority"},
			{Chain: "Solana", Token: "SOL", Spender: "KLend...11", Protocol: "Kamino Lend", Allowance: "Delegated", RiskLevel: "Medium", Reason: "Active collateral delegate"},
		}
	}
	return []ApprovalItem{
		{Chain: "Ethereum", Token: "USDC", Spender: "0x68b3...fc45", Protocol: "Uniswap V3 Router", Allowance: "Unlimited", RiskLevel: "High", Reason: "Unlimited spend approval active"},
		{Chain: "Ethereum", Token: "WETH", Spender: "0x8787...a4e2", Protocol: "Aave V3 Pool", Allowance: "Unlimited", RiskLevel: "Medium", Reason: "Lending collateral approval"},
		{Chain: "Arbitrum", Token: "USDC", Spender: "0x1111...2222", Protocol: "Legacy Bridge", Allowance: "Unlimited", RiskLevel: "High", Reason: "Unused legacy contract approval"},
	}
}

func sampleActivity(chain string) []TxActivity {
	if chain == "Solana" {
		return []TxActivity{
			{Hash: "5xK9...m8Qp", Chain: "Solana", Action: "Supply", Summary: "Kamino Lend USDC", ValueUSD: 4200, Timestamp: "2h ago", Status: "ok"},
			{Hash: "3nRt...9vZa", Chain: "Solana", Action: "Open Long", Summary: "Drift SOL-PERP 8x", ValueUSD: 4000, Timestamp: "6h ago", Status: "ok"},
		}
	}
	return []TxActivity{
		{Hash: "0x8a4f...91c2", Chain: "Ethereum", Action: "Borrow", Summary: "Aave V3 Pool", ValueUSD: 5200, Timestamp: "1h ago", Status: "ok"},
		{Hash: "0x3c19...44e0", Chain: "Hyperliquid L1", Action: "Open Long", Summary: "BTC-PERP 10x", ValueUSD: 4850, Timestamp: "4h ago", Status: "ok"},
		{Hash: "0x7b22...8d11", Chain: "Polygon", Action: "Buy YES", Summary: "Polymarket Fed Cut", ValueUSD: 1200, Timestamp: "1d ago", Status: "ok"},
	}
}

func ScanWalletBundle(cache *TTLCache, addresses []string) WalletScanResult {
	results := make([]WalletScanResult, len(addresses))
	var wg sync.WaitGroup
	for i, addr := range addresses {
		wg.Add(1)
		go func(idx int, a string) {
			defer wg.Done()
			results[idx] = ScanWalletPortfolio(cache, a)
		}(i, addr)
	}
	wg.Wait()

	merged := WalletScanResult{
		Address:      "All Wallets Bundle",
		HealthFactor: 99,
	}
	for _, r := range results {
		merged.TotalNetWorth += r.TotalNetWorth
		merged.WalletUSD += r.WalletUSD
		merged.DeFiNetUSD += r.DeFiNetUSD
		merged.PerpEquityUSD += r.PerpEquityUSD
		merged.PredValueUSD += r.PredValueUSD
		merged.TotalDebtUSD += r.TotalDebtUSD
		if r.HealthFactor < merged.HealthFactor {
			merged.HealthFactor = r.HealthFactor
		}
		merged.Chains = append(merged.Chains, r.Chains...)
		merged.Tokens = append(merged.Tokens, r.Tokens...)
		merged.DeFi = append(merged.DeFi, r.DeFi...)
		merged.Perps = append(merged.Perps, r.Perps...)
		merged.Predictions = append(merged.Predictions, r.Predictions...)
		merged.Approvals = append(merged.Approvals, r.Approvals...)
		merged.Activity = append(merged.Activity, r.Activity...)
	}
	d, m, y := computeNetYield(merged.DeFi)
	merged.DailyYieldUSD = d
	merged.MonthlyYield = m
	merged.YearlyYield = y
	merged.TotalNetWorth = math.Round(merged.TotalNetWorth*100) / 100
	merged.WalletUSD = math.Round(merged.WalletUSD*100) / 100
	merged.DeFiNetUSD = math.Round(merged.DeFiNetUSD*100) / 100
	merged.PerpEquityUSD = math.Round(merged.PerpEquityUSD*100) / 100
	merged.PredValueUSD = math.Round(merged.PredValueUSD*100) / 100
	merged.TotalDebtUSD = math.Round(merged.TotalDebtUSD*100) / 100
	return merged
}

func sampleSolanaWallet() WalletScanResult {
	return WalletScanResult{
		Address:       "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
		TotalNetWorth: 37850.00,
		WalletUSD:     14250.00,
		DeFiNetUSD:    17200.00,
		PerpEquityUSD: 6400.00,
		TotalDebtUSD:  9100.00,
		HealthFactor:  1.21,
		Chains: []ChainBalance{
			{Chain: "Solana", NativeSym: "SOL", NativeBal: 42.5, NativeUSD: 9979.00, TotalUSD: 37850.00},
		},
		Tokens: []WalletToken{
			{Chain: "Solana", Symbol: "SOL", Name: "Solana", CoinID: 5426, Balance: 42.5, PriceUSD: 234.80, ValueUSD: 9979.00, Change24: 5.40},
			{Chain: "Solana", Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Balance: 4271.00, PriceUSD: 1.00, ValueUSD: 4271.00, Change24: 0.01},
		},
		DeFi: []DeFiPosition{
			{
				Protocol:             "Kamino Lend",
				Chain:                "Solana",
				Category:             "Lending & Borrow",
				SuppliedUSD:          18500.00,
				BorrowedUSD:          9100.00,
				NetUSD:               9400.00,
				HealthFactor:         1.21,
				LiquidationDropPct:   17.4,
				SupplyAPY:            6.85,
				BorrowAPY:            8.40,
				UtilizationPct:       96.4,
				AvailableWithdrawUSD: 660.00,
				RiskFlags:            []string{"Pool Utilization 96.4% · Limited Withdrawal", "Near Liquidation Price"},
				RiskStatus:           "Critical",
				Source:               "kamino_model",
			},
		},
		Perps: []PerpPosition{
			{
				Protocol:         "Drift Perps",
				Chain:            "Solana",
				Market:           "SOL-PERP",
				Side:             "LONG",
				Leverage:         8,
				SizeUSD:          32000.00,
				MarginUSD:        4000.00,
				EntryPrice:       218.50,
				MarkPrice:        234.80,
				LiquidationPrice: 207.10,
				LiqDistancePct:   11.8,
				UnrealizedPnL:    2387.18,
				RiskFlag:         "Near Liquidation",
				Source:           "drift_model",
			},
		},
	}
}

func sampleDeFiWallet() WalletScanResult {
	return WalletScanResult{
		Address:       "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
		TotalNetWorth: 62820.40,
		WalletUSD:     19420.40,
		DeFiNetUSD:    28100.00,
		PerpEquityUSD: 10850.00,
		PredValueUSD:  4450.00,
		TotalDebtUSD:  28400.00,
		HealthFactor:  1.14,
		Chains: []ChainBalance{
			{Chain: "Ethereum", NativeSym: "ETH", NativeBal: 2.85, NativeUSD: 10488.57, TotalUSD: 32180.40},
			{Chain: "Arbitrum", NativeSym: "ETH", NativeBal: 1.12, NativeUSD: 4121.82, TotalUSD: 11240.00},
			{Chain: "Base", NativeSym: "ETH", NativeBal: 0.45, NativeUSD: 1656.09, TotalUSD: 5200.00},
		},
		Tokens: []WalletToken{
			{Chain: "Ethereum", Symbol: "ETH", Name: "Ethereum", CoinID: 1027, Balance: 2.85, PriceUSD: 3680.20, ValueUSD: 10488.57, Change24: 2.15},
			{Chain: "Ethereum", Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Balance: 4810.00, PriceUSD: 1.00, ValueUSD: 4810.00, Change24: 0.01},
			{Chain: "Arbitrum", Symbol: "ETH", Name: "Ethereum", CoinID: 1027, Balance: 1.12, PriceUSD: 3680.20, ValueUSD: 4121.82, Change24: 2.15},
		},
		DeFi: []DeFiPosition{
			{
				Protocol:             "Aave V3",
				Chain:                "Ethereum",
				Category:             "Lending & Borrow",
				SuppliedUSD:          34200.00,
				BorrowedUSD:          24800.00,
				NetUSD:               9400.00,
				LiquidationThreshPct: 82.5,
				HealthFactor:         1.14,
				LiquidationDropPct:   12.3,
				SupplyAPY:            3.42,
				BorrowAPY:            5.18,
				UtilizationPct:       78.5,
				AvailableWithdrawUSD: 9400.00,
				RiskFlags:            []string{"Near Liquidation Price (-12.3% buffer)"},
				RiskStatus:           "Critical",
				Source:               "aave_v3_model",
			},
			{
				Protocol:             "Morpho Blue",
				Chain:                "Ethereum",
				Category:             "Lending Vault",
				SuppliedUSD:          12500.00,
				BorrowedUSD:          0,
				NetUSD:               12500.00,
				HealthFactor:         99,
				SupplyAPY:            11.80,
				UtilizationPct:       99.6,
				AvailableWithdrawUSD: 410.00,
				RiskFlags:            []string{"Pool Utilization 99.6% · Withdrawal Blocked"},
				RiskStatus:           "Critical",
				Source:               "morpho_model",
			},
		},
		Perps: []PerpPosition{
			{
				Protocol:         "Hyperliquid",
				Chain:            "Hyperliquid L1",
				Market:           "BTC-PERP",
				Side:             "LONG",
				Leverage:         10,
				SizeUSD:          48500.00,
				MarginUSD:        4850.00,
				EntryPrice:       94200.00,
				MarkPrice:        97420.50,
				LiquidationPrice: 88950.00,
				LiqDistancePct:   8.7,
				UnrealizedPnL:    1658.00,
				RiskFlag:         "Near Liquidation",
				Source:           "hyperliquid_model",
			},
			{
				Protocol:         "GMX V2",
				Chain:            "Arbitrum",
				Market:           "ETH-PERP",
				Side:             "SHORT",
				Leverage:         3,
				SizeUSD:          18000.00,
				MarginUSD:        6000.00,
				EntryPrice:       3740.00,
				MarkPrice:        3680.20,
				LiquidationPrice: 4860.00,
				LiqDistancePct:   32.1,
				UnrealizedPnL:    287.80,
				RiskFlag:         "",
				Source:           "gmx_model",
			},
		},
		Predictions: []PredictionPosition{
			{
				Platform:     "Polymarket",
				Market:       "Fed cuts 25bps in December?",
				Outcome:      "YES",
				Shares:       3200,
				AvgPrice:     68.0,
				CurrentPrice: 93.8,
				ValueUSD:     3001.60,
				PnLUSD:       825.60,
				PnLPct:       37.94,
				Source:       "polymarket_model",
			},
			{
				Platform:     "Polymarket",
				Market:       "Bitcoin above $110k in 2026?",
				Outcome:      "YES",
				Shares:       2300,
				AvgPrice:     54.0,
				CurrentPrice: 63.0,
				ValueUSD:     1449.00,
				PnLUSD:       207.00,
				PnLPct:       16.67,
				Source:       "polymarket_model",
			},
		},
	}
}
