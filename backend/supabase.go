package main

import (
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"
)

type SavedWallet struct {
	ID        string `json:"id"`
	UserID    string `json:"user_id"`
	Label     string `json:"label"`
	Address   string `json:"address"`
	ChainType string `json:"chain_type"`
	CreatedAt string `json:"created_at"`
}

func verifySupabaseJWT(token string) (User, bool) {
	supaURL := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	supaKey := strings.TrimSpace(os.Getenv("SUPABASE_ANON_KEY"))
	if supaKey == "" {
		supaKey = strings.TrimSpace(os.Getenv("SUPABASE_SERVICE_ROLE_KEY"))
	}
	if supaURL == "" || supaKey == "" || token == "" {
		return User{}, false
	}

	req, _ := http.NewRequest("GET", supaURL+"/auth/v1/user", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("apikey", supaKey)

	client := &http.Client{Timeout: 6 * time.Second}
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		return User{}, false
	}
	defer resp.Body.Close()

	var parsed struct {
		ID           string         `json:"id"`
		Email        string         `json:"email"`
		UserMetadata map[string]any `json:"user_metadata"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || parsed.ID == "" {
		return User{}, false
	}
	uname := strings.Split(parsed.Email, "@")[0]
	if u, ok := parsed.UserMetadata["username"].(string); ok && strings.TrimSpace(u) != "" {
		uname = strings.TrimSpace(u)
	}
	return User{
		ID:       parsed.ID,
		Username: uname,
		Email:    parsed.Email,
		Plan:     "free",
	}, true
}
