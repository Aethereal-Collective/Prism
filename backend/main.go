package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type User struct {
	ID            string `json:"id"`
	Username      string `json:"username"`
	Email         string `json:"email"`
	PasswordHash  string `json:"password_hash"`
	Plan          string `json:"plan"`
	WalletAddress string `json:"wallet_address"`
	CreatedAt     string `json:"created_at"`
}

type Holding struct {
	ID           string  `json:"id"`
	UserID       string  `json:"user_id"`
	Symbol       string  `json:"symbol"`
	Name         string  `json:"name"`
	Amount       float64 `json:"amount"`
	BuyPrice     float64 `json:"buy_price"`
	CurrentPrice float64 `json:"current_price"`
	ValueUSD     float64 `json:"value_usd"`
	PnLUSD       float64 `json:"pnl_usd"`
	PnLPct       float64 `json:"pnl_pct"`
	FloatPct     float64 `json:"float_pct"`
}

type AlertRule struct {
	ID          string  `json:"id"`
	UserID      string  `json:"user_id"`
	Symbol      string  `json:"symbol"`
	Condition   string  `json:"condition"`
	TargetPrice float64 `json:"target_price"`
	Channel     string  `json:"channel"`
	Active      bool    `json:"active"`
	CreatedAt   string  `json:"created_at"`
}

type AppState struct {
	mu           sync.RWMutex
	cache        *TTLCache
	users        []User
	sessions     map[string]string
	holdings     []Holding
	alerts       []AlertRule
	savedWallets []SavedWallet
	dataDir      string
}

func hashPassword(pw string) string {
	h := sha256.Sum256([]byte("prism_salt_" + pw))
	return hex.EncodeToString(h[:])
}

func newToken() string {
	b := make([]byte, 24)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func NewAppState(dataDir string) *AppState {
	_ = os.MkdirAll(dataDir, 0755)
	s := &AppState{
		cache:    NewTTLCache(),
		sessions: make(map[string]string),
		dataDir:  dataDir,
	}
	s.loadJSON("users.json", &s.users)
	s.loadJSON("sessions.json", &s.sessions)
	s.loadJSON("holdings.json", &s.holdings)
	s.loadJSON("alerts.json", &s.alerts)
	s.loadJSON("wallets.json", &s.savedWallets)

	if len(s.users) == 0 {
		demoUser := User{
			ID:           "u_demo",
			Username:     "reza",
			Email:        "reza@prism.markets",
			PasswordHash: hashPassword("prism123"),
			Plan:         "Pro",
			CreatedAt:    time.Now().UTC().Format(time.RFC3339),
		}
		s.users = []User{demoUser}
		s.holdings = []Holding{
			{ID: "h_1", UserID: "u_demo", Symbol: "BTC", Name: "Bitcoin", Amount: 0.15, BuyPrice: 82000},
			{ID: "h_2", UserID: "u_demo", Symbol: "SOL", Name: "Solana", Amount: 25, BuyPrice: 185},
			{ID: "h_3", UserID: "u_demo", Symbol: "ETH", Name: "Ethereum", Amount: 1.5, BuyPrice: 3200},
		}
		s.saveJSON("users.json", s.users)
		s.saveJSON("holdings.json", s.holdings)
	}
	return s
}

func (s *AppState) loadJSON(filename string, target any) {
	raw, err := os.ReadFile(filepath.Join(s.dataDir, filename))
	if err == nil {
		_ = json.Unmarshal(raw, target)
	}
}

func (s *AppState) saveJSON(filename string, data any) {
	raw, err := json.MarshalIndent(data, "", "  ")
	if err == nil {
		_ = os.WriteFile(filepath.Join(s.dataDir, filename), raw, 0644)
	}
}

func (s *AppState) currentUser(r *http.Request) (User, bool) {
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	token := strings.TrimPrefix(auth, "Bearer ")
	if token == "" || token == auth {
		return User{}, false
	}
	s.mu.RLock()
	uid, ok := s.sessions[token]
	if ok {
		for _, u := range s.users {
			if u.ID == uid {
				s.mu.RUnlock()
				return u, true
			}
		}
	}
	s.mu.RUnlock()

	if supaUser, ok := verifySupabaseJWT(token); ok {
		return supaUser, true
	}
	return User{}, false
}

func withCORS(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func sendTelegramMessage(text string) bool {
	token := strings.TrimSpace(os.Getenv("TELEGRAM_BOT_TOKEN"))
	chatID := strings.TrimSpace(os.Getenv("TELEGRAM_CHAT_ID"))
	if token == "" || chatID == "" {
		return false
	}
	body, _ := json.Marshal(map[string]any{
		"chat_id":    chatID,
		"text":       text,
		"parse_mode": "Markdown",
	})
	url := fmt.Sprintf("https://api.telegram.org/bot%s/sendMessage", token)
	resp, err := httpClient.Post(url, "application/json", bytes.NewReader(body))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode < 400
}

func (s *AppState) evaluateHoldings(userID string) ([]Holding, float64, float64, float64) {
	listings, _, _, _ := FetchCMCListings(s.cache)
	bySym := make(map[string]CoinMarket)
	for _, c := range listings {
		bySym[c.Symbol] = c
	}

	s.mu.RLock()
	items := make([]Holding, 0)
	for _, h := range s.holdings {
		if h.UserID == userID {
			items = append(items, h)
		}
	}
	s.mu.RUnlock()

	var totalVal, totalCost float64
	for i := range items {
		c, ok := bySym[items[i].Symbol]
		if !ok {
			if fetched, _, err := FetchCoinBySymbol(s.cache, items[i].Symbol); err == nil {
				c = fetched
				ok = true
			}
		}
		if ok {
			items[i].Name = c.Name
			items[i].CurrentPrice = c.Price
			items[i].FloatPct = c.FloatPct
		} else {
			items[i].CurrentPrice = items[i].BuyPrice
			items[i].FloatPct = 100
		}
		val := items[i].Amount * items[i].CurrentPrice
		cost := items[i].Amount * items[i].BuyPrice
		pnl := val - cost
		pct := 0.0
		if cost > 0 {
			pct = (pnl / cost) * 100
		}
		items[i].ValueUSD = math.Round(val*100) / 100
		items[i].PnLUSD = math.Round(pnl*100) / 100
		items[i].PnLPct = math.Round(pct*100) / 100
		totalVal += val
		totalCost += cost
	}

	totalPnL := totalVal - totalCost
	totalPct := 0.0
	if totalCost > 0 {
		totalPct = (totalPnL / totalCost) * 100
	}
	return items, math.Round(totalVal*100) / 100, math.Round(totalPnL*100) / 100, math.Round(totalPct*100) / 100
}

func main() {
	loadEnvFile(".env")
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	state := NewAppState("data")
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", withCORS(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"status":         "ok",
			"cmc_configured": strings.TrimSpace(os.Getenv("CMC_API_KEY")) != "",
		})
	}))

	mux.HandleFunc("GET /api/rwa/tokens", withCORS(func(w http.ResponseWriter, r *http.Request) {
		tokens := FetchCMCRWATokens(state.cache)
		q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
		if q != "" {
			filtered := make([]CMCRWAToken, 0, len(tokens))
			for _, t := range tokens {
				if strings.Contains(strings.ToLower(t.Symbol), q) || strings.Contains(strings.ToLower(t.Name), q) {
					filtered = append(filtered, t)
				}
			}
			tokens = filtered
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"tokens": tokens,
			"count":  len(tokens),
			"source": "CoinMarketCap",
		})
	}))

	mux.HandleFunc("GET /api/crypto/tokens", withCORS(func(w http.ResponseWriter, r *http.Request) {
		q := strings.TrimSpace(r.URL.Query().Get("q"))
		tokens := FetchCMCCryptoTokens(state.cache, q, 15)
		writeJSON(w, http.StatusOK, map[string]any{
			"tokens": tokens,
			"count":  len(tokens),
			"source": "CoinMarketCap",
		})
	}))

	mux.HandleFunc("GET /api/proxy/icon", withCORS(func(w http.ResponseWriter, r *http.Request) {
		rawURL := strings.TrimSpace(r.URL.Query().Get("url"))
		allowed := strings.HasPrefix(rawURL, "https://s2.coinmarketcap.com/") ||
			strings.HasPrefix(rawURL, "https://icons.llamao.fi/") ||
			strings.HasPrefix(rawURL, "https://flagcdn.com/")
		if !allowed {
			http.Error(w, "forbidden host", http.StatusForbidden)
			return
		}
		req, _ := http.NewRequest("GET", rawURL, nil)
		req.Header.Set("User-Agent", "Mozilla/5.0")
		resp, err := httpClient.Do(req)
		if err != nil || resp.StatusCode >= 400 {
			http.Error(w, "upstream error", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()
		ct := resp.Header.Get("Content-Type")
		if ct == "" {
			ct = "image/png"
		}
		w.Header().Set("Content-Type", ct)
		w.Header().Set("Cache-Control", "public, max-age=86400")
		_, _ = io.Copy(w, resp.Body)
	}))

	mux.HandleFunc("POST /api/auth/register", withCORS(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Username string `json:"username"`
			Email    string `json:"email"`
			Password string `json:"password"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
			return
		}
		req.Email = strings.ToLower(strings.TrimSpace(req.Email))
		req.Username = strings.ToLower(strings.TrimSpace(req.Username))
		if req.Email == "" || req.Username == "" || len(req.Password) < 4 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "username, email, and password (4+ chars) required"})
			return
		}

		state.mu.Lock()
		for _, u := range state.users {
			if u.Email == req.Email || u.Username == req.Username {
				state.mu.Unlock()
				writeJSON(w, http.StatusConflict, map[string]string{"error": "email or username already exists"})
				return
			}
		}
		u := User{
			ID:           fmt.Sprintf("u_%d", time.Now().UnixMilli()),
			Username:     req.Username,
			Email:        req.Email,
			PasswordHash: hashPassword(req.Password),
			Plan:         "Free",
			CreatedAt:    time.Now().UTC().Format(time.RFC3339),
		}
		state.users = append(state.users, u)
		state.saveJSON("users.json", state.users)
		tok := newToken()
		state.sessions[tok] = u.ID
		state.saveJSON("sessions.json", state.sessions)
		state.mu.Unlock()

		writeJSON(w, http.StatusCreated, map[string]any{
			"token": tok,
			"user":  map[string]string{"id": u.ID, "username": u.Username, "email": u.Email, "plan": u.Plan},
		})
	}))

	mux.HandleFunc("POST /api/auth/login", withCORS(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Email    string `json:"email"`
			Password string `json:"password"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
			return
		}
		email := strings.ToLower(strings.TrimSpace(req.Email))
		hash := hashPassword(req.Password)

		state.mu.Lock()
		defer state.mu.Unlock()
		for _, u := range state.users {
			if u.Email == email && u.PasswordHash == hash {
				tok := newToken()
				state.sessions[tok] = u.ID
				state.saveJSON("sessions.json", state.sessions)
				writeJSON(w, http.StatusOK, map[string]any{
					"token": tok,
					"user":  map[string]string{"id": u.ID, "username": u.Username, "email": u.Email, "plan": u.Plan},
				})
				return
			}
		}
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid email or password"})
	}))

	mux.HandleFunc("GET /api/auth/me", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"user": map[string]string{"id": u.ID, "username": u.Username, "email": u.Email, "plan": u.Plan},
		})
	}))

	mux.HandleFunc("GET /api/u/{username}", withCORS(func(w http.ResponseWriter, r *http.Request) {
		uname := strings.ToLower(r.PathValue("username"))
		state.mu.RLock()
		var found *User
		for i := range state.users {
			if state.users[i].Username == uname {
				found = &state.users[i]
				break
			}
		}
		state.mu.RUnlock()
		if found == nil {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
			return
		}
		items, totalUSD, _, totalPct := state.evaluateHoldings(found.ID)
		pub := make([]map[string]any, 0, len(items))
		for _, it := range items {
			alloc := 0.0
			if totalUSD > 0 {
				alloc = math.Round((it.ValueUSD/totalUSD)*1000) / 10
			}
			pub = append(pub, map[string]any{
				"symbol":     it.Symbol,
				"name":       it.Name,
				"pnl_pct":    it.PnLPct,
				"weight_pct": alloc,
			})
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"username":      found.Username,
			"plan":          found.Plan,
			"total_pnl_pct": totalPct,
			"holdings":      pub,
		})
	}))

	mux.HandleFunc("GET /api/wallet", withCORS(func(w http.ResponseWriter, r *http.Request) {
		addr := r.URL.Query().Get("address")
		if addr == "" {
			if u, ok := state.currentUser(r); ok && u.WalletAddress != "" {
				addr = u.WalletAddress
			}
		}
		res := ScanWalletPortfolio(state.cache, addr)
		writeJSON(w, http.StatusOK, res)
	}))

	mux.HandleFunc("POST /api/wallet/bundle", withCORS(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Addresses []string `json:"addresses"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || len(req.Addresses) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "addresses required"})
			return
		}
		res := ScanWalletBundle(state.cache, req.Addresses)
		writeJSON(w, http.StatusOK, res)
	}))

	mux.HandleFunc("GET /api/ai/analyze", withCORS(func(w http.ResponseWriter, r *http.Request) {
		addr := r.URL.Query().Get("address")
		if addr == "" {
			if u, ok := state.currentUser(r); ok && u.WalletAddress != "" {
				addr = u.WalletAddress
			}
		}
		wallet := ScanWalletPortfolio(state.cache, addr)
		report := BuildAIAdvice(state.cache, wallet)
		writeJSON(w, http.StatusOK, report)
	}))

	mux.HandleFunc("POST /api/ai/analyze", withCORS(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Wallet       *WalletScanResult  `json:"wallet"`
			Address      string             `json:"address"`
			ManualAssets []ManualAssetInput `json:"manual_assets"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
			return
		}
		var wallet WalletScanResult
		if req.Wallet != nil && req.Wallet.Address != "" {
			wallet = *req.Wallet
		} else {
			wallet = ScanWalletPortfolio(state.cache, req.Address)
		}
		report := BuildAIAdvice(state.cache, wallet, req.ManualAssets...)
		writeJSON(w, http.StatusOK, report)
	}))

	mux.HandleFunc("POST /api/wallet/save", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		var req struct {
			Address string `json:"address"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
			return
		}
		state.mu.Lock()
		for i := range state.users {
			if state.users[i].ID == u.ID {
				state.users[i].WalletAddress = strings.TrimSpace(req.Address)
				break
			}
		}
		state.saveJSON("users.json", state.users)
		state.mu.Unlock()
		writeJSON(w, http.StatusOK, map[string]string{"address": strings.TrimSpace(req.Address)})
	}))

	mux.HandleFunc("GET /api/wallets", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		state.mu.RLock()
		out := make([]SavedWallet, 0)
		for _, sw := range state.savedWallets {
			if sw.UserID == u.ID {
				out = append(out, sw)
			}
		}
		state.mu.RUnlock()
		writeJSON(w, http.StatusOK, map[string]any{"wallets": out})
	}))

	mux.HandleFunc("POST /api/wallets", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		var req struct {
			Label     string `json:"label"`
			Address   string `json:"address"`
			ChainType string `json:"chain_type"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Address) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "address required"})
			return
		}
		addr := strings.TrimSpace(req.Address)
		label := strings.TrimSpace(req.Label)
		if label == "" {
			label = "Wallet"
		}
		ct := strings.TrimSpace(req.ChainType)
		if ct == "" {
			if strings.HasPrefix(addr, "0x") {
				ct = "EVM"
			} else {
				ct = "SOL"
			}
		}
		state.mu.Lock()
		for i := range state.savedWallets {
			if state.savedWallets[i].UserID == u.ID && strings.EqualFold(state.savedWallets[i].Address, addr) {
				state.savedWallets[i].Label = label
				state.saveJSON("wallets.json", state.savedWallets)
				item := state.savedWallets[i]
				state.mu.Unlock()
				writeJSON(w, http.StatusOK, item)
				return
			}
		}
		item := SavedWallet{
			ID:        "w_" + newToken()[:8],
			UserID:    u.ID,
			Label:     label,
			Address:   addr,
			ChainType: ct,
			CreatedAt: time.Now().UTC().Format(time.RFC3339),
		}
		state.savedWallets = append([]SavedWallet{item}, state.savedWallets...)
		state.saveJSON("wallets.json", state.savedWallets)
		state.mu.Unlock()
		writeJSON(w, http.StatusCreated, item)
	}))

	mux.HandleFunc("DELETE /api/wallets", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		addr := strings.TrimSpace(r.URL.Query().Get("address"))
		state.mu.Lock()
		filtered := make([]SavedWallet, 0, len(state.savedWallets))
		for _, sw := range state.savedWallets {
			if sw.UserID == u.ID && strings.EqualFold(sw.Address, addr) {
				continue
			}
			filtered = append(filtered, sw)
		}
		state.savedWallets = filtered
		state.saveJSON("wallets.json", state.savedWallets)
		state.mu.Unlock()
		writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
	}))

	mux.HandleFunc("GET /api/markets", withCORS(func(w http.ResponseWriter, r *http.Request) {
		coins, live, ms, _ := FetchCMCListings(state.cache)
		global := FetchGlobalMetrics(state.cache)
		writeJSON(w, http.StatusOK, map[string]any{
			"coins":          coins,
			"global_metrics": global,
			"cmc_live":       live,
			"latency_ms":     ms,
			"idr_rate":       15900,
		})
	}))

	mux.HandleFunc("GET /api/portfolio", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		items, totalVal, totalPnL, totalPct := state.evaluateHoldings(u.ID)
		writeJSON(w, http.StatusOK, map[string]any{
			"holdings":      items,
			"total_usd":     totalVal,
			"total_pnl_usd": totalPnL,
			"total_pnl_pct": totalPct,
		})
	}))

	mux.HandleFunc("POST /api/portfolio", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		var req struct {
			Symbol   string  `json:"symbol"`
			Amount   float64 `json:"amount"`
			BuyPrice float64 `json:"buy_price"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
			return
		}
		sym := strings.ToUpper(strings.TrimSpace(req.Symbol))
		if sym == "" || req.Amount <= 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "symbol and positive amount required"})
			return
		}
		coin, _, _ := FetchCoinBySymbol(state.cache, sym)
		if req.BuyPrice <= 0 {
			req.BuyPrice = coin.Price
		}
		h := Holding{
			ID:       fmt.Sprintf("h_%d", time.Now().UnixMilli()),
			UserID:   u.ID,
			Symbol:   sym,
			Name:     coin.Name,
			Amount:   req.Amount,
			BuyPrice: req.BuyPrice,
		}
		state.mu.Lock()
		state.holdings = append([]Holding{h}, state.holdings...)
		state.saveJSON("holdings.json", state.holdings)
		state.mu.Unlock()
		writeJSON(w, http.StatusCreated, h)
	}))

	mux.HandleFunc("DELETE /api/portfolio", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		id := r.URL.Query().Get("id")
		state.mu.Lock()
		next := make([]Holding, 0, len(state.holdings))
		for _, h := range state.holdings {
			if !(h.ID == id && h.UserID == u.ID) {
				next = append(next, h)
			}
		}
		state.holdings = next
		state.saveJSON("holdings.json", state.holdings)
		state.mu.Unlock()
		writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
	}))

	mux.HandleFunc("GET /api/alerts", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		state.mu.RLock()
		out := make([]AlertRule, 0)
		for _, a := range state.alerts {
			if a.UserID == u.ID {
				out = append(out, a)
			}
		}
		state.mu.RUnlock()
		writeJSON(w, http.StatusOK, map[string]any{"alerts": out})
	}))

	mux.HandleFunc("POST /api/alerts", withCORS(func(w http.ResponseWriter, r *http.Request) {
		u, ok := state.currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		var req struct {
			Symbol      string  `json:"symbol"`
			Condition   string  `json:"condition"`
			TargetPrice float64 `json:"target_price"`
			Channel     string  `json:"channel"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
			return
		}
		if req.Condition == "" {
			req.Condition = "ABOVE"
		}
		if req.Channel == "" {
			req.Channel = "Telegram"
		}
		rule := AlertRule{
			ID:          fmt.Sprintf("al_%d", time.Now().UnixMilli()),
			UserID:      u.ID,
			Symbol:      strings.ToUpper(req.Symbol),
			Condition:   req.Condition,
			TargetPrice: req.TargetPrice,
			Channel:     req.Channel,
			Active:      true,
			CreatedAt:   time.Now().UTC().Format(time.RFC3339),
		}
		state.mu.Lock()
		state.alerts = append([]AlertRule{rule}, state.alerts...)
		state.saveJSON("alerts.json", state.alerts)
		state.mu.Unlock()

		sent := sendTelegramMessage(fmt.Sprintf("Prism Alert Armed (@%s)\n%s %s $%.2f", u.Username, rule.Symbol, rule.Condition, rule.TargetPrice))
		writeJSON(w, http.StatusCreated, map[string]any{"alert": rule, "telegram_dispatched": sent})
	}))

	mux.HandleFunc("GET /api/proof", withCORS(func(w http.ResponseWriter, r *http.Request) {
		coins, live, ms, raw := FetchCMCListings(state.cache)
		global := FetchGlobalMetrics(state.cache)
		fng := FetchCMCFearAndGreed(state.cache)
		keyInfo := FetchCMCKeyInfo(state.cache)
		sectors := FetchCMCCategories(state.cache)
		var preview json.RawMessage = raw
		if len(coins) > 0 && len(raw) > 2000 {
			preview = raw[:2000]
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"cmc_live": live,
			"endpoints_used": []string{
				"GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=200",
				"GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest",
				"GET https://pro-api.coinmarketcap.com/v2/cryptocurrency/info",
				"GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?limit=5000",
				"GET https://pro-api.coinmarketcap.com/v1/cryptocurrency/categories?limit=18",
				"GET https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest",
				"GET https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest",
				"GET https://pro-api.coinmarketcap.com/v5/real-world-assets/assets/list?limit=50",
				"GET https://pro-api.coinmarketcap.com/v1/key/info",
			},
			"latency_ms":           ms,
			"coins_tracked":        len(coins),
			"categories_tracked":   len(sectors),
			"key_info":             keyInfo,
			"global_metrics":       global,
			"fear_and_greed":       fng,
			"receipts":             GetCMCReceipts(),
			"cmc_response_preview": string(preview),
		})
	}))

	log.Printf("Prism Go Backend listening on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
