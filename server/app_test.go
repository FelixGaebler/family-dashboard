package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestThemeIsDark(t *testing.T) {
	at := func(hm string) time.Time { tm, _ := time.Parse("15:04", hm); return tm }
	night := Theme{"schedule", "20:00", "07:00"}
	day := Theme{"schedule", "09:00", "17:00"}
	cases := []struct {
		th   Theme
		now  string
		want bool
	}{
		{night, "19:59", false}, {night, "20:00", true}, {night, "23:30", true}, {night, "06:59", true}, {night, "07:00", false},
		{day, "08:59", false}, {day, "12:00", true}, {day, "17:00", false},
		{Theme{Mode: "dark"}, "12:00", true}, {Theme{Mode: "light"}, "23:00", false},
	}
	for _, c := range cases {
		if got := c.th.isDark(at(c.now)); got != c.want {
			t.Errorf("%+v at %s: got %v want %v", c.th, c.now, got, c.want)
		}
	}
}

func TestSettingsNormalize(t *testing.T) {
	s := Settings{CalendarURLs: []string{" webcal://cal.example/a.ics ", "", "https://x.example/b.ics"}, Theme: Theme{"schedule", "21:30", "06:00"}}
	if err := s.normalize(); err != nil || len(s.CalendarURLs) != 2 || s.CalendarURLs[0] != "https://cal.example/a.ics" {
		t.Fatalf("normalize: %v %v", err, s.CalendarURLs)
	}
	bad := []Settings{
		{CalendarURLs: []string{"ftp://x/y"}, Theme: Theme{Mode: "light"}},
		{CalendarURLs: []string{"javascript:alert(1)"}, Theme: Theme{Mode: "light"}},
		{Theme: Theme{"schedule", "25:00", "07:00"}},
		{Theme: Theme{Mode: "purple"}},
	}
	for _, b := range bad {
		if b.normalize() == nil {
			t.Errorf("accepted %+v", b)
		}
	}
}

func testApp(t *testing.T) *app {
	db, err := openDB(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	st, err := loadSettings(db)
	if err != nil {
		t.Fatal(err)
	}
	noop := func() (any, error) { return []int{}, nil }
	return &app{db: db, settings: st, loc: time.UTC, hub: &hub{subs: map[chan string]bool{}}, pair: &pairing{}, dataDir: t.TempDir(),
		weather: &cached{ttl: time.Hour, load: noop}, calendar: &cached{ttl: time.Hour, load: noop}}
}

const kiosk, phone = "127.0.0.1:40000", "192.168.1.20:50000"

func do(t *testing.T, h http.Handler, method, path, from, body string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r.RemoteAddr, r.Host = from, "daydock.local:8080"
	r.Header.Set("Content-Type", "application/json")
	for _, c := range cookies {
		r.AddCookie(c)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestPairingFlow(t *testing.T) {
	a := testApp(t)
	h := a.routes()
	expect := func(w *httptest.ResponseRecorder, code int, what string) {
		t.Helper()
		if w.Code != code {
			t.Fatalf("%s: got %d want %d (%s)", what, w.Code, code, w.Body.String())
		}
	}
	expect(do(t, h, "POST", "/api/lists/todos", phone, `{"text":"x"}`), 401, "unpaired phone adds")
	expect(do(t, h, "GET", "/api/pairing", phone, ""), 401, "phone reads pairing code")
	expect(do(t, h, "GET", "/api/pairing/qr", kiosk, ""), 200, "kiosk QR")
	expect(do(t, h, "GET", "/api/pairing/qr", phone, ""), 401, "phone QR")

	var p struct{ URL string }
	json.Unmarshal(do(t, h, "GET", "/api/pairing", kiosk, "").Body.Bytes(), &p)
	code := p.URL[strings.Index(p.URL, "code=")+5:]
	if len(code) != 8 || !strings.Contains(p.URL, ":8080/pair/?code=") {
		t.Fatalf("pair url %q", p.URL)
	}
	expect(do(t, h, "POST", "/api/pair", phone, `{"code":"WRONG123"}`), 403, "wrong code")
	w := do(t, h, "POST", "/api/pair", phone, `{"code":"`+strings.ToLower(code)+`"}`)
	expect(w, 200, "correct code (case-insensitive)")
	cookie := w.Result().Cookies()[0]
	if !cookie.HttpOnly || cookie.SameSite != http.SameSiteStrictMode {
		t.Fatalf("cookie flags %+v", cookie)
	}
	expect(do(t, h, "POST", "/api/pair", phone, `{"code":"`+code+`"}`), 403, "code reused")

	expect(do(t, h, "POST", "/api/lists/todos", phone, `{"text":"Milch"}`, cookie), 200, "paired phone adds")
	var l map[string][]Item
	json.Unmarshal(do(t, h, "GET", "/api/lists", phone, "").Body.Bytes(), &l)
	if len(l["todos"]) != 1 {
		t.Fatalf("lists %v", l)
	}
	id := l["todos"][0].ID
	expect(do(t, h, "POST", "/api/lists/todos/"+id+"/toggle", kiosk, ""), 200, "kiosk toggles")
	expect(do(t, h, "POST", "/api/lists/todos", kiosk, `{"text":"y"}`), 401, "kiosk adds")
	expect(do(t, h, "POST", "/api/lists/todos/"+id+"/delete", kiosk, ""), 401, "kiosk deletes")
	expect(do(t, h, "POST", "/api/lists/todos/"+id+"/toggle", phone, ""), 401, "unpaired phone toggles")
	expect(do(t, h, "POST", "/api/lists/todos/"+id+"/delete", phone, "", cookie), 200, "paired phone deletes")

	settings := `{"calendarUrls":["https://cal.example/secret-token.ics"],"theme":{"mode":"dark"}}`
	expect(do(t, h, "PUT", "/api/admin/settings", phone, settings), 401, "unpaired settings")
	expect(do(t, h, "PUT", "/api/admin/settings", phone, `{"theme":{"mode":"neon"}}`, cookie), 400, "invalid settings")
	expect(do(t, h, "PUT", "/api/admin/settings", phone, settings, cookie), 200, "paired settings")
	pub := do(t, h, "GET", "/api/settings", phone, "").Body.String()
	if strings.Contains(pub, "secret-token") || !strings.Contains(pub, `"dark":true`) {
		t.Fatalf("public settings leak or wrong: %s", pub)
	}
	if !strings.Contains(do(t, h, "GET", "/api/admin/settings", phone, "", cookie).Body.String(), "secret-token") {
		t.Fatal("admin settings missing calendar url")
	}

	expect(do(t, h, "PUT", "/api/admin/preview", phone, `{"date":"2026-12-24"}`), 401, "unpaired preview")
	expect(do(t, h, "PUT", "/api/admin/preview", phone, `{"date":"24.12.2026"}`, cookie), 400, "bad preview date")
	expect(do(t, h, "PUT", "/api/admin/preview", phone, `{"date":"2026-12-24"}`, cookie), 200, "set preview")
	if !strings.Contains(do(t, h, "GET", "/api/settings", kiosk, "").Body.String(), `"previewDate":"2026-12-24"`) {
		t.Fatal("display does not see preview date")
	}
	a.previewUntil = time.Now().Add(-time.Second)
	if strings.Contains(do(t, h, "GET", "/api/settings", kiosk, "").Body.String(), "2026-12-24") {
		t.Fatal("preview date did not expire")
	}
}

func TestPairingBurnsAfterFails(t *testing.T) {
	p := &pairing{}
	now := time.Now()
	code, _ := p.current(now)
	for i := 0; i < pairMaxFails; i++ {
		p.redeem("ZZZZZZZZ", now)
	}
	if p.redeem(code, now) {
		t.Fatal("code still valid after max failures")
	}
	if c2, _ := p.current(now); c2 == code {
		t.Fatal("no new code issued")
	}
	c3, _ := p.current(now)
	if p.redeem(c3, now.Add(pairTTL)) {
		t.Fatal("expired code accepted")
	}
}
