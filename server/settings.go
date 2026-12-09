package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

type Theme struct {
	Mode     string `json:"mode"` // light | dark | schedule
	DarkFrom string `json:"darkFrom"`
	DarkTo   string `json:"darkTo"`
}

type Settings struct {
	CalendarURLs []string `json:"calendarUrls"`
	Theme        Theme    `json:"theme"`
}

var hhmm = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)

// normalize validates input from the admin UI (trust boundary) and canonicalizes it.
func (s *Settings) normalize() error {
	if len(s.CalendarURLs) > 10 {
		return errors.New("max 10 calendars")
	}
	urls := []string{}
	for _, u := range s.CalendarURLs {
		u = strings.TrimSpace(u)
		if u == "" {
			continue
		}
		if strings.HasPrefix(strings.ToLower(u), "webcal://") {
			u = "https://" + u[len("webcal://"):]
		}
		p, err := url.Parse(u)
		if err != nil || (p.Scheme != "https" && p.Scheme != "http") || p.Host == "" || len(u) > 2048 {
			return errors.New("invalid calendar url")
		}
		urls = append(urls, u)
	}
	s.CalendarURLs = urls
	switch s.Theme.Mode {
	case "light", "dark":
	case "schedule":
		if !hhmm.MatchString(s.Theme.DarkFrom) || !hhmm.MatchString(s.Theme.DarkTo) {
			return errors.New("invalid schedule time")
		}
	default:
		return errors.New("invalid theme mode")
	}
	return nil
}

// isDark: in schedule mode dark between DarkFrom and DarkTo, which may span midnight (20:00-07:00).
func (t Theme) isDark(now time.Time) bool {
	switch t.Mode {
	case "dark":
		return true
	case "light":
		return false
	}
	cur := now.Format("15:04")
	if t.DarkFrom <= t.DarkTo {
		return cur >= t.DarkFrom && cur < t.DarkTo
	}
	return cur >= t.DarkFrom || cur < t.DarkTo
}

type settingsStore struct {
	mu sync.Mutex
	db *sql.DB
	s  Settings
}

func loadSettings(db *sql.DB) (*settingsStore, error) {
	st := &settingsStore{db: db, s: Settings{CalendarURLs: []string{}, Theme: Theme{"schedule", "20:00", "07:00"}}}
	var raw string
	err := db.QueryRow(`SELECT value FROM settings WHERE key = 'settings'`).Scan(&raw)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		// first start: take calendars from the environment (pre-admin-UI config), if any
		st.s.CalendarURLs = strings.Split(os.Getenv("CALENDAR_URLS"), ",")
		return st, st.s.normalize()
	case err != nil:
		return nil, err
	}
	return st, json.Unmarshal([]byte(raw), &st.s)
}

func (st *settingsStore) get() Settings {
	st.mu.Lock()
	defer st.mu.Unlock()
	s := st.s
	s.CalendarURLs = append([]string{}, s.CalendarURLs...)
	return s
}

func (st *settingsStore) set(s Settings) error {
	if err := s.normalize(); err != nil {
		return err
	}
	raw, _ := json.Marshal(s)
	st.mu.Lock()
	defer st.mu.Unlock()
	if _, err := st.db.Exec(`INSERT INTO settings (key, value) VALUES ('settings', ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`, string(raw)); err != nil {
		return err
	}
	st.s = s
	return nil
}
