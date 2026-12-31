package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPortable(t *testing.T) {
	html := page()
	for _, part := range []string{"data:font/woff2;base64,", "SIL OPEN FONT LICENSE", "connect-src 'none'", "const Desk", "const ledgerArt", "function proposal("} {
		if !strings.Contains(html, part) {
			t.Errorf("missing %s", part)
		}
	}
	for _, part := range []string{"/*model*/", "/*styles*/", "/*app*/", "/*art*/", "<script src=", "url(sans.woff2)"} {
		if strings.Contains(html, part) {
			t.Errorf("not packaged: %s", part)
		}
	}
}
func TestServer(t *testing.T) {
	h := handler(page())
	for _, c := range []struct {
		verb, path string
		status     int
	}{{"GET", "/", 200}, {"POST", "/", 405}, {"GET", "/web/app.js", 404}, {"GET", "/deals", 404}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(c.verb, c.path, nil))
		if w.Code != c.status {
			t.Errorf("%s %s: %d", c.verb, c.path, w.Code)
		}
		if w.Code == http.StatusOK && w.Header().Get("X-Frame-Options") != "DENY" {
			t.Error("missing frame protection")
		}
	}
}
