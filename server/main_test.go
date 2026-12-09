package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGuard(t *testing.T) {
	h := guard(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	cases := []struct {
		method, host, origin, ctype string
		want                        int
	}{
		{"GET", "daydock.local:8080", "", "", 200},
		{"GET", "192.168.1.5:8080", "", "", 200},
		{"GET", "evil.example:8080", "", "", 403}, // DNS rebinding
		{"POST", "daydock.local:8080", "http://daydock.local:8080", "application/json", 200},
		{"POST", "daydock.local:8080", "http://evil.example", "application/json", 403},
		{"POST", "daydock.local:8080", "", "application/x-www-form-urlencoded", 415},
	}
	for _, c := range cases {
		r := httptest.NewRequest(c.method, "/api/lists/todos", strings.NewReader("{}"))
		r.Host = c.host
		if c.origin != "" {
			r.Header.Set("Origin", c.origin)
		}
		if c.ctype != "" {
			r.Header.Set("Content-Type", c.ctype)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.want {
			t.Errorf("%s %s origin=%q: got %d, want %d", c.method, c.host, c.origin, w.Code, c.want)
		}
	}
}
