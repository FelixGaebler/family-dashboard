package main

import (
	"embed"
	"encoding/json"
	"flag"
	"io"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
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
	var calURLs []string
	for _, u := range strings.Split(os.Getenv("CALENDAR_URLS"), ",") {
		if u = strings.TrimSpace(u); u != "" {
			calURLs = append(calURLs, u)
		}
	}
	weather := &cached{ttl: 15 * time.Minute, load: func() (any, error) {
		return fetchWeather(client, os.Getenv("WEATHER_LAT"), os.Getenv("WEATHER_LON"))
	}}
	calendar := &cached{ttl: 5 * time.Minute, load: func() (any, error) {
		return fetchCalendars(client, calURLs, loc)
	}}
	hub := &hub{subs: map[chan string]bool{}}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, "ok") })
	mux.HandleFunc("GET /api/version", func(w http.ResponseWriter, r *http.Request) { reply(w, map[string]string{"version": version}, nil) })
	mux.HandleFunc("GET /api/weather", weather.serve)
	mux.HandleFunc("GET /api/calendar", calendar.serve)
	mux.HandleFunc("GET /api/lists", func(w http.ResponseWriter, r *http.Request) {
		l, err := readLists(db)
		reply(w, l, err)
	})
	mux.HandleFunc("POST /api/lists/{list}", func(w http.ResponseWriter, r *http.Request) {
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
	})
	mux.HandleFunc("POST /api/lists/{list}/{id}/toggle", func(w http.ResponseWriter, r *http.Request) {
		mutate(w, hub, toggleItem(db, r.PathValue("list"), r.PathValue("id")))
	})
	mux.HandleFunc("POST /api/lists/{list}/clear-done", func(w http.ResponseWriter, r *http.Request) {
		mutate(w, hub, clearDone(db, r.PathValue("list")))
	})
	mux.HandleFunc("GET /api/stream", hub.serve)

	if *devProxy != "" {
		target, err := url.Parse(*devProxy)
		if err != nil {
			fatal("dev-proxy", err)
		}
		mux.Handle("/", httputil.NewSingleHostReverseProxy(target))
	} else {
		static, _ := fs.Sub(webFS, "web")
		mux.Handle("/", http.FileServerFS(static))
	}

	slog.Info("listening", "addr", *addr, "version", version)
	srv := &http.Server{Addr: *addr, Handler: guard(mux), ReadHeaderTimeout: 10 * time.Second}
	fatal("server", srv.ListenAndServe())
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

func (c *cached) serve(w http.ResponseWriter, r *http.Request) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.val == nil || time.Since(c.at) > c.ttl {
		v, err := c.load()
		if err == nil {
			c.val, c.at = v, time.Now()
		} else if c.val == nil {
			reply(w, nil, err)
			return
		} else {
			slog.Warn("serving stale data", "err", err)
		}
	}
	reply(w, c.val, nil)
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
