package main

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// Phone admin endpoints (paired phones only) and background housekeeping.

func (a *app) adminRoutes(mux *http.ServeMux) {
	db, hub := a.db, a.hub

	mux.HandleFunc("POST /api/lists/{list}/{id}/text", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Text string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body); err != nil {
			http.Error(w, "bad json", http.StatusBadRequest)
			return
		}
		text := strings.TrimSpace(body.Text)
		if !lists[r.PathValue("list")] || text == "" || utf8.RuneCountInString(text) > 200 {
			http.Error(w, "invalid", http.StatusBadRequest)
			return
		}
		_, err := db.Exec(`UPDATE items SET text = ? WHERE list = ? AND id = ?`, text, r.PathValue("list"), r.PathValue("id"))
		mutate(w, hub, err)
	}))

	// Per-calendar status (fresh load if needed), same order as the configured URLs.
	mux.HandleFunc("GET /api/admin/calendars", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		a.calendar.get()
		a.calMu.Lock()
		st := append([]CalStatus{}, a.calStatus...)
		a.calMu.Unlock()
		reply(w, st, nil)
	}))

	// Paired phones: list and remove. The id is a prefix of the token hash (never the token).
	mux.HandleFunc("GET /api/admin/devices", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		mine := ""
		if c, err := r.Cookie(cookieName); err == nil {
			mine = hashToken(c.Value)[:12]
		}
		rows, err := db.Query(`SELECT substr(hash, 1, 12), user_agent, created FROM sessions ORDER BY created`)
		if err != nil {
			reply(w, nil, err)
			return
		}
		defer rows.Close()
		type device struct {
			ID        string `json:"id"`
			UserAgent string `json:"userAgent"`
			Created   int64  `json:"created"`
			Current   bool   `json:"current"`
		}
		out := []device{}
		for rows.Next() {
			var d device
			if err := rows.Scan(&d.ID, &d.UserAgent, &d.Created); err != nil {
				reply(w, nil, err)
				return
			}
			d.Current = d.ID == mine
			out = append(out, d)
		}
		reply(w, out, rows.Err())
	}))
	mux.HandleFunc("POST /api/admin/devices/{id}/delete", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if len(id) != 12 {
			http.Error(w, "invalid", http.StatusBadRequest)
			return
		}
		_, err := db.Exec(`DELETE FROM sessions WHERE substr(hash, 1, 12) = ?`, id)
		hub.publish("paired") // display refreshes its "paired" count (QR shows again when none is left)
		reply(w, map[string]bool{"ok": err == nil}, err)
	}))

	// Factory reset: lists, settings and all pairings. Requires the typed confirmation word.
	mux.HandleFunc("POST /api/admin/reset", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Confirm string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 256)).Decode(&body); err != nil || body.Confirm != "ZURÜCKSETZEN" {
			http.Error(w, "confirmation missing", http.StatusBadRequest)
			return
		}
		if _, err := db.Exec(`DELETE FROM items; DELETE FROM settings; DELETE FROM sessions`); err != nil {
			reply(w, nil, err)
			return
		}
		st, err := loadSettings(db)
		if err != nil {
			reply(w, nil, err)
			return
		}
		a.settings.mu.Lock()
		a.settings.s = st.s
		a.settings.mu.Unlock()
		a.calendar.reset()
		for _, t := range []string{"lists", "settings", "paired"} {
			hub.publish(t)
		}
		reply(w, map[string]bool{"ok": true}, nil)
	}))

	// Updates: status written by the root updater; a request file makes systemd start it (daydock-update-request.path).
	mux.HandleFunc("GET /api/admin/update", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		st := map[string]any{"version": version}
		if b, err := os.ReadFile(env("UPDATE_STATUS", "/var/lib/daydock-update/status.json")); err == nil {
			var last map[string]any
			if json.Unmarshal(b, &last) == nil {
				st["last"] = last
			}
		}
		_, err := os.Stat(filepath.Join(a.dataDir, "update-request"))
		st["pending"] = err == nil
		reply(w, st, nil)
	}))
	mux.HandleFunc("POST /api/admin/update", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		err := os.WriteFile(filepath.Join(a.dataDir, "update-request"), []byte(time.Now().Format(time.RFC3339)), 0o644)
		reply(w, map[string]bool{"ok": err == nil}, err)
	}))
}

// housekeeping: once a minute dim the backlight at night; at 03:00 clear ticked-off items (display stays tidy).
func (a *app) housekeeping(ctx context.Context, backlightDir string) {
	lastDark := -1
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		now := time.Now().In(a.loc)
		dark := a.settings.get().Theme.isDark(now)
		if d := map[bool]int{false: 0, true: 1}[dark]; d != lastDark {
			if err := setBacklight(backlightDir, dark); err != nil {
				slog.Debug("backlight", "err", err) // no backlight on dev machines
			}
			lastDark = d
		}
		if now.Hour() == 3 && now.Minute() == 0 {
			for l := range lists {
				clearDone(a.db, l)
			}
			a.hub.publish("lists")
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

const nightBrightness = 0.2 // share of max brightness in dark mode

func setBacklight(dir string, dark bool) error {
	b, err := os.ReadFile(filepath.Join(dir, "max_brightness"))
	if err != nil {
		return err
	}
	max, err := strconv.Atoi(strings.TrimSpace(string(b)))
	if err != nil {
		return err
	}
	level := max
	if dark {
		level = int(float64(max) * nightBrightness)
	}
	return os.WriteFile(filepath.Join(dir, "brightness"), []byte(strconv.Itoa(level)), 0o644)
}
