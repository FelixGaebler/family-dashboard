package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func cookieFor(token string) *http.Cookie { return &http.Cookie{Name: cookieName, Value: token} }

func httpReqWithCookie(token string) *http.Request {
	r := httptest.NewRequest("GET", "/", nil)
	r.AddCookie(cookieFor(token))
	return r
}

func TestAdminFeatures(t *testing.T) {
	a := testApp(t)
	h := a.routes()
	var p struct{ URL string }
	json.Unmarshal(do(t, h, "GET", "/api/pairing", kiosk, "").Body.Bytes(), &p)
	w := do(t, h, "POST", "/api/pair", phone, `{"code":"`+p.URL[strings.Index(p.URL, "code=")+5:]+`"}`)
	cookie := w.Result().Cookies()[0]

	// edit an item
	do(t, h, "POST", "/api/lists/shopping", phone, `{"text":"Tets"}`, cookie)
	var l map[string][]Item
	json.Unmarshal(do(t, h, "GET", "/api/lists", phone, "").Body.Bytes(), &l)
	id := l["shopping"][0].ID
	if c := do(t, h, "POST", "/api/lists/shopping/"+id+"/text", kiosk, `{"text":"Test"}`).Code; c != 401 {
		t.Errorf("kiosk may not edit: %d", c)
	}
	if c := do(t, h, "POST", "/api/lists/shopping/"+id+"/text", phone, `{"text":"Test"}`, cookie).Code; c != 200 {
		t.Fatalf("edit: %d", c)
	}
	json.Unmarshal(do(t, h, "GET", "/api/lists", phone, "").Body.Bytes(), &l)
	if l["shopping"][0].Text != "Test" {
		t.Errorf("edit not saved: %+v", l)
	}

	// devices: own session listed and marked current
	var devs []struct {
		ID      string
		Current bool
	}
	json.Unmarshal(do(t, h, "GET", "/api/admin/devices", phone, "", cookie).Body.Bytes(), &devs)
	if len(devs) != 1 || !devs[0].Current || len(devs[0].ID) != 12 {
		t.Fatalf("devices: %+v", devs)
	}

	// update request file + status
	do(t, h, "POST", "/api/admin/update", phone, "{}", cookie)
	if _, err := os.Stat(filepath.Join(a.dataDir, "update-request")); err != nil {
		t.Error("update request file missing")
	}
	if !strings.Contains(do(t, h, "GET", "/api/admin/update", phone, "", cookie).Body.String(), `"pending":true`) {
		t.Error("update not pending")
	}

	// public settings expose the calendar count, cached data its age
	if !strings.Contains(do(t, h, "GET", "/api/settings", kiosk, "").Body.String(), `"calendars":0`) {
		t.Error("calendar count missing")
	}
	if do(t, h, "GET", "/api/weather", kiosk, "").Header().Get("X-Data-Age") == "" {
		t.Error("X-Data-Age missing")
	}

	// factory reset needs the confirmation word, then everything is gone incl. this session
	if c := do(t, h, "POST", "/api/admin/reset", phone, `{"confirm":"ja"}`, cookie).Code; c != 400 {
		t.Errorf("reset without confirmation: %d", c)
	}
	if c := do(t, h, "POST", "/api/admin/reset", phone, `{"confirm":"ZURÜCKSETZEN"}`, cookie).Code; c != 200 {
		t.Fatalf("reset: %d", c)
	}
	json.Unmarshal(do(t, h, "GET", "/api/lists", phone, "").Body.Bytes(), &l)
	if len(l["shopping"]) != 0 || validSession(a.db, httpReqWithCookie(cookie.Value)) {
		t.Error("reset left data or session behind")
	}
}

func TestDeviceDelete(t *testing.T) {
	a := testApp(t)
	h := a.routes()
	tok, _ := newSession(a.db, "phone A")
	other, _ := newSession(a.db, "phone B")
	c := cookieFor(tok)
	if code := do(t, h, "POST", "/api/admin/devices/"+hashToken(other)[:12]+"/delete", phone, "", c).Code; code != 200 {
		t.Fatalf("delete: %d", code)
	}
	if validSession(a.db, httpReqWithCookie(other)) || !validSession(a.db, httpReqWithCookie(tok)) {
		t.Error("wrong session removed")
	}
}

func TestSetBacklight(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "max_brightness"), []byte("254\n"), 0o644)
	for dark, want := range map[bool]string{false: "254", true: "50"} {
		if err := setBacklight(dir, dark); err != nil {
			t.Fatal(err)
		}
		if b, _ := os.ReadFile(filepath.Join(dir, "brightness")); string(b) != want {
			t.Errorf("dark=%v: brightness %q, want %s", dark, b, want)
		}
	}
}
