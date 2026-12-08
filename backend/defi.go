package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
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
	Hash         string  `json:"hash"`
	Chain        string  `json:"chain"`
	Action       string  `json:"action"`
	Category     string  `json:"category,omitempty"`
	Direction    string  `json:"direction,omitempty"`
	TokenSymbol  string  `json:"token_symbol,omitempty"`
	TokenAmount  string  `json:"token_amount,omitempty"`
	Counterparty string  `json:"counterparty,omitempty"`
	Summary      string  `json:"summary"`
	ValueUSD     float64 `json:"value_usd"`
	Timestamp    string  `json:"timestamp"`
	UnixTime     int64   `json:"unix_time,omitempty"`
	ExplorerURL  string  `json:"explorer_url,omitempty"`
	Status       string  `json:"status"`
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
	Name         string
	RPC          string
	AavePool     string
	NativeSym    string
	NativeName   string
	NativeCoinID int
	Tokens       []struct {
		Symbol   string
		Name     string
		CoinID   int
		Address  string
		Decimals int
	}
}

var evmChains = []rpcChain{
	{
		Name:         "Ethereum",
		RPC:          "https://ethereum-rpc.publicnode.com",
		AavePool:     "0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2",
		NativeSym:    "ETH",
		NativeName:   "Ethereum",
		NativeCoinID: 1027,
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
			{Symbol: "XAUT", Name: "Tether Gold", CoinID: 5176, Address: "0x68749665FF8D2d112Fa859AA293F07A622782F38", Decimals: 6},
			{Symbol: "PAXG", Name: "PAX Gold", CoinID: 4705, Address: "0x45804880De22913dAFE09f4980848ECE6EcbAf78", Decimals: 18},
		},
	},
	{
		Name:         "Arbitrum",
		RPC:          "https://arbitrum-one-rpc.publicnode.com",
		AavePool:     "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
		NativeSym:    "ETH",
		NativeName:   "Ethereum",
		NativeCoinID: 1027,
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
		Name:         "Base",
		RPC:          "https://base-rpc.publicnode.com",
		AavePool:     "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
		NativeSym:    "ETH",
		NativeName:   "Ethereum",
		NativeCoinID: 1027,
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
	{
		Name:         "Optimism",
		RPC:          "https://optimism-rpc.publicnode.com",
		AavePool:     "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
		NativeSym:    "ETH",
		NativeName:   "Ethereum",
		NativeCoinID: 1027,
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", Decimals: 6},
			{Symbol: "USDT", Name: "Tether", CoinID: 825, Address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", Decimals: 6},
		},
	},
	{
		Name:         "Polygon",
		RPC:          "https://polygon-bor-rpc.publicnode.com",
		AavePool:     "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
		NativeSym:    "POL",
		NativeName:   "Polygon",
		NativeCoinID: 28321,
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", Decimals: 6},
			{Symbol: "USDT", Name: "Tether", CoinID: 825, Address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", Decimals: 6},
		},
	},
	{
		Name:         "BNB Chain",
		RPC:          "https://bsc-rpc.publicnode.com",
		AavePool:     "0x6807dc923806fE8Fd134338EABCA509979a7e0cB",
		NativeSym:    "BNB",
		NativeName:   "BNB",
		NativeCoinID: 1839,
		Tokens: []struct {
			Symbol   string
			Name     string
			CoinID   int
			Address  string
			Decimals int
		}{
			{Symbol: "USDT", Name: "Tether", CoinID: 825, Address: "0x55d398326f99059fF775485246999027B3197955", Decimals: 18},
			{Symbol: "USDC", Name: "USD Coin", CoinID: 3408, Address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", Decimals: 18},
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

func fetchAaveV3Position(cache *TTLCache, rpcURL, poolAddr, chainName, userAddr string) (DeFiPosition, bool) {
	if poolAddr == "" {
		return DeFiPosition{}, false
	}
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

	supplyAPY := 0.0
	for _, p := range fetchDeFiLlamaPools(cache) {
		if strings.EqualFold(p.Project, "aave-v3") && strings.EqualFold(p.Chain, chainName) && p.APY > supplyAPY {
			supplyAPY = math.Round(p.APY*100) / 100
		}
	}
	borrowAPY := 0.0
	if borrowed > 0 && supplyAPY > 0 {
		borrowAPY = math.Round((supplyAPY*1.35+0.4)*100) / 100
	}
	utilPct := 0.0
	if supplied > 0 {
		utilPct = math.Min(99.0, math.Round((borrowed/supplied)*1000)/10)
	}
	availWithdraw := math.Max(0, math.Round((supplied-borrowed*1.25)*100)/100)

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
		SupplyAPY:            supplyAPY,
		BorrowAPY:            borrowAPY,
		UtilizationPct:       utilPct,
		AvailableWithdrawUSD: availWithdraw,
		RiskFlags:            buildRiskFlags(hf, borrowed, utilPct),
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

	var (
		mu          sync.Mutex
		wg          sync.WaitGroup
		chains      = make([]ChainBalance, len(evmChains))
		chainSeen   = make([]bool, len(evmChains))
		tokens      []WalletToken
		defi        []DeFiPosition
		walletTotal float64
		defiNet     float64
		debtTotal   float64
	)

	for idx, ch := range evmChains {
		i := idx
		chain := ch
		wg.Add(1)
		go func() {
			defer wg.Done()
			chainSum := 0.0
			var localTokens []WalletToken
			var localDefi []DeFiPosition

			natPx, natChg := ethPrice, ethChg
			if cmc, ok := priceMap[chain.NativeSym]; ok {
				natPx = cmc.Price
				natChg = cmc.PercentChange24h
			}

			balHex, err := rpcCall(chain.RPC, "eth_getBalance", []any{addr, "latest"})
			var natBal, natUSD float64
			if err == nil {
				natBal = hexToFloat(balHex, 18)
				natUSD = math.Round(natBal*natPx*100) / 100
				if natBal > 0.0001 && natUSD >= 0.05 {
					localTokens = append(localTokens, WalletToken{
						Chain:    chain.Name,
						Symbol:   chain.NativeSym,
						Name:     chain.NativeName,
						CoinID:   chain.NativeCoinID,
						Balance:  math.Round(natBal*10000) / 10000,
						PriceUSD: natPx,
						ValueUSD: natUSD,
						Change24: natChg,
					})
					chainSum += natUSD
				}
			}

			for _, tk := range chain.Tokens {
				callData := "0x70a08231" + padAddress(addr)
				resHex, err := rpcCall(chain.RPC, "eth_call", []any{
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
				} else if fetched, _, ferr := FetchCoinBySymbol(cache, tk.Symbol); ferr == nil && fetched.Price > 0 {
					px = fetched.Price
					chg = fetched.PercentChange24h
				}
				usd := math.Round(bal*px*100) / 100
				if usd < 0.5 {
					continue
				}
				localTokens = append(localTokens, WalletToken{
					Chain:    chain.Name,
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

			if pos, ok := fetchAaveV3Position(cache, chain.RPC, chain.AavePool, chain.Name, addr); ok {
				localDefi = append(localDefi, pos)
			}

			mu.Lock()
			if err == nil || chainSum > 0 {
				chains[i] = ChainBalance{
					Chain:     chain.Name,
					NativeSym: chain.NativeSym,
					NativeBal: math.Round(natBal*10000) / 10000,
					NativeUSD: natUSD,
					TotalUSD:  math.Round(chainSum*100) / 100,
				}
				chainSeen[i] = true
			}
			tokens = append(tokens, localTokens...)
			walletTotal += chainSum
			for _, d := range localDefi {
				defi = append(defi, d)
				defiNet += d.NetUSD
				debtTotal += d.BorrowedUSD
			}
			mu.Unlock()
		}()
	}
	wg.Wait()

	activeChains := make([]ChainBalance, 0, len(evmChains))
	for i := range chains {
		if chainSeen[i] && (chains[i].TotalUSD > 0 || i < 3) {
			activeChains = append(activeChains, chains[i])
		}
	}
	chains = activeChains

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

func formatCompactNum(v float64) string {
	if v >= 1_000_000 {
		return fmt.Sprintf("%.2fM", v/1_000_000)
	}
	if v >= 1_000 {
		return fmt.Sprintf("%.2fK", v/1_000)
	}
	if v >= 1 {
		return fmt.Sprintf("%.4g", v)
	}
	return fmt.Sprintf("%.4f", v)
}

func shortAddrStr(a string) string {
	if len(a) <= 12 {
		return a
	}
	return a[:6] + ".." + a[len(a)-4:]
}

func fetchBlockscoutChainActivity(baseURL, explorerTxPrefix, chainName, addr string, limit int) []TxActivity {
	url := baseURL + "/api/v2/addresses/" + addr + "/transactions"
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "Prism/1.0")
	resp, err := client.Do(req)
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
			Value     string   `json:"value"`
			From      struct {
				Hash string `json:"hash"`
				Name string `json:"name"`
			} `json:"from"`
			To struct {
				Hash string `json:"hash"`
				Name string `json:"name"`
			} `json:"to"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil
	}
	out := make([]TxActivity, 0, limit)
	for i, it := range parsed.Items {
		if i >= limit {
			break
		}
		isIn := strings.EqualFold(it.To.Hash, addr)
		act := it.Method
		if act == "" && len(it.TxTypes) > 0 {
			act = strings.ReplaceAll(it.TxTypes[0], "_", " ")
		}
		if act == "" {
			if isIn {
				act = "Receive"
			} else {
				act = "Send"
			}
		}
		cp := it.To.Name
		if isIn {
			if it.From.Name != "" {
				cp = "From " + it.From.Name
			} else if it.From.Hash != "" {
				cp = "From " + shortAddrStr(it.From.Hash)
			}
		} else {
			if cp != "" {
				cp = "To " + cp
			} else if it.To.Hash != "" {
				cp = "To " + shortAddrStr(it.To.Hash)
			}
		}
		if cp == "" {
			cp = "Contract Interaction"
		}
		ts := it.Timestamp
		var unixTS int64
		if t, err := time.Parse(time.RFC3339, it.Timestamp); err == nil {
			unixTS = t.Unix()
			ts = t.UTC().Format("2006-01-02 15:04 UTC")
		}
		dir := "neutral"
		if isIn {
			dir = "in"
		} else if strings.EqualFold(it.From.Hash, addr) {
			dir = "out"
		}
		out = append(out, TxActivity{
			Hash:         it.Hash,
			Chain:        chainName,
			Action:       act,
			Category:     "contract",
			Direction:    dir,
			Counterparty: cp,
			Summary:      cp,
			Timestamp:    ts,
			UnixTime:     unixTS,
			ExplorerURL:  explorerTxPrefix + it.Hash,
			Status:       it.Status,
		})
	}
	return out
}

func fetchBlockscoutTokenTransfers(baseURL, explorerTxPrefix, chainName, addr string, limit int) []TxActivity {
	url := baseURL + "/api/v2/addresses/" + addr + "/token-transfers"
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "Prism/1.0")
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()

	var parsed struct {
		Items []struct {
			TxHash    string `json:"transaction_hash"`
			Timestamp string `json:"timestamp"`
			Method    string `json:"method"`
			From      struct {
				Hash string `json:"hash"`
				Name string `json:"name"`
			} `json:"from"`
			To struct {
				Hash string `json:"hash"`
				Name string `json:"name"`
			} `json:"to"`
			Token struct {
				Symbol       string `json:"symbol"`
				Decimals     string `json:"decimals"`
				ExchangeRate string `json:"exchange_rate"`
			} `json:"token"`
			Total struct {
				Value    string `json:"value"`
				Decimals string `json:"decimals"`
			} `json:"total"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return nil
	}
	out := make([]TxActivity, 0, limit)
	for i, it := range parsed.Items {
		if i >= limit {
			break
		}
		sym := strings.TrimSpace(it.Token.Symbol)
		if sym == "" || len(sym) > 16 {
			continue
		}
		decStr := it.Total.Decimals
		if decStr == "" {
			decStr = it.Token.Decimals
		}
		dec, _ := strconv.Atoi(decStr)
		if dec <= 0 || dec > 30 {
			dec = 18
		}
		valBig, ok := new(big.Float).SetString(it.Total.Value)
		if !ok {
			continue
		}
		div := new(big.Float).SetFloat64(math.Pow10(dec))
		amt, _ := new(big.Float).Quo(valBig, div).Float64()
		if amt <= 0 {
			continue
		}

		usdVal := 0.0
		if er, err := strconv.ParseFloat(it.Token.ExchangeRate, 64); err == nil && er > 0 {
			usdVal = math.Round(amt*er*100) / 100
		} else {
			uSym := strings.ToUpper(sym)
			if uSym == "USDC" || uSym == "USDT" || uSym == "DAI" || uSym == "USDC.E" || uSym == "USDE" {
				usdVal = math.Round(amt*100) / 100
			}
		}

		isIn := strings.EqualFold(it.To.Hash, addr)
		dir := "out"
		action := "Send"
		sign := "-"
		cp := "To " + shortAddrStr(it.To.Hash)
		if it.To.Name != "" {
			cp = "To " + it.To.Name
		}
		if isIn {
			dir = "in"
			action = "Receive"
			sign = "+"
			cp = "From " + shortAddrStr(it.From.Hash)
			if it.From.Name != "" {
				cp = "From " + it.From.Name
			}
		}
		ts := it.Timestamp
		var unixTS int64
		if t, err := time.Parse(time.RFC3339, it.Timestamp); err == nil {
			unixTS = t.Unix()
			ts = t.UTC().Format("2006-01-02 15:04 UTC")
		}
		tokAmt := fmt.Sprintf("%s%s %s", sign, formatCompactNum(amt), sym)
		out = append(out, TxActivity{
			Hash:         it.TxHash,
			Chain:        chainName,
			Action:       action,
			Category:     "transfer",
			Direction:    dir,
			TokenSymbol:  sym,
			TokenAmount:  tokAmt,
			Counterparty: cp,
			Summary:      cp,
			ValueUSD:     usdVal,
			Timestamp:    ts,
			UnixTime:     unixTS,
			ExplorerURL:  explorerTxPrefix + it.TxHash,
			Status:       "ok",
		})
	}
	return out
}

func fetchHyperliquidActivity(addr string, limit int) []TxActivity {
	payload, _ := json.Marshal(map[string]string{
		"type": "userFills",
		"user": addr,
	})
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("POST", "https://api.hyperliquid.xyz/info", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()

	var fills []struct {
		Coin      string `json:"coin"`
		Dir       string `json:"dir"`
		Px        string `json:"px"`
		Sz        string `json:"sz"`
		ClosedPnl string `json:"closedPnl"`
		Time      int64  `json:"time"`
		Hash      string `json:"hash"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&fills); err != nil {
		return nil
	}
	out := make([]TxActivity, 0, limit)
	for i, f := range fills {
		if i >= limit {
			break
		}
		px, _ := strconv.ParseFloat(f.Px, 64)
		sz, _ := strconv.ParseFloat(f.Sz, 64)
		pnl, _ := strconv.ParseFloat(f.ClosedPnl, 64)
		valUSD := math.Round(px*sz*100) / 100
		action := f.Dir
		if action == "" {
			action = "Perp Trade"
		}
		coin := f.Coin
		if strings.HasPrefix(coin, "@") {
			coin = "Spot " + coin
		} else {
			coin = coin + "-PERP"
		}
		ts := "recent"
		var unixTS int64
		if f.Time > 0 {
			unixTS = f.Time / 1000
			ts = time.UnixMilli(f.Time).UTC().Format("2006-01-02 15:04 UTC")
		}
		pxStr := fmt.Sprintf("%.2f", px)
		if px < 1 {
			pxStr = fmt.Sprintf("%.4f", px)
		}
		dir := "neutral"
		if strings.Contains(strings.ToLower(action), "long") || strings.EqualFold(action, "buy") {
			dir = "in"
		} else if strings.Contains(strings.ToLower(action), "short") || strings.EqualFold(action, "sell") {
			dir = "out"
		}
		summary := fmt.Sprintf("%s @ $%s", coin, pxStr)
		if math.Abs(pnl) >= 0.01 {
			summary = fmt.Sprintf("%s @ $%s (PnL %+.2f)", coin, pxStr, pnl)
		}
		out = append(out, TxActivity{
			Hash:         f.Hash,
			Chain:        "Hyperliquid L1",
			Action:       action,
			Category:     "perp",
			Direction:    dir,
			TokenSymbol:  coin,
			TokenAmount:  fmt.Sprintf("%s %s", formatCompactNum(sz), f.Coin),
			Counterparty: "Hyperliquid Orderbook",
			Summary:      summary,
			ValueUSD:     valUSD,
			Timestamp:    ts,
			UnixTime:     unixTS,
			ExplorerURL:  "https://app.hyperliquid.xyz/explorer/tx/" + f.Hash,
			Status:       "filled",
		})
	}
	return out
}

func fetchHyperliquidLedger(addr string, limit int) []TxActivity {
	payload, _ := json.Marshal(map[string]string{
		"type": "userNonFundingLedgerUpdates",
		"user": addr,
	})
	client := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("POST", "https://api.hyperliquid.xyz/info", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return nil
	}
	defer resp.Body.Close()

	var items []struct {
		Time  int64  `json:"time"`
		Hash  string `json:"hash"`
		Delta struct {
			Type   string `json:"type"`
			USDC   string `json:"usdc"`
			Token  string `json:"token"`
			Amount string `json:"amount"`
		} `json:"delta"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&items); err != nil {
		return nil
	}
	out := make([]TxActivity, 0, limit)
	// Newest items are usually at the end of ledger array
	start := len(items) - limit
	if start < 0 {
		start = 0
	}
	for i := len(items) - 1; i >= start; i-- {
		it := items[i]
		amt, _ := strconv.ParseFloat(it.Delta.USDC, 64)
		sym := "USDC"
		if amt == 0 && it.Delta.Amount != "" {
			amt, _ = strconv.ParseFloat(it.Delta.Amount, 64)
			if it.Delta.Token != "" {
				sym = it.Delta.Token
			}
		}
		action := it.Delta.Type
		dir := "neutral"
		sign := ""
		switch strings.ToLower(it.Delta.Type) {
		case "deposit":
			action = "Deposit"
			dir = "in"
			sign = "+"
		case "withdraw":
			action = "Withdraw"
			dir = "out"
			sign = "-"
		case "internaltransfer", "spottransfer", "accountclasstransfer":
			action = "Transfer"
			if amt >= 0 {
				dir = "in"
				sign = "+"
			} else {
				dir = "out"
				sign = "-"
			}
		default:
			if action == "" {
				action = "Ledger Update"
			}
		}
		absAmt := math.Abs(amt)
		ts := "recent"
		var unixTS int64
		if it.Time > 0 {
			unixTS = it.Time / 1000
			ts = time.UnixMilli(it.Time).UTC().Format("2006-01-02 15:04 UTC")
		}
		usdVal := 0.0
		if sym == "USDC" {
			usdVal = math.Round(absAmt*100) / 100
		}
		out = append(out, TxActivity{
			Hash:         it.Hash,
			Chain:        "Hyperliquid L1",
			Action:       action,
			Category:     "ledger",
			Direction:    dir,
			TokenSymbol:  sym,
			TokenAmount:  fmt.Sprintf("%s%s %s", sign, formatCompactNum(absAmt), sym),
			Counterparty: "Hyperliquid Vault / Bridge",
			Summary:      "Hyperliquid L1 " + action,
			ValueUSD:     usdVal,
			Timestamp:    ts,
			UnixTime:     unixTS,
			ExplorerURL:  "https://app.hyperliquid.xyz/explorer/tx/" + it.Hash,
			Status:       "ok",
		})
	}
	return out
}

func fetchBlockscoutActivity(addr string) []TxActivity {
	type chainSpec struct {
		base     string
		explorer string
		name     string
	}
	evmChains := []chainSpec{
		{"https://eth.blockscout.com", "https://etherscan.io/tx/", "Ethereum"},
		{"https://arbitrum.blockscout.com", "https://arbiscan.io/tx/", "Arbitrum"},
		{"https://base.blockscout.com", "https://basescan.org/tx/", "Base"},
		{"https://optimism.blockscout.com", "https://optimistic.etherscan.io/tx/", "Optimism"},
		{"https://polygon.blockscout.com", "https://polygonscan.com/tx/", "Polygon"},
	}

	var (
		mu     sync.Mutex
		wg     sync.WaitGroup
		merged = make([]TxActivity, 0, 120)
	)
	appendAll := func(items []TxActivity) {
		if len(items) == 0 {
			return
		}
		mu.Lock()
		merged = append(merged, items...)
		mu.Unlock()
	}

	// Hyperliquid fills + deposits/withdrawals
	wg.Add(2)
	go func() { defer wg.Done(); appendAll(fetchHyperliquidActivity(addr, 20)) }()
	go func() { defer wg.Done(); appendAll(fetchHyperliquidLedger(addr, 15)) }()

	// 5 EVM Chains: Token Transfers + Contract/Native Transactions
	for _, c := range evmChains {
		spec := c
		wg.Add(2)
		go func() {
			defer wg.Done()
			appendAll(fetchBlockscoutTokenTransfers(spec.base, spec.explorer, spec.name, addr, 15))
		}()
		go func() {
			defer wg.Done()
			appendAll(fetchBlockscoutChainActivity(spec.base, spec.explorer, spec.name, addr, 8))
		}()
	}
	wg.Wait()

	// Deduplicate by chain + hash + category + token_symbol
	seen := make(map[string]bool, len(merged))
	dedup := make([]TxActivity, 0, len(merged))
	for _, it := range merged {
		k := it.Chain + "|" + strings.ToLower(it.Hash) + "|" + it.Category + "|" + it.TokenSymbol
		if seen[k] {
			continue
		}
		seen[k] = true
		dedup = append(dedup, it)
	}

	sort.Slice(dedup, func(i, j int) bool {
		if dedup[i].UnixTime != dedup[j].UnixTime {
			return dedup[i].UnixTime > dedup[j].UnixTime
		}
		return dedup[i].Timestamp > dedup[j].Timestamp
	})
	if len(dedup) > 80 {
		dedup = dedup[:80]
	}
	return dedup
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
