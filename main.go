// Counter serves one self-contained page. No deal data goes to the server.
package main

import (
	"embed"
	"encoding/base64"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

//go:embed web/*
var assets embed.FS

func page() string {
	read := func(name string) []byte {
		data, err := assets.ReadFile("web/" + name)
		if err != nil {
			panic(err)
		}
		return data
	}
	html := string(read("index.html"))
	html = strings.Replace(html, "/*styles*/", string(read("style.css")), 1)
	for _, font := range []string{"display", "italic", "sans"} {
		html = strings.ReplaceAll(html, font+".woff2", "data:font/woff2;base64,"+base64.StdEncoding.EncodeToString(read("fonts/"+font+".woff2")))
	}
	for _, file := range []string{"model", "art", "app"} {
		html = strings.Replace(html, "/*"+file+"*/", string(read(file+".js")), 1)
	}
	notice := string(read("fonts/Instrument-OFL.txt")) + "\n" + string(read("fonts/Inter-OFL.txt"))
	return strings.Replace(html, "/*notices*/", "/*\n"+notice+"\n*/", 1)
}
func handler(body string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-cache")
		fmt.Fprint(w, body)
	})
	return mux
}
func main() {
	out := flag.String("out", "", "write a portable HTML file and exit")
	addr := flag.String("addr", "127.0.0.1:8787", "listen address")
	flag.Parse()
	html := page()
	if *out != "" {
		if err := os.WriteFile(*out, []byte(html), 0644); err != nil {
			log.Fatal(err)
		}
		return
	}
	server := &http.Server{Addr: *addr, Handler: handler(html), ReadHeaderTimeout: 5 * time.Second}
	log.Printf("Counter at http://%s", *addr)
	log.Fatal(server.ListenAndServe())
}
