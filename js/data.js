(() => {
  "use strict";

  const NS = (window.FlickSnapCode = window.FlickSnapCode || {});

  const CODE_THEMES = {
    dracula: {
      id: "dracula",
      name: "Dracula",
      isLight: false,
      editorBg: "#1e1f29",
      headerBg: "#191a21",
      border: "rgba(255,255,255,0.12)",
      fg: "#f8f8f2",
      gutter: "#6272a4",
      activeLine: "rgba(68,71,90,0.45)",
      selection: "rgba(68,71,90,0.8)",
      cursor: "#f8f8f2",
      kw: "#ff79c6",
      str: "#f1fa8c",
      num: "#bd93f9",
      com: "#6272a4",
      fn: "#50fa7b",
      type: "#8be9fd",
      op: "#ff79c6",
      punct: "#f8f8f2",
      tag: "#ff79c6",
      attr: "#50fa7b",
    },
    "one-dark": {
      id: "one-dark",
      name: "One Dark",
      isLight: false,
      editorBg: "#21252b",
      headerBg: "#1b1e23",
      border: "rgba(255,255,255,0.1)",
      fg: "#abb2bf",
      gutter: "#5c6370",
      activeLine: "rgba(44,49,60,0.7)",
      selection: "rgba(62,68,81,0.85)",
      cursor: "#528bff",
      kw: "#c678dd",
      str: "#98c379",
      num: "#d19a66",
      com: "#5c6370",
      fn: "#61afef",
      type: "#e5c07b",
      op: "#56b6c2",
      punct: "#abb2bf",
      tag: "#e06c75",
      attr: "#d19a66",
    },
    "github-dark": {
      id: "github-dark",
      name: "GitHub Dark",
      isLight: false,
      editorBg: "#0d1117",
      headerBg: "#161b22",
      border: "rgba(240,246,252,0.12)",
      fg: "#e6edf3",
      gutter: "#6e7681",
      activeLine: "rgba(110,118,129,0.16)",
      selection: "rgba(56,139,253,0.35)",
      cursor: "#58a6ff",
      kw: "#ff7b72",
      str: "#a5d6ff",
      num: "#79c0ff",
      com: "#8b949e",
      fn: "#d2a8ff",
      type: "#ffa657",
      op: "#ff7b72",
      punct: "#c9d1d9",
      tag: "#7ee787",
      attr: "#79c0ff",
    },
    "github-light": {
      id: "github-light",
      name: "GitHub Light",
      isLight: true,
      editorBg: "#ffffff",
      headerBg: "#f6f8fa",
      border: "rgba(27,31,36,0.14)",
      fg: "#1f2328",
      gutter: "#8c959f",
      activeLine: "rgba(234,238,242,0.65)",
      selection: "rgba(9,105,218,0.18)",
      cursor: "#0969da",
      kw: "#cf222e",
      str: "#0a3069",
      num: "#0550ae",
      com: "#6e7781",
      fn: "#8250df",
      type: "#953800",
      op: "#cf222e",
      punct: "#1f2328",
      tag: "#116329",
      attr: "#0550ae",
    },
    nord: {
      id: "nord",
      name: "Nord",
      isLight: false,
      editorBg: "#2e3440",
      headerBg: "#272c36",
      border: "rgba(216,222,233,0.12)",
      fg: "#d8dee9",
      gutter: "#616e88",
      activeLine: "rgba(59,66,82,0.7)",
      selection: "rgba(67,76,94,0.85)",
      cursor: "#88c0d0",
      kw: "#81a1c1",
      str: "#a3be8c",
      num: "#b48ead",
      com: "#616e88",
      fn: "#88c0d0",
      type: "#8fbcbb",
      op: "#81a1c1",
      punct: "#eceff4",
      tag: "#81a1c1",
      attr: "#8fbcbb",
    },
    monokai: {
      id: "monokai",
      name: "Monokai",
      isLight: false,
      editorBg: "#272822",
      headerBg: "#1e1f1c",
      border: "rgba(255,255,255,0.11)",
      fg: "#f8f8f2",
      gutter: "#75715e",
      activeLine: "rgba(62,61,50,0.65)",
      selection: "rgba(73,72,62,0.85)",
      cursor: "#f8f8f0",
      kw: "#f92672",
      str: "#e6db74",
      num: "#ae81ff",
      com: "#75715e",
      fn: "#a6e22e",
      type: "#66d9ef",
      op: "#f92672",
      punct: "#f8f8f2",
      tag: "#f92672",
      attr: "#a6e22e",
    },
    "tokyo-night": {
      id: "tokyo-night",
      name: "Tokyo Night",
      isLight: false,
      editorBg: "#1a1b26",
      headerBg: "#15161f",
      border: "rgba(192,202,245,0.12)",
      fg: "#c0caf5",
      gutter: "#565f89",
      activeLine: "rgba(41,46,66,0.65)",
      selection: "rgba(51,70,124,0.6)",
      cursor: "#c0caf5",
      kw: "#bb9af7",
      str: "#9ece6a",
      num: "#ff9e64",
      com: "#565f89",
      fn: "#7aa2f7",
      type: "#2ac3de",
      op: "#89ddff",
      punct: "#a9b1d6",
      tag: "#f7768e",
      attr: "#73daca",
    },
    "catppuccin-mocha": {
      id: "catppuccin-mocha",
      name: "Catppuccin Mocha",
      isLight: false,
      editorBg: "#1e1e2e",
      headerBg: "#181825",
      border: "rgba(205,214,244,0.12)",
      fg: "#cdd6f4",
      gutter: "#6c7086",
      activeLine: "rgba(49,50,68,0.65)",
      selection: "rgba(88,91,112,0.55)",
      cursor: "#f5e0dc",
      kw: "#cba6f7",
      str: "#a6e3a1",
      num: "#fab387",
      com: "#6c7086",
      fn: "#89b4fa",
      type: "#f9e2af",
      op: "#89dceb",
      punct: "#bac2de",
      tag: "#f38ba8",
      attr: "#f9e2af",
    },
    "solarized-dark": {
      id: "solarized-dark",
      name: "Solarized Dark",
      isLight: false,
      editorBg: "#002b36",
      headerBg: "#00222b",
      border: "rgba(147,161,161,0.16)",
      fg: "#93a1a1",
      gutter: "#586e75",
      activeLine: "rgba(7,54,66,0.9)",
      selection: "rgba(7,54,66,1)",
      cursor: "#839496",
      kw: "#859900",
      str: "#2aa198",
      num: "#d33682",
      com: "#586e75",
      fn: "#268bd2",
      type: "#b58900",
      op: "#cb4b16",
      punct: "#839496",
      tag: "#268bd2",
      attr: "#93a1a1",
    },
    "vscode-dark": {
      id: "vscode-dark",
      name: "VS Code Dark+",
      isLight: false,
      editorBg: "#1e1e1e",
      headerBg: "#252526",
      border: "rgba(255,255,255,0.11)",
      fg: "#d4d4d4",
      gutter: "#858585",
      activeLine: "rgba(255,255,255,0.06)",
      selection: "rgba(38,79,120,0.8)",
      cursor: "#aeafad",
      kw: "#c586c0",
      str: "#ce9178",
      num: "#b5cea8",
      com: "#6a9955",
      fn: "#dcdcaa",
      type: "#4ec9b0",
      op: "#d4d4d4",
      punct: "#d4d4d4",
      tag: "#569cd6",
      attr: "#9cdcfe",
    },
  };

  const LANGUAGES = [
    { id: "javascript", label: "JavaScript", ext: "js" },
    { id: "typescript", label: "TypeScript", ext: "ts" },
    { id: "python", label: "Python", ext: "py" },
    { id: "java", label: "Java", ext: "java" },
    { id: "kotlin", label: "Kotlin", ext: "kt" },
    { id: "dart", label: "Dart / Flutter", ext: "dart" },
    { id: "c", label: "C", ext: "c" },
    { id: "cpp", label: "C++", ext: "cpp" },
    { id: "csharp", label: "C#", ext: "cs" },
    { id: "go", label: "Go", ext: "go" },
    { id: "rust", label: "Rust", ext: "rs" },
    { id: "swift", label: "Swift", ext: "swift" },
    { id: "php", label: "PHP", ext: "php" },
    { id: "ruby", label: "Ruby", ext: "rb" },
    { id: "scala", label: "Scala", ext: "scala" },
    { id: "r", label: "R", ext: "r" },
    { id: "lua", label: "Lua", ext: "lua" },
    { id: "perl", label: "Perl", ext: "pl" },
    { id: "sql", label: "SQL", ext: "sql" },
    { id: "html", label: "HTML / XML", ext: "html" },
    { id: "css", label: "CSS / SCSS", ext: "css" },
    { id: "json", label: "JSON", ext: "json" },
    { id: "yaml", label: "YAML", ext: "yml" },
    { id: "markdown", label: "Markdown", ext: "md" },
    { id: "bash", label: "Bash / Shell", ext: "sh" },
  ];

  const FONTS = [
    {
      id: "jetbrains",
      label: "JetBrains Mono",
      stack: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      gf: "JetBrains+Mono:wght@400;500;600",
    },
    {
      id: "fira",
      label: "Fira Code",
      stack: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      gf: "Fira+Code:wght@400;500;600",
    },
    {
      id: "cascadia",
      label: "Cascadia Code",
      stack: '"Cascadia Code", "Cascadia Mono", ui-monospace, Menlo, Consolas, monospace',
      gf: null,
    },
    {
      id: "ibm-plex",
      label: "IBM Plex Mono",
      stack: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      gf: "IBM+Plex+Mono:wght@400;500;600",
    },
    {
      id: "source-code",
      label: "Source Code Pro",
      stack: '"Source Code Pro", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      gf: "Source+Code+Pro:wght@400;500;600",
    },
    {
      id: "system",
      label: "System Mono",
      stack: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
      gf: null,
    },
  ];

  const BG_PRESETS = [
    { id: "graphite", name: "Graphite", type: "linear", angle: 135, colors: ["#2b2f38", "#121418"] },
    { id: "slate", name: "Slate Mist", type: "linear", angle: 135, colors: ["#475569", "#1e293b", "#0f172a"] },
    { id: "midnight", name: "Midnight", type: "linear", angle: 135, colors: ["#0b1120", "#1e293b", "#312e81"] },
    { id: "aurora", name: "Aurora", type: "linear", angle: 135, colors: ["#6366f1", "#a855f7", "#ec4899"] },
    { id: "ocean", name: "Ocean", type: "linear", angle: 135, colors: ["#0284c7", "#2563eb", "#172554"] },
    { id: "sunset", name: "Sunset", type: "linear", angle: 135, colors: ["#ea580c", "#dc2626", "#7e22ce"] },
    { id: "emerald", name: "Emerald", type: "linear", angle: 135, colors: ["#059669", "#0891b2", "#0f172a"] },
    { id: "amber", name: "Amber", type: "linear", angle: 135, colors: ["#d97706", "#c2410c", "#431407"] },
    { id: "nord-breeze", name: "Nordic", type: "linear", angle: 145, colors: ["#5e81ac", "#3b4252", "#2e3440"] },
    { id: "rose-dusk", name: "Rose Dusk", type: "linear", angle: 135, colors: ["#be123c", "#4c1d95", "#0f172a"] },
    { id: "mint", name: "Mint", type: "linear", angle: 135, colors: ["#6ee7b7", "#38bdf8", "#3b82f6"] },
    { id: "peach", name: "Peach", type: "linear", angle: 135, colors: ["#fdba74", "#fda4af", "#a78bfa"] },
    { id: "candy", name: "Candy", type: "linear", angle: 135, colors: ["#e879f9", "#818cf8", "#38bdf8"] },
    { id: "cyber", name: "Cyber", type: "linear", angle: 135, colors: ["#10b981", "#06b6d4", "#0f172a"] },
    { id: "radial-ink", name: "Ink Spot", type: "radial", angle: 135, colors: ["#2f3646", "#111318"] },
    { id: "paper", name: "Soft Paper", type: "linear", angle: 135, colors: ["#e5e7eb", "#cbd5e1"] },
  ];

  const WINDOW_STYLES = [
    { id: "macos", label: "macOS" },
    { id: "windows", label: "Windows" },
    { id: "minimal", label: "Minimal" },
    { id: "browser", label: "Browser" },
    { id: "terminal", label: "Terminal" },
  ];

  const ASPECT_PRESETS = [
    { id: "auto", label: "Auto Fit", w: 0, h: 0 },
    { id: "1:1", label: "1:1 Square (1080×1080)", w: 1080, h: 1080 },
    { id: "16:9", label: "16:9 Landscape (1920×1080)", w: 1920, h: 1080 },
    { id: "9:16", label: "9:16 Vertical (1080×1920)", w: 1080, h: 1920 },
    { id: "4:5", label: "4:5 Portrait (1080×1350)", w: 1080, h: 1350 },
    { id: "custom", label: "Custom Dimensions", w: 1280, h: 720 },
  ];

  const VIDEO_PRESETS = [
    { id: "reels", label: "Instagram Reels", dims: "1080 × 1920", w: 1080, h: 1920, safeMargin: 84 },
    { id: "shorts", label: "YouTube Shorts", dims: "1080 × 1920", w: 1080, h: 1920, safeMargin: 84 },
    { id: "linkedin", label: "LinkedIn Landscape", dims: "1920 × 1080", w: 1920, h: 1080, safeMargin: 72 },
    { id: "square", label: "Square Video", dims: "1080 × 1080", w: 1080, h: 1080, safeMargin: 64 },
    { id: "landscape", label: "Standard 1080p", dims: "1920 × 1080", w: 1920, h: 1080, safeMargin: 72 },
    { id: "custom", label: "Custom Size", dims: "Custom", w: 1280, h: 720, safeMargin: 48 },
  ];

  const ANIM_MODES = [
    { id: "char", label: "Character Typing" },
    { id: "typewriter", label: "Smooth Typewriter" },
    { id: "word", label: "Word by Word" },
    { id: "line", label: "Line by Line" },
    { id: "terminal", label: "Terminal Typing" },
    { id: "cursor-follow", label: "Cursor Following" },
    { id: "instant", label: "Instant Reveal" },
  ];

  const SPEED_PRESETS = {
    "0.25x": { label: "0.25× (Very Slow)", cps: 5, lineDelay: 0 },
    "0.5x": { label: "0.5× (Slow)", cps: 10, lineDelay: 0 },
    "1x": { label: "1× (Normal)", cps: 20, lineDelay: 0 },
    "1.5x": { label: "1.5×", cps: 30, lineDelay: 0 },
    "2x": { label: "2× (Fast)", cps: 40, lineDelay: 0 },
    "3x": { label: "3×", cps: 60, lineDelay: 0 },
    "4x": { label: "4× (Very Fast)", cps: 80, lineDelay: 0 },
    custom: { label: "Custom", cps: 20, lineDelay: 0 },
  };

  const SAMPLES = [
    {
      lang: "javascript",
      filename: "greeting.js",
      code: `// Flick SnapCode 2.0 — Turn Code Into Visual Stories
function formatGreeting(name, hour = new Date().getHours()) {
  const period = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
  return \`Good \${period}, \${name}!\`;
}

const developer = "Flick";
console.log(formatGreeting(developer));`,
    },
    {
      lang: "python",
      filename: "fibonacci.py",
      code: `# Fast iterative Fibonacci sequence
def fibonacci(count: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, count):
        seq.append(seq[-1] + seq[-2])
    return seq[:count]

if __name__ == "__main__":
    print(fibonacci(10))`,
    },
    {
      lang: "typescript",
      filename: "api.ts",
      code: `interface User {
  id: string;
  handle: string;
  active: boolean;
}

export async function fetchProfile(id: string): Promise<User> {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error("Profile not found");
  return res.json();
}`,
    },
    {
      lang: "kotlin",
      filename: "Main.kt",
      code: `data class Project(val name: String, val stars: Int)

fun main() {
    val repos = listOf(
        Project("Flick SnapCode", 128),
        Project("Flick Notes", 64)
    )
    repos.filter { it.stars > 50 }
        .forEach { println("\${it.name}: \${it.stars}★") }
}`,
    },
    {
      lang: "rust",
      filename: "main.rs",
      code: `fn factorial(n: u64) -> u64 {
    match n {
        0 | 1 => 1,
        _ => n * factorial(n - 1),
    }
}

fn main() {
    println!("5! = {}", factorial(5));
}`,
    },
    {
      lang: "bash",
      filename: "deploy.sh",
      code: `#!/usr/bin/env bash
git status
npm run build
git commit -m "release: Flick SnapCode 2.0"`,
    },
    {
      lang: "html",
      filename: "card.html",
      code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Flick SnapCode</title>
</head>
<body>
  <main class="hero">
    <h1>Turn Code Into Visual Stories</h1>
    <p>100% client-side. Zero uploads.</p>
  </main>
</body>
</html>`,
    },
  ];

  const TEMPLATES = [
    {
      id: "minimal-slate",
      name: "Studio Minimal",
      category: "Minimal",
      desc: "Clean graphite card with balanced whitespace and One Dark syntax.",
      mode: "screenshot",
      patch: {
        themeId: "one-dark",
        bgMode: "preset",
        bgPresetId: "graphite",
        bgPattern: "none",
        windowStyle: "minimal",
        padding: 56,
        borderRadius: 12,
        shadow: 28,
        showHeader: false,
        showLineNumbers: true,
        fontId: "jetbrains",
        fontSize: 15,
      },
    },
    {
      id: "pro-github",
      name: "GitHub Editorial",
      category: "Professional",
      desc: "Sharp GitHub Dark frame suited for docs, PRs and technical blogs.",
      mode: "screenshot",
      patch: {
        themeId: "github-dark",
        bgMode: "solid",
        bgSolid: "#11161d",
        bgPattern: "grid",
        windowStyle: "macos",
        padding: 48,
        borderRadius: 12,
        shadow: 26,
        showHeader: true,
        showLineNumbers: true,
        fontId: "jetbrains",
        fontSize: 15,
      },
    },
    {
      id: "light-docs",
      name: "Crisp Daylight",
      category: "Professional",
      desc: "High-contrast GitHub Light snippet on soft paper backdrop.",
      mode: "screenshot",
      patch: {
        themeId: "github-light",
        bgMode: "preset",
        bgPresetId: "paper",
        bgPattern: "none",
        windowStyle: "macos",
        padding: 52,
        borderRadius: 14,
        shadow: 24,
        showHeader: true,
        showLineNumbers: true,
        fontId: "ibm-plex",
        fontSize: 15,
      },
    },
    {
      id: "macos-aurora",
      name: "macOS Dusk",
      category: "macOS",
      desc: "Classic macOS window frame floating above an Aurora gradient.",
      mode: "screenshot",
      patch: {
        themeId: "tokyo-night",
        bgMode: "preset",
        bgPresetId: "aurora",
        bgPattern: "none",
        windowStyle: "macos",
        padding: 56,
        borderRadius: 14,
        shadow: 38,
        showHeader: true,
        showLineNumbers: true,
        fontId: "fira",
        fontSize: 15,
      },
    },
    {
      id: "vscode-classic",
      name: "VS Code Dark+",
      category: "VS Code",
      desc: "Familiar Dark+ palette with subtle dotted backdrop and Windows chrome.",
      mode: "screenshot",
      patch: {
        themeId: "vscode-dark",
        bgMode: "solid",
        bgSolid: "#14161a",
        bgPattern: "dots",
        windowStyle: "windows",
        padding: 48,
        borderRadius: 8,
        shadow: 32,
        showHeader: true,
        showLineNumbers: true,
        fontId: "cascadia",
        fontSize: 15,
      },
    },
    {
      id: "terminal-emerald",
      name: "Shell Session",
      category: "Terminal",
      desc: "Dark terminal chrome with prompt styling and subtle glow.",
      mode: "animation",
      patch: {
        themeId: "nord",
        bgMode: "preset",
        bgPresetId: "emerald",
        bgPattern: "dots",
        windowStyle: "terminal",
        padding: 48,
        borderRadius: 12,
        shadow: 36,
        showHeader: true,
        showLineNumbers: false,
        animMode: "terminal",
        cursorStyle: "block",
        animPrompt: true,
        animGlow: true,
      },
    },
    {
      id: "gradient-ocean",
      name: "Deep Ocean",
      category: "Gradient",
      desc: "Catppuccin Mocha paired with a rich ocean linear gradient.",
      mode: "screenshot",
      patch: {
        themeId: "catppuccin-mocha",
        bgMode: "preset",
        bgPresetId: "ocean",
        bgPattern: "shapes",
        windowStyle: "macos",
        padding: 56,
        borderRadius: 14,
        shadow: 40,
        showHeader: true,
        showLineNumbers: true,
        fontId: "jetbrains",
        fontSize: 15,
      },
    },
    {
      id: "social-reels",
      name: "Vertical Reel (9:16)",
      category: "Social Media",
      desc: "Instagram Reels / YouTube Shorts ready 1080×1920 layout with title.",
      mode: "animation",
      patch: {
        themeId: "tokyo-night",
        bgMode: "preset",
        bgPresetId: "midnight",
        bgPattern: "shapes",
        windowStyle: "macos",
        videoPreset: "reels",
        aspectPreset: "9:16",
        padding: 48,
        borderRadius: 16,
        shadow: 40,
        showHeader: true,
        showLineNumbers: true,
        videoTitle: "Clean Code Tip",
        videoSubtitle: "Write less, mean more",
        animMode: "typewriter",
        animActiveLine: true,
        animFadeIn: true,
      },
    },
    {
      id: "portfolio-browser",
      name: "Portfolio Card",
      category: "Portfolio",
      desc: "Browser window frame with radial ink spot background for case studies.",
      mode: "screenshot",
      patch: {
        themeId: "dracula",
        bgMode: "preset",
        bgPresetId: "radial-ink",
        bgPattern: "grid",
        windowStyle: "browser",
        padding: 56,
        borderRadius: 14,
        shadow: 34,
        showHeader: true,
        showLineNumbers: true,
        fontId: "source-code",
        fontSize: 15,
      },
    },
    {
      id: "edu-slide",
      name: "Tutorial Slide (16:9)",
      category: "Educational",
      desc: "Wide 16:9 frame with bold title banner and step-by-step line reveal.",
      mode: "animation",
      patch: {
        themeId: "solarized-dark",
        bgMode: "preset",
        bgPresetId: "nord-breeze",
        bgPattern: "none",
        windowStyle: "macos",
        videoPreset: "landscape",
        aspectPreset: "16:9",
        padding: 48,
        borderRadius: 14,
        shadow: 32,
        showHeader: true,
        showLineNumbers: true,
        videoTitle: "How It Works",
        videoSubtitle: "Step-by-step breakdown",
        animMode: "line",
        animActiveLine: true,
      },
    },
    {
      id: "cinematic-follow",
      name: "Cinematic Type",
      category: "Cinematic",
      desc: "Cursor-following smooth zoom animation with soft ending glow.",
      mode: "animation",
      patch: {
        themeId: "catppuccin-mocha",
        bgMode: "preset",
        bgPresetId: "rose-dusk",
        bgPattern: "shapes",
        windowStyle: "macos",
        videoPreset: "linkedin",
        aspectPreset: "16:9",
        padding: 52,
        borderRadius: 16,
        shadow: 44,
        showHeader: true,
        showLineNumbers: true,
        animMode: "cursor-follow",
        animZoom: true,
        animGlow: true,
        animFadeIn: true,
        animActiveLine: true,
        cursorStyle: "bar",
      },
    },
    {
      id: "square-linkedin",
      name: "Square Post (1:1)",
      category: "Social Media",
      desc: "Balanced 1080×1080 square card for LinkedIn and X carousels.",
      mode: "screenshot",
      patch: {
        themeId: "monokai",
        bgMode: "preset",
        bgPresetId: "sunset",
        bgPattern: "none",
        windowStyle: "macos",
        aspectPreset: "1:1",
        padding: 56,
        borderRadius: 16,
        shadow: 36,
        showHeader: true,
        showLineNumbers: true,
        fontId: "jetbrains",
        fontSize: 16,
      },
    },
  ];

  const DEFAULT_STATE = {
    view: "home", // home | screenshot | animation | templates
    uiTheme: "dark",
    code: SAMPLES[0].code,
    lang: "javascript",
    filename: "greeting.js",
    themeId: "tokyo-night",
    customThemeOverrides: {}, // partial overrides of active theme
    fontId: "jetbrains",
    fontSize: 15,
    lineHeight: 1.65,
    fontColorMode: "auto", // auto | white | black | custom
    fontColorCustom: "#ffffff",
    showLineNumbers: true,
    showHeader: true,
    windowStyle: "macos",
    highlightActiveLine: true,
    activeLineIndex: 0,
    padding: 48,
    borderRadius: 14,
    shadow: 36,
    bgMode: "preset", // preset | solid | linear | radial | image | transparent
    bgPresetId: "graphite",
    bgSolid: "#14161b",
    bgCustomC1: "#6366f1",
    bgCustomC2: "#ec4899",
    bgCustomAngle: 135,
    bgPattern: "none", // none | dots | grid | shapes
    bgImageUrl: "",
    bgImageFit: "cover", // cover | contain
    bgImagePos: "center", // center | top | bottom
    bgBlur: 0,
    aspectPreset: "auto",
    customWidth: 1280,
    customHeight: 720,
    exportScale: 2,
    watermarkEnabled: false,
    watermarkText: "Made with Flick SnapCode",
    watermarkPosition: "bottom-right", // bottom-right | bottom-left | top-right
    watermarkOpacity: 0.65,
    logoDataUrl: "",
    logoSize: 28,
    // Animation studio settings
    animMode: "char",
    animSpeedPreset: "1x",
    animCps: 20,
    animLineDelay: 0,
    animInitialDelay: 500,
    animEndHold: 1800,
    animStartLine: 1,
    animLoop: true,
    animAutoScroll: true,
    cursorVisible: true,
    cursorBlink: true,
    cursorStyle: "bar", // bar | block | underscore
    animFadeIn: true,
    animSmoothReveal: false,
    animZoom: false,
    animCamera: false,
    animActiveLine: true,
    animPrompt: false,
    animGlow: false,
    // Video / social settings
    videoPreset: "linkedin",
    videoWidth: 1920,
    videoHeight: 1080,
    videoFps: 30,
    videoFormat: "webm", // webm | mp4 | gif
    videoTitle: "",
    videoSubtitle: "",
    videoIntroDuration: 0,
    videoOutroDuration: 0,
    videoSafeMargin: 64,
    gifQuality: 10, // 1=best, 20=smaller
    gifLoop: true,
    gifTransparent: false,
    // Privacy opt-in
    saveDraftLocally: false,
    loadGoogleFonts: false,
  };

  NS.CODE_THEMES = CODE_THEMES;
  NS.LANGUAGES = LANGUAGES;
  NS.FONTS = FONTS;
  NS.BG_PRESETS = BG_PRESETS;
  NS.WINDOW_STYLES = WINDOW_STYLES;
  NS.ASPECT_PRESETS = ASPECT_PRESETS;
  NS.VIDEO_PRESETS = VIDEO_PRESETS;
  NS.ANIM_MODES = ANIM_MODES;
  NS.SPEED_PRESETS = SPEED_PRESETS;
  NS.SAMPLES = SAMPLES;
  NS.TEMPLATES = TEMPLATES;
  NS.DEFAULT_STATE = DEFAULT_STATE;

  NS.getEffectiveTheme = (state, customThemes = []) => {
    const base =
      CODE_THEMES[state.themeId] ||
      customThemes.find((t) => t.id === state.themeId) ||
      CODE_THEMES["tokyo-night"];
    const merged = Object.assign({}, base, state.customThemeOverrides || {});
    const mode = state.fontColorMode || "auto";
    if (mode === "white") {
      merged.fg = "#ffffff";
      merged.punct = "#f1f5f9";
      merged.cursor = "#ffffff";
    } else if (mode === "black") {
      merged.fg = "#0f172a";
      merged.punct = "#1e293b";
      merged.cursor = "#0f172a";
    } else if (mode === "custom" && state.fontColorCustom) {
      merged.fg = state.fontColorCustom;
      merged.punct = state.fontColorCustom;
      merged.cursor = state.fontColorCustom;
    }
    return merged;
  };

  NS.getFont = (fontId) => FONTS.find((f) => f.id === fontId) || FONTS[0];
  NS.getBgPreset = (id) => BG_PRESETS.find((b) => b.id === id) || BG_PRESETS[0];
  NS.getLangMeta = (id) => LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
})();
