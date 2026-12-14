# Production verification — 2026-12-14

Base commit 156fc56c9edf05f062da368f72c818cfb47a217d. Verified full Git bundle before edits.

Run npm ci then npm test with Node 24 and Google Chrome installed. The production workflow runs the same checks on pushes and pull requests. Deploy only dist/ including .htaccess after backing up existing hosting configuration. Preserve unrelated server files and merge any hosting rules. Run node check.cjs --live for the read-only remote comparison after building.

- Local build passed for 611 files. The 131 sitemap URLs match the combined child maps. Validated 83 redirect sources and targets, search paths, HTML and CSS resources. Separate fragment scan found zero missing internal IDs.
- Playwright Chrome on a loopback HTTP server passed 226 HTML routes at 1440x900 and 226 at 390x900 with mobile emulation. Zero console errors, page exceptions, HTTP errors, unexpected external HTTP requests, broken loaded images or horizontal overflow. Aborted requests during navigation are excluded. Checked client redirects and generated WhatsApp quote links on home and contact without sending messages.
- Initial desktop run had five console 404s. Added explicit favicon links using the existing logo. Full rerun passed. Apache rules were checked statically, not executed on Apache.
- Before push, Hostinger returned HTTP 200 for all 610 public paths tested, but 224 HTML responses contained raw host references. HTTP 200 alone cannot confirm deployment. The comparison excludes .htaccess. Local JSON results are ignored by Git.
- No external WhatsApp or phone destination was contacted. These tests do not perform pixel comparisons.
