# Development

Go embeds the source in `web/` and assembles one portable HTML file. The server only serves that page. There are no package installations at runtime, external fonts, analytics or deal APIs.

| File | Responsibility |
| --- | --- |
| `main.go` | Local server and HTML export |
| `web/model.js` | Integer-cent pricing, invoices, validation and buyer-facing fields |
| `web/art.js` | SVG breakdown and motion |
| `web/app.js` | Offer editor, comparison, local storage and proposal views |
| `web/style.css` | Responsive layout, reduced motion and print |
| `web/fonts/` | Inter Tight and Instrument Serif from Fontsource with their OFL notices |

## Checks

Use Go 1.22 or newer and Node.js 22 or newer. The offline browser test also needs Playwright, Chromium and Poppler’s `pdftotext`.

```sh
go test ./...
go vet ./...
node --test tests/model.test.cjs
go run . -out Counter.html
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install chromium
node tests/browser.cjs Counter.html
```

The browser test opens the generated file offline at four viewport widths, exercises a negotiation and checks that internal costs stay out of the proposal. Run it in a fresh process. It creates its own temporary browser profiles.

The local server defaults to loopback. Choose a different port with `go run . -addr 127.0.0.1:9090`. The browser treats each port as separate storage.
