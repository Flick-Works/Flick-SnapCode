# Flick SnapCode

Turn code snippets into sleek, shareable social media cards—**100% client-side** with zero dependencies and instant 2x Retina PNG export.

![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Offline Ready](https://img.shields.io/badge/privacy-100%25%20client--side-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)

## Features

- **Live Code Editor** — Edit code directly inside a macOS-style window frame.
- **Built-in Syntax Highlighting** — Supports JavaScript/TypeScript, Python, HTML/CSS, JSON, and Bash with zero external libraries.
- **Curated Gradient Themes** — Switch between 6 hand-picked backgrounds (Aurora, Ocean, Sunset, Emerald, Amber, Graphite).
- **Custom Controls** — Adjust padding, font size, window title, line numbers, header bar, and drop shadow.
- **High-Res 2x PNG Export** — Download crisp PNG cards or copy straight to clipboard via the HTML5 Canvas API.

## Privacy & Safety

- **Zero Login Required** — Open the page and start creating immediately.
- **100% Client-Side & Leak-Proof** — Every snippet you write and every image you import is processed strictly inside your own browser. Nothing is ever uploaded to any server.
- **No Tracking or Keys** — No accounts, no cookies, no analytics, and no backend APIs.

## Quick Start

Open `index.html` directly in any modern browser—no build step or `npm install` needed.

Or serve locally:

```bash
python -m http.server 8000
```

## Deploy to GitHub Pages

1. Push this repo to GitHub on branch `main`.
2. Go to **Settings → Pages → Build and deployment → Source** and pick **GitHub Actions**.
3. The included `.github/workflows/pages.yml` deploys your live demo automatically.

## License

MIT — see [LICENSE](LICENSE).
