(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const GRADIENTS = {
    aurora: ["#6366f1", "#a855f7", "#ec4899"],
    ocean: ["#0ea5e9", "#2563eb", "#1e1b4b"],
    sunset: ["#f97316", "#ef4444", "#9333ea"],
    emerald: ["#10b981", "#06b6d4", "#0f172a"],
    amber: ["#f59e0b", "#ea580c", "#451a03"],
    graphite: ["#334155", "#0f172a"],
    candy: ["#f472b6", "#c084fc", "#60a5fa"],
    mint: ["#a7f3d0", "#6ee7b7", "#3b82f6"],
    crimson: ["#fb7185", "#be123c", "#1f0a12"],
    cyber: ["#00f5a0", "#00d9f5", "#1e293b"],
    peach: ["#fed7aa", "#fda4af", "#c084fc"],
    midnight: ["#020617", "#1e293b", "#312e81"],
  };

  const SAMPLES = [
    {
      lang: "javascript",
      filename: "greet.js",
      code: `// Build something worth sharing ✨
function createGreeting(name) {
  const hour = new Date().getHours();
  const slot = hour < 12 ? "Morning" : "Evening";
  return \`Good \${slot}, \${name}!\`;
}

console.log(createGreeting("Developer"));`,
    },
    {
      lang: "python",
      filename: "fibonacci.py",
      code: `# Fast iterative Fibonacci
def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

print(fibonacci(8))  # [0, 1, 1, 2, 3, 5, 8, 13]`,
    },
    {
      lang: "bash",
      filename: "deploy.sh",
      code: `#!/usr/bin/env bash
# Zero-config GitHub Pages deploy
git add .
git commit -m "feat: launch Flick SnapCode"
git push origin main`,
    },
  ];

  let activeBg = "aurora";
  let useCustomBg = false;
  let sampleIdx = 0;

  const codeInput = $("code-input");
  const codeHighlight = $("code-highlight");
  const lineNumbers = $("line-numbers");
  const cardBg = $("card-bg");
  const windowFrame = $("window-frame");
  const windowHeader = $("window-header");
  const windowTitle = $("window-title");
  const langSelect = $("lang-select");
  const cardStyleSelect = $("card-style-select");
  const filenameInput = $("filename-input");
  const paddingRange = $("padding-range");
  const paddingVal = $("padding-val");
  const fontSizeRange = $("fontsize-range");
  const fontSizeVal = $("fontsize-val");
  const toggleLines = $("toggle-lines");
  const toggleHeader = $("toggle-header");
  const toggleShadow = $("toggle-shadow");
  const statusEl = $("status");

  const setStatus = (msg, type = "") => {
    statusEl.textContent = msg;
    statusEl.className = `status ${type}`.trim();
  };

  const escapeHtml = (str) =>
    str
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");

  const TOKEN_REGEX = {
    javascript: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|import|export|from|new|async|await|class|true|false|null|undefined|try|catch|throw)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    typescript: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|import|export|from|new|async|await|class|interface|type|enum|implements|extends|public|private|readonly|string|number|boolean|void|any|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    python: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|return|for|in|if|elif|else|import|from|class|with|as|try|except|finally|async|await|yield|lambda|True|False|None|and|or|not)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    java: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(public|private|protected|class|interface|extends|implements|static|final|void|int|double|float|boolean|char|String|new|return|if|else|for|while|switch|case|try|catch|import|package|this|super|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    kotlin: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(fun|val|var|class|data|object|interface|override|return|if|else|when|for|while|in|is|as|import|package|null|true|false|suspend|companion|private|public)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    dart: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(void|var|final|const|class|extends|implements|with|override|return|if|else|for|while|switch|case|import|package|async|await|Future|Widget|BuildContext|StatelessWidget|StatefulWidget|State|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    c: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(int|char|float|double|void|long|short|unsigned|struct|typedef|const|static|return|if|else|for|while|do|switch|case|break|continue|sizeof|#include|#define|NULL)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    cpp: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(int|char|float|double|void|bool|auto|const|constexpr|class|struct|namespace|using|template|typename|public|private|protected|return|if|else|for|while|switch|case|new|delete|std|cout|cin|endl|nullptr|true|false|#include)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    csharp: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(using|namespace|class|struct|interface|public|private|protected|static|readonly|void|int|string|bool|var|new|return|if|else|for|foreach|while|async|await|Task|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    go: /(\/\/.*$)|("(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(package|import|func|var|const|type|struct|interface|map|chan|go|defer|return|if|else|for|range|switch|case|select|nil|true|false)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    rust: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(fn|let|mut|const|struct|enum|impl|trait|pub|use|mod|match|if|else|for|in|while|loop|return|async|await|where|self|Self|Some|None|Ok|Err|true|false)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    swift: /(\/\/.*$)|("(?:\\.|[^"\\])*")|\b(func|let|var|struct|class|enum|protocol|extension|import|return|if|else|guard|switch|case|for|in|while|async|await|throws|try|nil|true|false|self)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    php: /(\/\/.*$|#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(function|class|public|private|protected|static|return|if|else|elseif|foreach|for|while|echo|new|namespace|use|array|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    ruby: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|end|class|module|if|elsif|else|unless|do|return|require|include|attr_accessor|yield|nil|true|false)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    scala: /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|val|var|class|object|case|trait|extends|with|match|if|else|for|yield|import|package|return|new|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    r: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(function|if|else|for|in|while|repeat|next|break|return|library|require|TRUE|FALSE|NULL|NA)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    lua: /(--.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(local|function|end|then|if|elseif|else|for|in|while|repeat|until|do|return|and|or|not|nil|true|false)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    perl: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(sub|my|our|use|package|if|elsif|else|unless|foreach|for|while|return|print|say)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/gm,
    sql: /(--.*$)|('(?:\\.|[^'\\])*')|\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DROP|ALTER|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|ASC|DESC|LIMIT|AS|AND|OR|NOT|NULL|PRIMARY|KEY|DISTINCT|COUNT)\b|\b(\d+(?:\.\d+)?)\b/gim,
    html: /(<!--[\s\S]*?-->)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(<\/?[a-zA-Z0-9-]+|\/>|>)/gm,
    css: /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(display|flex|grid|color|background|border|padding|margin|font-size|font-weight|width|height|position|align-items|justify-content|border-radius|transition|box-shadow)\b|\b(\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s)?)\b/gm,
    json: /("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|\b(-?\d+(?:\.\d+)?)\b/gm,
    yaml: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(true|false|null|yes|no)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_][\w-]*)(?=\s*:)/gm,
    markdown: /(`[^`]+`)|(\*\*[^*]+\*\*|\*[^*]+\*)|(^\s*#{1,6}\s.*$)/gm,
    bash: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(git|npm|node|python|pip|docker|curl|echo|cd|ls|mkdir|rm|cp|mv|cat|grep|export|if|then|fi|for|do|done)\b|\b(\d+)\b/gm,
  };

  const highlightHtml = (code, lang) => {
    const re = TOKEN_REGEX[lang] || TOKEN_REGEX.javascript;
    let out = "";
    let last = 0;
    for (const m of code.matchAll(re)) {
      out += escapeHtml(code.slice(last, m.index));
      const full = escapeHtml(m[0]);
      if (lang === "json") {
        if (m[1]) out += `<span class="tok-fn">${full}</span>`;
        else if (m[2]) out += `<span class="tok-str">${full}</span>`;
        else if (m[3]) out += `<span class="tok-kw">${full}</span>`;
        else if (m[4]) out += `<span class="tok-num">${full}</span>`;
      } else if (lang === "html") {
        if (m[1]) out += `<span class="tok-com">${full}</span>`;
        else if (m[2]) out += `<span class="tok-str">${full}</span>`;
        else out += `<span class="tok-kw">${full}</span>`;
      } else {
        if (m[1]) out += `<span class="tok-com">${full}</span>`;
        else if (m[2]) out += `<span class="tok-str">${full}</span>`;
        else if (m[3]) out += `<span class="tok-kw">${full}</span>`;
        else if (m[4]) out += `<span class="tok-num">${full}</span>`;
        else if (m[5]) out += `<span class="tok-fn">${full}</span>`;
      }
      last = m.index + m[0].length;
    }
    out += escapeHtml(code.slice(last));
    return out || " ";
  };

  const render = () => {
    const code = codeInput.value;
    codeHighlight.innerHTML = highlightHtml(code, langSelect.value);
    const lines = code.split("\n").length;
    lineNumbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
    codeInput.style.height = `${codeHighlight.scrollHeight}px`;
  };

  const applyBg = (key) => {
    useCustomBg = false;
    activeBg = key;
    const stops = GRADIENTS[key] || GRADIENTS.aurora;
    cardBg.style.background = `linear-gradient(135deg, ${stops.join(", ")})`;
    document.querySelectorAll(".swatch").forEach((s) =>
      s.classList.toggle("active", s.dataset.bg === key)
    );
  };

  const customC1 = $("custom-c1");
  const customC2 = $("custom-c2");
  const customAngle = $("custom-angle");
  const customAngleVal = $("custom-angle-val");

  const applyCustomBg = () => {
    useCustomBg = true;
    const angle = Number(customAngle.value);
    customAngleVal.textContent = `${angle}°`;
    cardBg.style.background = `linear-gradient(${angle}deg, ${customC1.value}, ${customC2.value})`;
    document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
  };

  if (customC1 && customC2 && customAngle) {
    [customC1, customC2, customAngle].forEach((el) =>
      el.addEventListener("input", applyCustomBg)
    );
  }

  // --- Events ---
  document.querySelectorAll(".swatch").forEach((btn) =>
    btn.addEventListener("click", () => applyBg(btn.dataset.bg))
  );

  codeInput.addEventListener("input", render);
  langSelect.addEventListener("change", () => {
    syncLangLabel();
    render();
  });

  // --- Custom Searchable Language Dropdown ---
  const langDropdown = $("lang-dropdown");
  const langTrigger = $("lang-trigger");
  const langTriggerLabel = $("lang-trigger-label");
  const langMenu = $("lang-menu");
  const langSearch = $("lang-search");
  const langList = $("lang-list");

  const syncLangLabel = () => {
    const opt = langSelect.options[langSelect.selectedIndex];
    if (langTriggerLabel && opt) langTriggerLabel.textContent = opt.textContent;
  };

  const renderLangOptions = (query = "") => {
    if (!langList) return;
    const q = query.trim().toLowerCase();
    const matches = [...langSelect.options].filter((opt) =>
      opt.textContent.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
    langList.innerHTML = "";
    if (!matches.length) {
      langList.innerHTML = `<div class="select-empty">No language found</div>`;
      return;
    }
    matches.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `select-option${opt.value === langSelect.value ? " active" : ""}`;
      btn.innerHTML = `<span>${escapeHtml(opt.textContent)}</span>${opt.value === langSelect.value ? "<span>✓</span>" : ""}`;
      btn.addEventListener("click", () => {
        langSelect.value = opt.value;
        syncLangLabel();
        closeLangMenu();
        render();
      });
      langList.appendChild(btn);
    });
  };

  const openLangMenu = () => {
    if (!langMenu) return;
    langMenu.hidden = false;
    langTrigger.setAttribute("aria-expanded", "true");
    langSearch.value = "";
    renderLangOptions("");
    setTimeout(() => langSearch.focus(), 0);
  };

  const closeLangMenu = () => {
    if (!langMenu) return;
    langMenu.hidden = true;
    langTrigger.setAttribute("aria-expanded", "false");
  };

  if (langTrigger) {
    langTrigger.addEventListener("click", () => {
      if (langMenu.hidden) openLangMenu();
      else closeLangMenu();
    });
    langSearch.addEventListener("input", () => renderLangOptions(langSearch.value));
    langSearch.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLangMenu();
    });
    document.addEventListener("click", (e) => {
      if (!langDropdown.contains(e.target)) closeLangMenu();
    });
    syncLangLabel();
  }

  if (cardStyleSelect) {
    cardStyleSelect.addEventListener("change", () => {
      windowFrame.classList.remove("theme-light", "theme-glass");
      if (cardStyleSelect.value === "light") windowFrame.classList.add("theme-light");
      if (cardStyleSelect.value === "glass") windowFrame.classList.add("theme-glass");
    });
  }

  filenameInput.addEventListener("input", () => {
    windowTitle.textContent = filenameInput.value || "untitled";
  });

  paddingRange.addEventListener("input", () => {
    const v = `${paddingRange.value}px`;
    paddingVal.textContent = v;
    cardBg.style.padding = v;
  });

  fontSizeRange.addEventListener("input", () => {
    const v = `${fontSizeRange.value}px`;
    fontSizeVal.textContent = v;
    document.querySelector(".code-wrap").style.fontSize = v;
    render();
  });

  toggleLines.addEventListener("change", () =>
    lineNumbers.classList.toggle("hidden", !toggleLines.checked)
  );
  toggleHeader.addEventListener("change", () =>
    windowHeader.classList.toggle("hidden", !toggleHeader.checked)
  );
  toggleShadow.addEventListener("change", () =>
    windowFrame.classList.toggle("has-shadow", toggleShadow.checked)
  );

  $("sample-btn").addEventListener("click", () => {
    const sample = SAMPLES[sampleIdx % SAMPLES.length];
    sampleIdx++;
    langSelect.value = sample.lang;
    filenameInput.value = sample.filename;
    windowTitle.textContent = sample.filename;
    codeInput.value = sample.code;
    render();
    setStatus(`Loaded ${sample.filename}`, "ok");
  });

  $("copy-code-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(codeInput.value);
      setStatus("Code copied to clipboard.", "ok");
    } catch {
      setStatus("Clipboard blocked by browser.", "err");
    }
  });

  // --- High-res Canvas PNG Export (100% offline, zero libs) ---
  const drawRoundRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const renderToCanvas = () => {
    const scale = 2;
    const pad = Number(paddingRange.value);
    const fontSize = Number(fontSizeRange.value);
    const lineHeight = Math.round(fontSize * 1.6);
    const lines = codeInput.value.split("\n");
    const font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

    const measureCanvas = document.createElement("canvas");
    const mctx = measureCanvas.getContext("2d");
    mctx.font = font;

    const showLines = toggleLines.checked;
    const showHeader = toggleHeader.checked;
    const gutterW = showLines ? mctx.measureText(String(lines.length)).width + 24 : 0;
    const maxLineW = Math.max(
      280,
      ...lines.map((l) => mctx.measureText(l || " ").width)
    );

    const innerPadX = 24;
    const innerPadY = 20;
    const headerH = showHeader ? 42 : 0;
    const winW = Math.ceil(innerPadX * 2 + gutterW + maxLineW);
    const winH = Math.ceil(headerH + innerPadY * 2 + lines.length * lineHeight);
    const totalW = winW + pad * 2;
    const totalH = winH + pad * 2;

    const canvas = document.createElement("canvas");
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Gradient background
    let grad;
    if (useCustomBg && customC1 && customC2 && customAngle) {
      const rad = (Number(customAngle.value) * Math.PI) / 180;
      const cx = totalW / 2;
      const cy = totalH / 2;
      const len = Math.max(totalW, totalH) * 0.6;
      grad = ctx.createLinearGradient(
        cx - Math.sin(rad) * len,
        cy + Math.cos(rad) * len,
        cx + Math.sin(rad) * len,
        cy - Math.cos(rad) * len
      );
      grad.addColorStop(0, customC1.value);
      grad.addColorStop(1, customC2.value);
    } else {
      const stops = GRADIENTS[activeBg] || GRADIENTS.aurora;
      grad = ctx.createLinearGradient(0, 0, totalW, totalH);
      stops.forEach((color, idx) => grad.addColorStop(idx / Math.max(stops.length - 1, 1), color));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, totalW, totalH);

    // Window shadow & body
    ctx.save();
    if (toggleShadow.checked) {
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 18;
    }
    const cardStyle = cardStyleSelect ? cardStyleSelect.value : "dark";
    const isLight = cardStyle === "light";
    drawRoundRect(ctx, pad, pad, winW, winH, 12);
    ctx.fillStyle = isLight
      ? "rgba(255, 255, 255, 0.96)"
      : cardStyle === "glass"
        ? "rgba(15, 17, 26, 0.5)"
        : "rgba(15, 17, 26, 0.94)";
    ctx.fill();
    ctx.restore();

    // Subtle border
    drawRoundRect(ctx, pad, pad, winW, winH, 12);
    ctx.strokeStyle = isLight
      ? "rgba(0,0,0,0.08)"
      : cardStyle === "glass"
        ? "rgba(255,255,255,0.24)"
        : "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Header
    if (showHeader) {
      const dotY = pad + 21;
      [
        [pad + 18, "#ff5f56"],
        [pad + 36, "#ffbd2e"],
        [pad + 54, "#27c93f"],
      ].forEach(([dx, color]) => {
        ctx.beginPath();
        ctx.arc(dx, dotY, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });

      ctx.font = `12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.fillStyle = isLight ? "rgba(24,24,27,0.6)" : "rgba(244,244,245,0.65)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(filenameInput.value || "untitled", pad + winW / 2, dotY);

      ctx.strokeStyle = isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.moveTo(pad, pad + headerH);
      ctx.lineTo(pad + winW, pad + headerH);
      ctx.stroke();
    }

    // Code lines
    ctx.font = font;
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      const y = pad + headerH + innerPadY + i * lineHeight;
      if (showLines) {
        ctx.fillStyle = isLight ? "rgba(24,24,27,0.32)" : "rgba(244,244,245,0.32)";
        ctx.textAlign = "right";
        ctx.fillText(String(i + 1), pad + innerPadX + gutterW - 14, y);
      }
      ctx.fillStyle = isLight ? "#18181b" : "#e2e8f0";
      ctx.textAlign = "left";
      ctx.fillText(line, pad + innerPadX + gutterW, y);
    });

    return canvas;
  };

  $("export-btn").addEventListener("click", () => {
    const canvas = renderToCanvas();
    const link = document.createElement("a");
    link.download = `${(filenameInput.value || "snapcode").replace(/\.[^/.]+$/, "")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    setStatus("Downloaded high-res 2x PNG.", "ok");
  });

  $("copy-img-btn").addEventListener("click", () => {
    const canvas = renderToCanvas();
    canvas.toBlob(async (blob) => {
      if (!blob) return setStatus("Failed to render image.", "err");
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setStatus("PNG copied to clipboard!", "ok");
      } catch {
        setStatus("Image copy blocked — use Download PNG.", "err");
      }
    });
  });

  // --- Client-side OCR (Image to Code via Tesseract.js WASM) ---
  const ocrBtn = $("ocr-btn");
  const ocrFile = $("ocr-file");
  let tesseractPromise = null;

  const loadTesseract = () => {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!tesseractPromise) {
      tesseractPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        script.onload = () => resolve(window.Tesseract);
        script.onerror = () => reject(new Error("Could not load OCR engine (check internet)."));
        document.head.appendChild(script);
      });
    }
    return tesseractPromise;
  };

  ocrBtn.addEventListener("click", () => ocrFile.click());

  const cleanOcrCode = (raw) => {
    let lines = raw
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trimEnd());

    // Trim leading/trailing blank lines
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

    // Remove stray single-word/symbol junk lines left by macOS window header (e.g. "Hello" or dots)
    const nonEmpty = lines.filter((l) => l.trim().length > 0);

    // Detect if most lines start with sequential line numbers (e.g. "1 ", "2 ", "10 ")
    const numberedMatches = nonEmpty.filter((l) => /^\s*\d{1,4}\s+\S/.test(l));
    if (nonEmpty.length >= 2 && numberedMatches.length / nonEmpty.length >= 0.7) {
      lines = lines.map((l) => l.replace(/^\s*\d{1,4}\s+/, ""));
    }

    // Collapse blank lines if Tesseract inserted empty lines between almost every code line
    let blankCount = 0;
    lines.forEach((l) => {
      if (!l.trim()) blankCount++;
    });
    if (nonEmpty.length >= 3 && blankCount >= nonEmpty.length * 0.5) {
      lines = lines.filter((l) => l.trim().length > 0);
    } else {
      // Otherwise just collapse 2+ consecutive blank lines into 1
      lines = lines.filter((l, i) => l.trim() || (i > 0 && lines[i - 1].trim()));
    }

    return lines.join("\n").trim();
  };

  const detectLanguage = (code) => {
    if (/<!DOCTYPE|<html|<head|<body|<div|<p>|<button/i.test(code)) {
      return { lang: "html", ext: "html" };
    }
    if (/^\s*(def |class |import |from .+ import )/m.test(code)) {
      return { lang: "python", ext: "py" };
    }
    if (/^\s*(#!\/|git |npm |cd |echo )/m.test(code)) {
      return { lang: "bash", ext: "sh" };
    }
    if (/^\s*[\[{]/.test(code) && /"\w+"\s*:/.test(code)) {
      return { lang: "json", ext: "json" };
    }
    if (/\b(const|let|var|function|console\.log|=>)\b/.test(code)) {
      return { lang: "javascript", ext: "js" };
    }
    return { lang: langSelect.value, ext: "txt" };
  };

  const runOcrFile = async (file) => {
    if (!file || !file.type.startsWith("image/")) {
      setStatus("Please drop a valid image file.", "err");
      return;
    }
    ocrBtn.disabled = true;
    ocrBtn.textContent = "Extracting...";
    setStatus("Loading local OCR engine...", "");
    try {
      const Tesseract = await loadTesseract();
      const result = await Tesseract.recognize(file, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            const pct = Math.round(m.progress * 100);
            ocrBtn.textContent = `Extracting ${pct}%...`;
            setStatus(`Extracting text... ${pct}%`, "");
          }
        },
      });
      const cleaned = cleanOcrCode(result?.data?.text || "");
      if (!cleaned) {
        setStatus("No readable text found in image.", "err");
      } else {
        const detected = detectLanguage(cleaned);
        langSelect.value = detected.lang;
        if (typeof syncLangLabel === "function") syncLangLabel();
        codeInput.value = cleaned;
        filenameInput.value = `extracted.${detected.ext}`;
        windowTitle.textContent = filenameInput.value;
        render();
        setStatus(`Extracted & cleaned (${detected.lang.toUpperCase()})!`, "ok");
      }
    } catch (err) {
      setStatus(`OCR failed: ${err.message}`, "err");
    } finally {
      ocrBtn.disabled = false;
      ocrBtn.textContent = "Import Image";
      ocrFile.value = "";
    }
  };

  ocrFile.addEventListener("change", () => {
    const file = ocrFile.files?.[0];
    if (file) runOcrFile(file);
  });

  // Drag & Drop image onto canvas for instant OCR
  const canvasArea = document.querySelector(".canvas");
  if (canvasArea) {
    ["dragenter", "dragover"].forEach((evt) => {
      canvasArea.addEventListener(evt, (e) => {
        e.preventDefault();
        canvasArea.classList.add("drag-active");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      canvasArea.addEventListener(evt, (e) => {
        e.preventDefault();
        canvasArea.classList.remove("drag-active");
      });
    });
    canvasArea.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) runOcrFile(file);
    });
  }

  // Init with first sample
  const initial = SAMPLES[0];
  sampleIdx = 1;
  langSelect.value = initial.lang;
  filenameInput.value = initial.filename;
  windowTitle.textContent = initial.filename;
  codeInput.value = initial.code;
  applyBg("aurora");
  render();
})();
