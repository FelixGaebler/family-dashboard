package main

import (
	"context"
	"database/sql"
	"embed"
	"encoding/json"
	"flag"
	"io"
	"io/fs"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"rsc.io/qr"
)

//go:embed all:web
var webFS embed.FS

// version is set at build time (-ldflags "-X main.version=X.Y"); shown in the admin UI and used by the updater.
var version = "dev"

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func main() {
	addr := flag.String("addr", env("ADDR", ":8080"), "listen address")
	dataDir := flag.String("data", env("DATA_DIR", "data"), "data directory (SQLite)")
	devProxy := flag.String("dev-proxy", "", "proxy non-API requests to this URL (Next dev server)")
	flag.Parse()

	loc, err := time.LoadLocation(env("TZ_NAME", "Europe/Berlin"))
	if err != nil {
		fatal("timezone", err)
	}
	if err := os.MkdirAll(*dataDir, 0o700); err != nil {
		fatal("data dir", err)
	}
	db, err := openDB(filepath.Join(*dataDir, "daydock.db"))
	if err != nil {
		fatal("db", err)
	}

	client := &http.Client{Timeout: 15 * time.Second}
	settings, err := loadSettings(db)
	if err != nil {
		fatal("settings", err)
	}
	a := &app{db: db, settings: settings, loc: loc, hub: &hub{subs: map[chan string]bool{}}, pair: &pairing{}, dataDir: *dataDir}
	a.weather = &cached{ttl: 15 * time.Minute, load: func() (any, error) {
		return fetchWeather(client, os.Getenv("WEATHER_LAT"), os.Getenv("WEATHER_LON"))
	}}
	a.calendar = &cached{ttl: 5 * time.Minute, load: func() (any, error) {
		events, st, err := fetchCalendars(client, a.settings.get().CalendarURLs, loc)
		a.calMu.Lock()
		a.calStatus = st
		a.calMu.Unlock()
		return events, err
	}}
	mux := a.routes()
	go a.housekeeping(context.Background(), env("BACKLIGHT_DIR", "/sys/class/backlight/backlight"))

	if *devProxy != "" {
		target, err := url.Parse(*devProxy)
		if err != nil {
			fatal("dev-proxy", err)
		}
		mux.Handle("/", httputil.NewSingleHostReverseProxy(target))
	} else {
		mime.AddExtensionType(".webmanifest", "application/manifest+json")
		static, _ := fs.Sub(webFS, "web")
		mux.Handle("/", http.FileServerFS(static))
	}

	slog.Info("listening", "addr", *addr, "version", version)
	srv := &http.Server{Addr: *addr, Handler: guard(mux), ReadHeaderTimeout: 10 * time.Second}
	fatal("server", srv.ListenAndServe())
}

type app struct {
	db                *sql.DB
	settings          *settingsStore
	loc               *time.Location
	hub               *hub
	pair              *pairing
	weather, calendar *cached

	calMu     sync.Mutex
	calStatus []CalStatus
	dataDir   string

	// preview: a date the display pretends it is (seasonal decoration test from /test/ on the phone), in memory only
	previewMu    sync.Mutex
	preview      string
	previewUntil time.Time
}

const previewTTL = 10 * time.Minute // a forgotten test must not leave the display in New Year's Eve mode

func (a *app) previewDate() string {
	a.previewMu.Lock()
	defer a.previewMu.Unlock()
	if time.Now().After(a.previewUntil) {
		a.preview = ""
	}
	return a.preview
}

func (a *app) paired(r *http.Request) bool        { return validSession(a.db, r) }
func (a *app) pairedOrKiosk(r *http.Request) bool { return isKiosk(r) || validSession(a.db, r) }

// routes: reading is open in the LAN; the display (kiosk) may only tick items off; everything else needs a paired phone.
func (a *app) routes() *http.ServeMux {
	db, hub := a.db, a.hub
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, "ok") })
	mux.HandleFunc("GET /api/version", func(w http.ResponseWriter, r *http.Request) { reply(w, map[string]string{"version": version}, nil) })
	mux.HandleFunc("GET /api/weather", a.weather.serve)
	mux.HandleFunc("GET /api/calendar", a.calendar.serve)
	mux.HandleFunc("GET /api/lists", func(w http.ResponseWriter, r *http.Request) {
		l, err := readLists(db)
		reply(w, l, err)
	})
	mux.HandleFunc("POST /api/lists/{list}", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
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
		mutate(w, hub, addItem(db, r.PathValue("list"), text))
	}))
	mux.HandleFunc("POST /api/lists/{list}/{id}/toggle", only(a.pairedOrKiosk, func(w http.ResponseWriter, r *http.Request) {
		mutate(w, hub, toggleItem(db, r.PathValue("list"), r.PathValue("id")))
	}))
	mux.HandleFunc("POST /api/lists/{list}/{id}/delete", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		mutate(w, hub, deleteItem(db, r.PathValue("list"), r.PathValue("id")))
	}))
	mux.HandleFunc("POST /api/lists/{list}/clear-done", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		mutate(w, hub, clearDone(db, r.PathValue("list")))
	}))
	mux.HandleFunc("GET /api/stream", hub.serve)

	// Display theme: public, without calendar URLs (those contain secret tokens).
	mux.HandleFunc("GET /api/settings", func(w http.ResponseWriter, r *http.Request) {
		st := a.settings.get()
		reply(w, map[string]any{"theme": st.Theme, "dark": st.Theme.isDark(time.Now().In(a.loc)), "previewDate": a.previewDate(), "calendars": len(st.CalendarURLs)}, nil)
	})
	mux.HandleFunc("GET /api/admin/settings", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		reply(w, a.settings.get(), nil)
	}))
	mux.HandleFunc("PUT /api/admin/settings", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		var s Settings
		if err := json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&s); err != nil {
			http.Error(w, "bad json", http.StatusBadRequest)
			return
		}
		if err := a.settings.set(s); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		a.calendar.reset()
		hub.publish("settings")
		reply(w, a.settings.get(), nil)
	}))

	mux.HandleFunc("PUT /api/admin/preview", only(a.paired, func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Date string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 256)).Decode(&body); err != nil {
			http.Error(w, "bad json", http.StatusBadRequest)
			return
		}
		if body.Date != "" {
			if _, err := time.Parse("2006-01-02", body.Date); err != nil {
				http.Error(w, "date must be YYYY-MM-DD", http.StatusBadRequest)
				return
			}
		}
		a.previewMu.Lock()
		a.preview, a.previewUntil = body.Date, time.Now().Add(previewTTL)
		a.previewMu.Unlock()
		hub.publish("settings")
		reply(w, map[string]any{"previewDate": body.Date, "until": time.Now().Add(previewTTL)}, nil)
	}))

	// Wi-Fi setup: only on the device itself (physical access = may change the network, like on a router).
	mux.HandleFunc("GET /api/wifi", only(isKiosk, func(w http.ResponseWriter, r *http.Request) {
		st, err := wifiStatus(r.Context())
		if err != nil {
			slog.Warn("wifi scan failed", "err", err)
		}
		reply(w, st, nil) // partial status (connectivity) is still useful when the scan fails
	}))
	mux.HandleFunc("POST /api/wifi/connect", only(isKiosk, func(w http.ResponseWriter, r *http.Request) {
		var body struct{ SSID, Password string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&body); err != nil || !validWifiInput(body.SSID, body.Password) {
			http.Error(w, "invalid", http.StatusBadRequest)
			return
		}
		err := connectWifi(r.Context(), body.SSID, body.Password)
		code := map[error]string{nil: "ok", errWrongPassword: "wrong_password", errNotFound: "not_found"}[err]
		if code == "" {
			slog.Error("wifi connect failed", "err", err) // never log the password
			code = "failed"
		}
		reply(w, map[string]string{"result": code}, nil)
	}))

	// Pairing: code + QR only for the display itself.
	mux.HandleFunc("GET /api/pairing", only(isKiosk, func(w http.ResponseWriter, r *http.Request) {
		code, exp := a.pair.current(time.Now())
		reply(w, map[string]any{"url": a.pairURL(r, code), "expires": exp, "paired": countSessions(db)}, nil)
	}))
	// QR as a module matrix: the display draws it in its own theme colours on a transparent background.
	mux.HandleFunc("GET /api/pairing/qr", only(isKiosk, func(w http.ResponseWriter, r *http.Request) {
		code, _ := a.pair.current(time.Now())
		c, err := qr.Encode(a.pairURL(r, code), qr.M)
		if err != nil {
			reply(w, nil, err)
			return
		}
		rows := make([]string, c.Size)
		for y := range rows {
			b := make([]byte, c.Size)
			for x := range b {
				b[x] = '0'
				if c.Black(x, y) {
					b[x] = '1'
				}
			}
			rows[y] = string(b)
		}
		w.Header().Set("Cache-Control", "no-store")
		reply(w, map[string]any{"rows": rows}, nil)
	}))
	mux.HandleFunc("POST /api/pair", func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Code string }
		if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&body); err != nil || !a.pair.redeem(body.Code, time.Now()) {
			http.Error(w, "invalid or expired code", http.StatusForbidden)
			return
		}
		token, err := newSession(db, r.UserAgent())
		if err != nil {
			reply(w, nil, err)
			return
		}
		// Secure would be right but we serve plain HTTP in the LAN (see docs/security.md); SameSite=Strict + Origin check cover CSRF.
		http.SetCookie(w, &http.Cookie{Name: cookieName, Value: token, Path: "/", HttpOnly: true,
			SameSite: http.SameSiteStrictMode, MaxAge: 400 * 24 * 3600})
		hub.publish("paired")
		reply(w, map[string]bool{"ok": true}, nil)
	})
	a.adminRoutes(mux)
	mux.HandleFunc("GET /api/me", func(w http.ResponseWriter, r *http.Request) {
		reply(w, map[string]bool{"paired": a.paired(r)}, nil)
	})
	return mux
}

// pairURL uses the LAN IP: Android often cannot resolve .local names.
func (a *app) pairURL(r *http.Request, code string) string {
	_, port, err := net.SplitHostPort(r.Host)
	if err != nil {
		port = "8080"
	}
	return "http://" + net.JoinHostPort(lanIP(), port) + "/pair/?code=" + code
}

func fatal(what string, err error) {
	slog.Error(what, "err", err)
	os.Exit(1)
}

func reply(w http.ResponseWriter, v any, err error) {
	if err != nil {
		slog.Error("request failed", "err", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func mutate(w http.ResponseWriter, h *hub, err error) {
	if err == nil {
		h.publish("lists")
	}
	reply(w, map[string]bool{"ok": err == nil}, err)
}

// guard blocks DNS rebinding (unknown Host names) and cross-site writes (CSRF).
// shortcut: no auth on writes yet, anyone in the LAN can edit lists; QR pairing (phase 3) adds it.
func guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !allowedHost(r.Host) {
			http.Error(w, "forbidden host", http.StatusForbidden)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			if o := r.Header.Get("Origin"); o != "" {
				if u, err := url.Parse(o); err != nil || u.Host != r.Host {
					http.Error(w, "forbidden origin", http.StatusForbidden)
					return
				}
			}
			// Forces a CORS preflight for any cross-origin form/fetch that slipped past the Origin check.
			if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
				http.Error(w, "json only", http.StatusUnsupportedMediaType)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// IP literals cannot be rebound; names must be our own.
func allowedHost(hostport string) bool {
	host, _, err := net.SplitHostPort(hostport)
	if err != nil {
		host = hostport
	}
	host = strings.TrimSuffix(strings.ToLower(host), ".")
	if net.ParseIP(strings.Trim(host, "[]")) != nil {
		return true
	}
	switch host {
	case "localhost", "daydock", "daydock.local":
		return true
	}
	return false
}

// cached serves the last good value; on upstream failure it keeps serving stale data (offline mode).
type cached struct {
	mu   sync.Mutex
	ttl  time.Duration
	load func() (any, error)
	val  any
	at   time.Time
}

func (c *cached) reset() {
	c.mu.Lock()
	c.val = nil
	c.mu.Unlock()
}

// get returns the cached value (refreshing it when older than ttl) and its age; stale data beats no data.
func (c *cached) get() (any, time.Duration, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.val == nil || time.Since(c.at) > c.ttl {
		v, err := c.load()
		if err == nil {
			c.val, c.at = v, time.Now()
		} else if c.val == nil {
			return nil, 0, err
		} else {
			slog.Warn("serving stale data", "err", err)
		}
	}
	return c.val, time.Since(c.at), nil
}

func (c *cached) serve(w http.ResponseWriter, r *http.Request) {
	v, age, err := c.get()
	// the display shows "Stand hh:mm" when data is old (no internet)
	w.Header().Set("X-Data-Age", strconv.Itoa(int(age.Seconds())))
	reply(w, v, err)
}

type hub struct {
	mu   sync.Mutex
	subs map[chan string]bool
}

func (h *hub) publish(topic string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for ch := range h.subs {
		select {
		case ch <- topic:
		default: // slow client, drop; it refetches on the next event anyway
		}
	}
}

func (h *hub) serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	ch := make(chan string, 8)
	h.mu.Lock()
	h.subs[ch] = true
	h.mu.Unlock()
	defer func() {
		h.mu.Lock()
		delete(h.subs, ch)
		h.mu.Unlock()
	}()
	rc := http.NewResponseController(w)
	ping := time.NewTicker(30 * time.Second)
	defer ping.Stop()
	io.WriteString(w, ": hello\n\n")
	rc.Flush()
	for {
		select {
		case <-r.Context().Done():
			return
		case t := <-ch:
			io.WriteString(w, "data: "+t+"\n\n")
		case <-ping.C:
			io.WriteString(w, ": ping\n\n")
		}
		if rc.Flush() != nil {
			return
		}
	}
}
