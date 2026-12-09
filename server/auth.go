package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Pairing: the display (kiosk, loopback only) shows a QR code with a short-lived, single-use code.
// Redeeming it on a phone yields a long-lived session cookie; only sessions may change data or settings.

const (
	pairTTL      = 10 * time.Minute
	pairMaxFails = 5 // then the code is burned and a new one is shown
	cookieName   = "dd_session"
)

const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // 32 symbols: byte%32 is unbiased, no 0/O/1/I

type pairing struct {
	mu      sync.Mutex
	code    string
	expires time.Time
	fails   int
}

func (p *pairing) current(now time.Time) (string, time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.code == "" || !now.Before(p.expires) {
		b := make([]byte, 8)
		rand.Read(b)
		for i := range b {
			b[i] = codeAlphabet[int(b[i])%len(codeAlphabet)]
		}
		p.code, p.expires, p.fails = string(b), now.Add(pairTTL), 0
	}
	return p.code, p.expires
}

func (p *pairing) redeem(code string, now time.Time) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	ok := p.code != "" && now.Before(p.expires) &&
		subtle.ConstantTimeCompare([]byte(strings.ToUpper(strings.TrimSpace(code))), []byte(p.code)) == 1
	switch {
	case ok:
		p.code = "" // single use
	case p.code != "":
		if p.fails++; p.fails >= pairMaxFails {
			p.code = ""
		}
	}
	return ok
}

func hashToken(t string) string {
	h := sha256.Sum256([]byte(t))
	return hex.EncodeToString(h[:])
}

// newSession stores only the token hash; the token itself lives in the phone's HttpOnly cookie.
func newSession(db *sql.DB, userAgent string) (string, error) {
	b := make([]byte, 32)
	rand.Read(b)
	token := hex.EncodeToString(b)
	if len(userAgent) > 200 {
		userAgent = userAgent[:200]
	}
	_, err := db.Exec(`INSERT INTO sessions (hash, user_agent) VALUES (?, ?)`, hashToken(token), userAgent)
	return token, err
}

func validSession(db *sql.DB, r *http.Request) bool {
	c, err := r.Cookie(cookieName)
	if err != nil || len(c.Value) != 64 {
		return false
	}
	var one int
	return db.QueryRow(`SELECT 1 FROM sessions WHERE hash = ?`, hashToken(c.Value)).Scan(&one) == nil
}

func countSessions(db *sql.DB) int {
	var n int
	db.QueryRow(`SELECT count(*) FROM sessions`).Scan(&n)
	return n
}

// isKiosk: the browser on the device itself (Chromium in cage) talks to us over loopback.
func isKiosk(r *http.Request) bool {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	return err == nil && ip != nil && ip.IsLoopback()
}

func only(allowed func(*http.Request) bool, h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !allowed(r) {
			http.Error(w, "not paired", http.StatusUnauthorized)
			return
		}
		h(w, r)
	}
}

// lanIP returns the address phones can reach. UDP "dial" sends no packet, it only picks the outgoing interface.
func lanIP() string {
	c, err := net.Dial("udp4", "192.0.2.1:9")
	if err != nil {
		return "daydock.local"
	}
	defer c.Close()
	return c.LocalAddr().(*net.UDPAddr).IP.String()
}
