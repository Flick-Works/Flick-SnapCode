# Flick SnapCode 2.0

**Turn Code Into Visual Stories.**

A lightweight, zero-framework, **100% client-side** browser studio for creating sharp code screenshots, typing animations, social media videos, and animated GIFs — with zero accounts, zero backend, and zero code uploads.

![Zero Frameworks](https://img.shields.io/badge/stack-HTML%20%7C%20CSS%20%7C%20JS-brightgreen)
![Privacy First](https://img.shields.io/badge/privacy-100%25%20client--side-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)
[![Live Demo](https://img.shields.io/badge/demo-live-black)](https://flick-works.github.io/Flick-SnapCode/)

**[Try Live Demo →](https://flick-works.github.io/Flick-SnapCode/)**

---

## Features

### Screenshot Studio
- **Unified Syntax Highlighting** across 25 languages (`JavaScript`, `TypeScript`, `Python`, `Java`, `Kotlin`, `Dart / Flutter`, `C`, `C++`, `C#`, `Go`, `Rust`, `Swift`, `PHP`, `Ruby`, `Scala`, `R`, `Lua`, `Perl`, `SQL`, `HTML / XML`, `CSS / SCSS`, `JSON`, `YAML`, `Markdown`, `Bash / Shell`).
- **Searchable Language Dropdown** for fast switching.
- **10 Developer Code Themes**: Dracula, One Dark, GitHub Dark, GitHub Light, Nord, Monokai, Tokyo Night, Catppuccin Mocha, Solarized Dark, and VS Code Dark+ — plus custom color overrides and saving custom themes locally.
- **6 Programming Font Stacks**: JetBrains Mono, Fira Code, Cascadia Code, IBM Plex Mono, Source Code Pro, and System Mono (with optional opt-in Google Fonts loading).
- **Text Color Control**: Switch between `Auto (Theme)`, crisp `White`, `Black`, or a `Custom` color picker — synced across editor, preview, PNG, video, and GIF exports.
- **5 Window Chrome Styles**: macOS, Windows, Minimal, Browser, and Terminal.
- **Background Studio**: 16 curated presets, solid colors, custom linear & radial gradients with angle control, local background image upload (cover/contain, position, blur), transparent alpha background, and subtle dot/grid/glow pattern overlays.
- **High-Resolution PNG Export**: 1×, 2×, and 3× scale, Auto Fit or aspect presets (`1:1`, `16:9`, `9:16`, `4:5`, Custom), copy PNG to clipboard, watermark text, and custom logo upload.
- **True Export Preview**: Toggle directly between the interactive code editor and the exact Canvas export output.

### Animation Studio & Export Engine
- **7 Deterministic Animation Modes**: Character Typing, Smooth Typewriter, Word by Word, Line by Line, Terminal Typing, Cursor Following, and Instant Reveal.
- **Playback & Timeline**: Play, Pause, Resume, Restart, Stop, interactive timeline scrubbing, YouTube-style speed presets (`0.25×`–`4×`) with continuous zero-pause typing, custom chars/sec slider, start delay, end hold, start-from-line, auto-scroll, and loop toggle (`Space` shortcut).
- **Auto-Scaled Canvas**: Code windows automatically scale up for crisp readability in 1080p landscape and vertical (`9:16`) Reels/Shorts exports.
- **Customizable Cursors & Effects**: Vertical bar, block, and underscore cursors with blinking toggle, fade-in, subtle zoom, camera drift, active-line highlight, `$ ` terminal prompt, and soft ending glow.
- **Social Media Video Presets**: Instagram Reels (`1080×1920`), YouTube Shorts (`1080×1920`), LinkedIn Landscape (`1920×1080`), Square (`1080×1080`), Standard 1080p, and Custom dimensions with safe margins, optional title/subtitle overlays, and intro/outro cards.
- **Video & GIF Export**:
  - Native **WebM** recording using frame-locked `captureStream(0)` + `requestFrame()` to prevent frame drops.
  - Native **MP4** recording when supported by the user's browser (automatically falls back to WebM otherwise).
  - Built-in zero-dependency **GIF89a** encoder (adaptive 256-color palette, LZW compression, looping, optional alpha transparency on clear background, async chunked encoding so the UI stays responsive).
  - Live progress bar, cancel export button, and automatic resource cleanup.

### Productivity, Templates & OCR
- **Enhanced Code Editor**: Tab / Shift+Tab indentation, auto-indent on Enter, Undo/Redo, Find & Replace (`Ctrl+F`), active-line highlight, Copy/Paste/Clear, Open local text file, and Unicode support.
- **Image to Code OCR**: Click **Import Image** or drag & drop any code screenshot onto the canvas. Uses lazy-loaded **Tesseract.js (WebAssembly)** locally in your browser with automatic line-number stripping, blank-line cleanup, and language detection.
- **Template Library**: 12 curated templates across Minimal, Professional, macOS, VS Code, Terminal, Gradient, Social Media, Portfolio, Educational, and Cinematic categories — applying a template never deletes your code.
- **Local Presets & Privacy Controls**: Save/load/delete custom presets and themes in `localStorage`. Opt-in local draft saving (disabled by default) and one-click **Delete Local Data**.

---

## Architecture Overview

Pure HTML, CSS, and modular vanilla JavaScript (classic ordered scripts under `window.FlickSnapCode` so it works identically over both GitHub Pages and local `file://` without CORS issues or a build step):

```text
index.html          Workspace shell (Home, Screenshot, Animation, Templates, Modals)
styles.css          Dark/Light studio design system & responsive layouts
js/data.js          Themes, 25 languages, fonts, background presets, templates, defaults
js/syntax.js        Single-pass XSS-safe tokenizer (shared by editor DOM & Canvas renderer)
js/storage.js       localStorage persistence for presets, custom themes & opt-in drafts
js/renderer.js      High-DPI Canvas 2D engine & deterministic animation timeline
js/exporters.js     PNG (1x-3x), WebM/MP4 MediaRecorder, GIF89a encoder & lazy OCR
js/app.js           UI controller, editor history, playback loop & event wiring
```

---

## Privacy & Safety

- **Zero Login Required** — Open and create immediately.
- **100% Client-Side & Leak-Proof** — Your code, imported images, logos, and background photos stay strictly inside your browser. Nothing is uploaded to any server.
- **No Tracking or Backend** — No cookies, no analytics, no API keys, and no external code execution.
- **XSS-Safe Rendering** — Syntax highlighting renders strictly via DOM text nodes and Canvas 2D (no `innerHTML` injection).
- **Opt-In Local Network Features** — Tesseract.js OCR only loads when you import/drop an image, and Google Fonts only load if you explicitly toggle them on.

---

## Local Development

No build step or `npm install` required. Either open `index.html` directly in a modern browser, or serve locally:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

---

## Known Browser Limitations

- **MP4 recording**: Direct `video/mp4` recording via `MediaRecorder` depends on the browser and OS codecs (supported in recent Safari / some Chromium builds). When unavailable, Flick SnapCode automatically falls back to native **WebM**.
- **Video export speed**: Canvas recording runs in real time against `requestAnimationFrame` to stay synchronized with audio-free frame timing; longer animations take the duration of the animation to record.
- **GIF dimensions & colors**: Built-in GIF89a export caps the longest edge at `840px` and uses a 256-color palette to keep memory usage safe on laptops and mobile devices.
- **OCR accuracy**: Tesseract.js runs locally in WASM and works best on crisp, high-contrast screenshots; dark/stylized fonts may occasionally need quick manual tweaks.

---

## Roadmap

- Optional client-side syntax presets for additional config formats.
- Multi-snippet carousel export for LinkedIn & Instagram.
- Audio/click sound sync option for animation exports.

---

## License

MIT — © 2026 Flick Works. See [LICENSE](LICENSE).
