(() => {
  "use strict";

  const NS = window.FlickSnapCode;
  const $ = (id) => document.getElementById(id);

  // ---------- App State ----------
  const state = Object.assign({}, NS.DEFAULT_STATE);
  let customThemes = NS.Storage.loadCustomThemes();
  let savedPresets = NS.Storage.loadPresets();
  const savedPrefs = NS.Storage.loadPrefs();
  if (savedPrefs) Object.assign(state, savedPrefs);

  if (state.saveDraftLocally) {
    const draft = NS.Storage.loadDraft();
    if (draft && typeof draft.code === "string") {
      state.code = draft.code;
      state.lang = draft.lang || state.lang;
      state.filename = draft.filename || state.filename;
    }
  }

  // Runtime assets (never persisted to server)
  const assets = {
    bgImage: null,
    logoImage: null,
  };

  let sampleIdx = 1;
  let forceCanvasInScreenshot = false;
  let loadedGoogleFontsSet = new Set();
  let currentExportAbort = null;
  let templateCategory = "All";

  // Undo / Redo history for editor
  const history = {
    stack: [state.code],
    index: 0,
    pushTimer: null,
  };

  const pushHistory = (val) => {
    if (history.stack[history.index] === val) return;
    history.stack = history.stack.slice(0, history.index + 1);
    history.stack.push(val);
    if (history.stack.length > 80) history.stack.shift();
    else history.index++;
  };

  // Animation playback controller
  const anim = {
    schedule: null,
    playing: false,
    timeMs: 0,
    lastTick: 0,
    rafId: null,
  };

  // ---------- Utility Helpers ----------
  const setStatus = (msg, type = "") => {
    const el = $("status");
    if (!el) return;
    el.textContent = msg;
    el.className = `status ${type}`.trim();
  };

  const fmtTime = (ms) => {
    const totalSec = Math.max(0, ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(1).padStart(4, "0");
    return `${mins}:${secs}`;
  };

  const debounce = (fn, wait = 180) => {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  };

  const persistPrefsDebounced = debounce(() => {
    NS.Storage.savePrefs(state);
    if (state.saveDraftLocally) NS.Storage.saveDraft(state);
  }, 250);

  const loadImageFromFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve({ img, dataUrl: reader.result });
        img.onerror = () => reject(new Error("Could not decode image."));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.readAsDataURL(file);
    });

  const maybeLoadGoogleFont = (fontId) => {
    if (!state.loadGoogleFonts) return;
    const font = NS.getFont(fontId);
    if (!font.gf || loadedGoogleFontsSet.has(font.gf)) return;
    loadedGoogleFontsSet.add(font.gf);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${font.gf}&display=swap`;
    document.head.appendChild(link);
  };

  // ---------- Populate Selectors ----------
  const populateSelect = (el, items, valueKey = "id", labelKey = "label") => {
    el.replaceChildren();
    items.forEach((it) => {
      const opt = document.createElement("option");
      opt.value = it[valueKey];
      opt.textContent = it[labelKey];
      el.appendChild(opt);
    });
  };

  const populateThemes = () => {
    const sel = $("theme-select");
    sel.replaceChildren();
    const builtInGroup = document.createElement("optgroup");
    builtInGroup.label = "Built-in Themes";
    Object.values(NS.CODE_THEMES).forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = t.name;
      builtInGroup.appendChild(opt);
    });
    sel.appendChild(builtInGroup);

    if (customThemes.length) {
      const customGroup = document.createElement("optgroup");
      customGroup.label = "Custom Themes";
      customThemes.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.name;
        customGroup.appendChild(opt);
      });
      sel.appendChild(customGroup);
    }
    sel.value = state.themeId;
  };

  const populateBgSwatches = () => {
    const wrap = $("bg-swatches");
    wrap.replaceChildren();
    NS.BG_PRESETS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch${state.bgPresetId === p.id && state.bgMode === "preset" ? " active" : ""}`;
      btn.title = p.name;
      btn.dataset.bgId = p.id;
      btn.setAttribute("aria-label", `${p.name} background`);
      btn.style.background =
        p.type === "radial"
          ? `radial-gradient(circle at 50% 42%, ${p.colors.join(", ")})`
          : `linear-gradient(${p.angle}deg, ${p.colors.join(", ")})`;
      btn.addEventListener("click", () => {
        state.bgMode = "preset";
        state.bgPresetId = p.id;
        syncControlsFromState();
        updatePreview();
        persistPrefsDebounced();
      });
      wrap.appendChild(btn);
    });
  };

  const initStaticOptions = () => {
    populateSelect($("lang-select"), NS.LANGUAGES);
    populateThemes();
    populateSelect($("font-select"), NS.FONTS);
    populateSelect($("window-style-select"), NS.WINDOW_STYLES);
    populateSelect($("aspect-select"), NS.ASPECT_PRESETS);
    populateSelect($("anim-mode-select"), NS.ANIM_MODES);
    populateSelect(
      $("anim-speed-select"),
      Object.entries(NS.SPEED_PRESETS).map(([id, v]) => ({ id, label: v.label }))
    );
    populateSelect(
      $("video-preset-select"),
      NS.VIDEO_PRESETS.map((p) => ({ id: p.id, label: p.id === "custom" ? p.label : `${p.label} (${p.dims})` }))
    );
    populateBgSwatches();
    renderCodecHint();
  };

  // ---------- Searchable Language Dropdown ----------
  const syncLangLabel = () => {
    const meta = NS.getLangMeta(state.lang);
    $("lang-trigger-label").textContent = meta ? meta.label : state.lang;
  };

  const renderLangOptions = (query = "") => {
    const list = $("lang-list");
    const q = query.trim().toLowerCase();
    const matches = NS.LANGUAGES.filter(
      (l) => l.label.toLowerCase().includes(q) || l.id.toLowerCase().includes(q)
    );
    list.replaceChildren();
    if (!matches.length) {
      const empty = document.createElement("div");
      empty.className = "select-empty";
      empty.textContent = "No language found";
      list.appendChild(empty);
      return;
    }
    matches.forEach((l) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `select-option${l.id === state.lang ? " active" : ""}`;
      const labelSpan = document.createElement("span");
      labelSpan.textContent = l.label;
      btn.appendChild(labelSpan);
      if (l.id === state.lang) {
        const tick = document.createElement("span");
        tick.textContent = "✓";
        btn.appendChild(tick);
      }
      btn.addEventListener("click", () => {
        state.lang = l.id;
        $("lang-select").value = l.id;
        syncLangLabel();
        closeLangMenu();
        updatePreview();
      });
      list.appendChild(btn);
    });
  };

  const openLangMenu = () => {
    $("lang-menu").hidden = false;
    $("lang-trigger").setAttribute("aria-expanded", "true");
    $("lang-search").value = "";
    renderLangOptions("");
    setTimeout(() => $("lang-search").focus(), 0);
  };

  const closeLangMenu = () => {
    $("lang-menu").hidden = true;
    $("lang-trigger").setAttribute("aria-expanded", "false");
  };

  // ---------- View Routing ----------
  const setView = (view) => {
    state.view = view;
    document.querySelectorAll(".nav-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === view);
    });
    $("view-home").hidden = view !== "home";
    $("view-templates").hidden = view !== "templates";
    $("view-studio").hidden = view !== "screenshot" && view !== "animation";
    $("left-sidebar").classList.remove("mobile-open");
    $("mobile-settings-toggle").classList.remove("active");
    $("mobile-settings-toggle").textContent = "Customize Settings";

    const isAnim = view === "animation";
    $("anim-transport").hidden = !isAnim;
    $("anim-only-top").hidden = !isAnim;
    $("more-anim-group").hidden = !isAnim;
    $("screenshot-only-export").hidden = isAnim;
    $("top-export-btn").textContent = isAnim ? "Export Video" : "Export PNG";
    $("preview-toggle-btn").hidden = isAnim;

    if (isAnim) {
      rebuildAnimSchedule();
      updateCanvasPreviewMode(true);
      drawCurrentAnimFrame();
    } else {
      pauseAnimation();
      updateCanvasPreviewMode(forceCanvasInScreenshot);
      if (view === "screenshot") updatePreview();
      if (view === "templates") renderTemplates();
    }
    persistPrefsDebounced();
  };

  const updateCanvasPreviewMode = (showCanvas) => {
    $("editor-card-wrap").hidden = showCanvas;
    $("canvas-preview-wrap").hidden = !showCanvas;
    $("preview-toggle-btn").textContent = showCanvas ? "Edit Code" : "Preview Export";
  };

  // ---------- DOM Screenshot Editor Rendering ----------
  const updateDomHeaderChrome = (theme) => {
    const header = $("window-header");
    header.hidden = !state.showHeader;
    header.style.background = theme.headerBg || theme.editorBg;
    header.style.borderBottomColor = theme.isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.07)";

    const left = $("header-controls-left");
    const right = $("header-controls-right");
    const titleEl = $("window-title");
    left.replaceChildren();
    right.replaceChildren();
    titleEl.className = "window-title";
    titleEl.style.color = theme.isLight ? "rgba(24,24,27,0.68)" : "rgba(235,235,245,0.65)";

    const makeDot = (cls) => {
      const s = document.createElement("span");
      s.className = `win-dot ${cls}`;
      return s;
    };

    if (state.windowStyle === "macos") {
      left.append(makeDot("red"), makeDot("yellow"), makeDot("green"));
      titleEl.textContent = state.filename || "untitled";
    } else if (state.windowStyle === "windows") {
      titleEl.textContent = state.filename || "untitled";
      ["—", "□", "✕"].forEach((g) => {
        const s = document.createElement("span");
        s.className = "win-glyph";
        s.textContent = g;
        right.appendChild(s);
      });
    } else if (state.windowStyle === "browser") {
      left.append(makeDot("red"), makeDot("yellow"), makeDot("green"));
      titleEl.textContent = state.filename || "localhost:3000";
      titleEl.classList.add("url-pill");
    } else if (state.windowStyle === "terminal") {
      titleEl.textContent = `>_  ${state.filename || "zsh — 80×24"}`;
    } else {
      titleEl.textContent = state.filename || "";
    }
  };

  const updateDomBackground = () => {
    const bg = $("card-bg");
    bg.classList.toggle("transparent-bg", state.bgMode === "transparent");
    bg.style.padding = `${state.padding}px`;

    let baseBg = "";
    if (state.bgMode === "transparent") {
      bg.style.backgroundImage = "";
      bg.style.backgroundColor = "";
    } else if (state.bgMode === "solid") {
      baseBg = state.bgSolid;
      bg.style.background = baseBg;
    } else if (state.bgMode === "linear") {
      baseBg = `linear-gradient(${state.bgCustomAngle}deg, ${state.bgCustomC1}, ${state.bgCustomC2})`;
      bg.style.background = baseBg;
    } else if (state.bgMode === "radial") {
      baseBg = `radial-gradient(circle at 50% 42%, ${state.bgCustomC1}, ${state.bgCustomC2})`;
      bg.style.background = baseBg;
    } else if (state.bgMode === "image" && state.bgImageUrl) {
      bg.style.background = `url("${state.bgImageUrl}") ${state.bgImagePos} / ${state.bgImageFit} no-repeat`;
    } else {
      const preset = NS.getBgPreset(state.bgPresetId);
      baseBg =
        preset.type === "radial"
          ? `radial-gradient(circle at 50% 42%, ${preset.colors.join(", ")})`
          : `linear-gradient(${preset.angle}deg, ${preset.colors.join(", ")})`;
      bg.style.background = baseBg;
    }

    // Subtle overlay pattern in DOM preview
    if (state.bgMode !== "transparent" && state.bgMode !== "image") {
      if (state.bgPattern === "dots") {
        bg.style.backgroundImage = `radial-gradient(rgba(255,255,255,0.14) 1.2px, transparent 1.2px), ${baseBg}`;
        bg.style.backgroundSize = "22px 22px, 100% 100%";
      } else if (state.bgPattern === "grid") {
        bg.style.backgroundImage =
          `linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), ` +
          `linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px), ${baseBg}`;
        bg.style.backgroundSize = "32px 32px, 32px 32px, 100% 100%";
      }
    }
  };

  const updateActiveLineIndicator = () => {
    const ta = $("code-input");
    const pos = ta.selectionStart || 0;
    const lineIdx = ta.value.slice(0, pos).split("\n").length - 1;
    state.activeLineIndex = lineIdx;
    const bar = $("active-line-bar");
    const theme = NS.getEffectiveTheme(state, customThemes);
    if (!state.highlightActiveLine) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    bar.style.background = theme.activeLine || "rgba(255,255,255,0.05)";
    const lhPx = state.fontSize * state.lineHeight;
    bar.style.height = `${lhPx}px`;
    bar.style.top = `${lineIdx * lhPx}px`;
  };

  const updateDomEditor = () => {
    const theme = NS.getEffectiveTheme(state, customThemes);
    const font = NS.getFont(state.fontId);
    maybeLoadGoogleFont(state.fontId);

    updateDomBackground();

    const frame = $("window-frame");
    frame.style.background = theme.editorBg;
    frame.style.borderColor = theme.border || "rgba(255,255,255,0.12)";
    frame.style.borderRadius = `${state.borderRadius}px`;
    frame.style.boxShadow =
      state.shadow > 0
        ? `0 ${Math.round(state.shadow * 0.45)}px ${Math.round(state.shadow * 1.4)}px rgba(0,0,0,0.48)`
        : "none";

    updateDomHeaderChrome(theme);

    const wrap = $("code-wrap");
    wrap.style.fontFamily = font.stack;
    wrap.style.fontSize = `${state.fontSize}px`;
    wrap.style.lineHeight = String(state.lineHeight);
    wrap.style.color = theme.fg;

    const ta = $("code-input");
    const pre = $("code-highlight");
    ta.style.caretColor = theme.cursor || theme.fg;
    if (ta.value !== state.code) ta.value = state.code;

    NS.Syntax.renderHighlightedToElement(pre, state.code, state.lang, theme);

    const lines = state.code.split("\n").length;
    const ln = $("line-numbers");
    ln.hidden = !state.showLineNumbers;
    ln.style.color = theme.gutter || "#6272a4";
    ln.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");

    // Reset height first so deleting lines shrinks card cleanly
    ta.style.height = "auto";
    const targetH = Math.max(90, pre.scrollHeight);
    ta.style.height = `${targetH}px`;

    // Watermark
    const wm = $("dom-watermark");
    wm.hidden = !state.watermarkEnabled || !state.watermarkText;
    wm.className = `dom-watermark ${state.watermarkPosition}`;
    wm.style.opacity = String(state.watermarkOpacity);
    wm.textContent = state.watermarkText;

    updateActiveLineIndicator();
  };

  // ---------- Unified Canvas Preview (Screenshot True Preview + Animation Studio) ----------
  const renderCanvasPreview = (animFrame = null) => {
    const canvas = $("preview-canvas");
    const badge = $("canvas-dims-badge");
    let width;
    let height;
    if (animFrame) {
      width = Math.max(320, Number(state.videoWidth) || 1280);
      height = Math.max(240, Number(state.videoHeight) || 720);
    } else {
      const dims = NS.Exporters.getScreenshotDimensions(state, customThemes);
      width = dims.width;
      height = dims.height;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxPreviewEdge = 1280;
    const fitScale = Math.min(dpr, maxPreviewEdge / Math.max(width, height));
    const pw = Math.round(width * fitScale);
    const ph = Math.round(height * fitScale);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    NS.Renderer.renderScene(ctx, state, {
      width,
      height,
      scale: fitScale,
      animFrame,
      customThemes,
      assets,
      isPreview: true,
      checkerboardForTransparent: true,
    });
    const exportScale = animFrame ? 1 : state.exportScale;
    badge.textContent = `${Math.round(width * exportScale)} × ${Math.round(height * exportScale)} px${animFrame ? ` • ${state.videoFps} FPS` : ` (${exportScale}×)`}`;
  };

  const updatePreview = () => {
    updateDomEditor();
    if (state.view === "animation") {
      rebuildAnimSchedule();
      drawCurrentAnimFrame();
    } else if (forceCanvasInScreenshot && state.view === "screenshot") {
      renderCanvasPreview(null);
    }
  };

  // ---------- Animation Playback Engine ----------
  const rebuildAnimSchedule = () => {
    anim.schedule = NS.Renderer.buildAnimationSchedule(state.code, state);
    if (anim.timeMs > anim.schedule.totalDuration) anim.timeMs = anim.schedule.totalDuration;
    $("anim-time-total").textContent = fmtTime(anim.schedule.totalDuration);
  };

  const drawCurrentAnimFrame = () => {
    if (!anim.schedule) rebuildAnimSchedule();
    const frame = NS.Renderer.sampleSchedule(anim.schedule, anim.timeMs);
    renderCanvasPreview(frame);
    $("anim-time-cur").textContent = fmtTime(frame.timeMs);
    $("anim-scrubber").value = String(Math.round(frame.progress * 1000));
  };

  const animLoop = (now) => {
    if (!anim.playing) return;
    const dt = Math.min(100, Math.max(0, now - anim.lastTick));
    anim.lastTick = now;
    anim.timeMs += dt;
    if (anim.timeMs >= anim.schedule.totalDuration) {
      if (state.animLoop) {
        anim.timeMs = 0;
      } else {
        anim.timeMs = anim.schedule.totalDuration;
        drawCurrentAnimFrame();
        pauseAnimation();
        return;
      }
    }
    drawCurrentAnimFrame();
    anim.rafId = requestAnimationFrame(animLoop);
  };

  const playAnimation = () => {
    if (!anim.schedule) rebuildAnimSchedule();
    if (anim.timeMs >= anim.schedule.totalDuration - 20) anim.timeMs = 0;
    anim.playing = true;
    anim.lastTick = performance.now();
    $("anim-play-btn").textContent = "Pause";
    anim.rafId = requestAnimationFrame(animLoop);
  };

  const pauseAnimation = () => {
    anim.playing = false;
    if (anim.rafId !== null) {
      cancelAnimationFrame(anim.rafId);
      anim.rafId = null;
    }
    $("anim-play-btn").textContent = "Play";
  };

  const restartAnimation = () => {
    anim.timeMs = 0;
    drawCurrentAnimFrame();
    playAnimation();
  };

  const stopAnimation = () => {
    pauseAnimation();
    anim.timeMs = 0;
    drawCurrentAnimFrame();
  };

  // ---------- Controls Sync ----------
  const syncThemeColorInputs = () => {
    const theme = NS.getEffectiveTheme(state, customThemes);
    const toHex = (val, fallback = "#1e1f29") =>
      typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
    ["editorBg", "fg", "kw", "str", "fn", "com", "cursor", "activeLine"].forEach((key) => {
      const el = $(`tc-${key}`);
      if (el) el.value = toHex(theme[key], "#2e3440");
    });
  };

  const syncControlsFromState = () => {
    document.documentElement.setAttribute("data-ui-theme", state.uiTheme);
    $("ui-theme-btn").textContent = state.uiTheme === "dark" ? "Light" : "Dark";
    $("lang-select").value = state.lang;
    syncLangLabel();
    $("theme-select").value = state.themeId;
    $("font-select").value = state.fontId;
    $("font-color-mode").value = state.fontColorMode || "auto";
    $("font-color-picker").value = state.fontColorCustom || "#ffffff";
    $("google-fonts-toggle").checked = Boolean(state.loadGoogleFonts);
    $("fontsize-range").value = state.fontSize;
    $("fontsize-val").textContent = `${state.fontSize}px`;
    $("lineheight-range").value = state.lineHeight;
    $("lineheight-val").textContent = Number(state.lineHeight).toFixed(2);
    $("window-style-select").value = state.windowStyle;
    $("filename-input").value = state.filename;
    $("padding-range").value = state.padding;
    $("padding-val").textContent = `${state.padding}px`;
    $("radius-range").value = state.borderRadius;
    $("radius-val").textContent = `${state.borderRadius}px`;
    $("shadow-range").value = state.shadow;
    $("shadow-val").textContent = String(state.shadow);
    $("toggle-lines").checked = state.showLineNumbers;
    $("toggle-header").checked = state.showHeader;
    $("toggle-active-line").checked = state.highlightActiveLine;

    // Background tabs
    const effectiveTab = state.bgMode === "radial" ? "linear" : state.bgMode;
    document.querySelectorAll("#bg-mode-tabs .seg").forEach((b) =>
      b.classList.toggle("active", b.dataset.bgMode === effectiveTab)
    );
    ["preset", "solid", "linear", "image"].forEach((m) => {
      $(`bg-panel-${m}`).hidden = effectiveTab !== m;
    });
    document.querySelectorAll("#bg-swatches .swatch").forEach((s) =>
      s.classList.toggle("active", state.bgMode === "preset" && s.dataset.bgId === state.bgPresetId)
    );
    $("bg-solid-color").value = state.bgSolid;
    $("bg-solid-val").textContent = state.bgSolid;
    $("custom-c1").value = state.bgCustomC1;
    $("custom-c2").value = state.bgCustomC2;
    $("custom-angle").value = state.bgCustomAngle;
    $("custom-angle-val").textContent = `${state.bgCustomAngle}°`;
    $("bg-radial-toggle").checked = state.bgMode === "radial";
    $("bg-pattern-select").value = state.bgPattern;
    $("bg-image-fit").value = state.bgImageFit;
    $("bg-image-pos").value = state.bgImagePos;
    $("bg-blur-range").value = state.bgBlur;
    $("bg-blur-val").textContent = `${state.bgBlur}px`;

    // Screenshot export
    $("aspect-select").value = state.aspectPreset;
    $("custom-dims-row").hidden = state.aspectPreset !== "custom";
    $("custom-w").value = state.customWidth;
    $("custom-h").value = state.customHeight;
    document.querySelectorAll("#scale-tabs .seg").forEach((b) =>
      b.classList.toggle("active", Number(b.dataset.scale) === Number(state.exportScale))
    );

    // Animation controls
    $("anim-mode-select").value = state.animMode;
    $("anim-speed-select").value = state.animSpeedPreset;
    $("anim-cps").value = state.animCps;
    $("anim-cps-val").textContent = String(state.animCps);
    $("anim-linedelay").value = state.animLineDelay;
    $("anim-linedelay-val").textContent = String(state.animLineDelay);
    $("anim-init-delay").value = state.animInitialDelay;
    $("anim-end-hold").value = state.animEndHold;
    $("anim-start-line").value = state.animStartLine;
    $("cursor-style-select").value = state.cursorStyle;
    $("cursor-visible").checked = state.cursorVisible;
    $("cursor-blink").checked = state.cursorBlink;
    $("anim-fade").checked = state.animFadeIn;
    $("anim-zoom").checked = state.animZoom;
    $("anim-camera").checked = state.animCamera;
    $("anim-active-line").checked = state.animActiveLine;
    $("anim-autoscroll").checked = state.animAutoScroll;
    $("anim-prompt").checked = state.animPrompt;
    $("anim-glow").checked = state.animGlow;
    $("anim-loop-quick").checked = state.animLoop;

    // Video settings
    $("video-preset-select").value = state.videoPreset;
    $("video-w").value = state.videoWidth;
    $("video-h").value = state.videoHeight;
    $("video-format-select").value = state.videoFormat;
    $("video-fps-select").value = String(state.videoFps);
    $("video-title").value = state.videoTitle;
    $("video-subtitle").value = state.videoSubtitle;
    $("video-intro-ms").value = state.videoIntroDuration;
    $("video-outro-ms").value = state.videoOutroDuration;
    $("video-margin").value = state.videoSafeMargin;
    $("video-margin-val").textContent = `${state.videoSafeMargin}px`;
    $("gif-opts").hidden = state.videoFormat !== "gif";
    $("gif-loop").checked = state.gifLoop;
    $("gif-transparent").checked = state.gifTransparent;

    // Watermark & privacy
    $("watermark-enabled").checked = state.watermarkEnabled;
    $("watermark-text").value = state.watermarkText;
    $("watermark-pos").value = state.watermarkPosition;
    $("watermark-opacity").value = state.watermarkOpacity;
    $("save-draft-toggle").checked = Boolean(state.saveDraftLocally);

    syncThemeColorInputs();
  };

  // ---------- Codec Detection Display ----------
  const renderCodecHint = () => {
    const f = NS.Exporters.detectSupportedVideoFormats();
    const hint = $("codec-hint");
    if (state.videoFormat === "gif") {
      hint.textContent = "Built-in GIF89a encoder (local, capped at 840px edge for speed).";
    } else if (state.videoFormat === "mp4") {
      hint.textContent = f.mp4
        ? `Native MP4 supported (${f.mp4}).`
        : "MP4 recording unavailable in this browser; WebM fallback will be used.";
    } else {
      hint.textContent = f.webm
        ? `Native WebM ready (${f.webm}).`
        : "WebM MediaRecorder unavailable in this browser. Try GIF export.";
    }
  };

  const renderHelpCapabilities = () => {
    const wrap = $("help-capabilities");
    const f = NS.Exporters.detectSupportedVideoFormats();
    const rows = [
      ["PNG Export (1×–3×)", true],
      ["Canvas Capture Stream", typeof document.createElement("canvas").captureStream === "function"],
      ["WebM Recording", Boolean(f.webm)],
      ["MP4 Recording (native)", Boolean(f.mp4)],
      ["Animated GIF Encoder", true],
      ["Clipboard Image Copy", Boolean(navigator.clipboard && window.ClipboardItem)],
    ];
    wrap.replaceChildren();
    rows.forEach(([label, ok]) => {
      const div = document.createElement("div");
      div.style.display = "flex";
      div.style.justifyContent = "space-between";
      const k = document.createElement("span");
      k.textContent = label;
      const v = document.createElement("span");
      v.textContent = ok ? "Supported" : "Fallback / Unavailable";
      v.style.color = ok ? "var(--success)" : "var(--muted)";
      div.append(k, v);
      wrap.appendChild(div);
    });
  };

  // ---------- Template Library ----------
  const renderTemplates = () => {
    const cats = ["All", ...new Set(NS.TEMPLATES.map((t) => t.category))];
    const filterRow = $("template-filters");
    filterRow.replaceChildren();
    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pill${templateCategory === cat ? " active" : ""}`;
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        templateCategory = cat;
        renderTemplates();
      });
      filterRow.appendChild(btn);
    });

    const grid = $("template-grid");
    grid.replaceChildren();
    const list = templateCategory === "All"
      ? NS.TEMPLATES
      : NS.TEMPLATES.filter((t) => t.category === templateCategory);

    list.forEach((tpl) => {
      const card = document.createElement("article");
      card.className = "tpl-card";

      const prev = document.createElement("div");
      prev.className = "tpl-preview";
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 300;
      const tplState = Object.assign({}, state, tpl.patch, {
        code: state.code.split("\n").slice(0, 7).join("\n"),
        padding: 28,
        fontSize: 12,
        watermarkEnabled: false,
        videoTitle: tpl.patch.videoTitle || "",
        videoSubtitle: tpl.patch.videoSubtitle || "",
      });
      const ctx = c.getContext("2d");
      NS.Renderer.renderScene(ctx, tplState, {
        width: 480,
        height: 300,
        scale: 1,
        customThemes,
        assets: {},
        isPreview: true,
      });
      prev.appendChild(c);

      const body = document.createElement("div");
      body.className = "tpl-body";
      const meta = document.createElement("div");
      meta.className = "tpl-meta";
      const h3 = document.createElement("h3");
      h3.textContent = tpl.name;
      const badge = document.createElement("span");
      badge.className = "tpl-badge";
      badge.textContent = tpl.category;
      meta.append(h3, badge);

      const p = document.createElement("p");
      p.textContent = tpl.desc;

      const applyBtn = document.createElement("button");
      applyBtn.type = "button";
      applyBtn.className = "btn btn-secondary btn-sm";
      applyBtn.textContent = tpl.mode === "animation" ? "Apply to Animation Studio" : "Apply Template";
      applyBtn.addEventListener("click", () => {
        // Apply visual settings ONLY — never delete user's code!
        Object.assign(state, tpl.patch, { customThemeOverrides: {} });
        if (tpl.patch.videoPreset) {
          const vp = NS.VIDEO_PRESETS.find((v) => v.id === tpl.patch.videoPreset);
          if (vp && vp.id !== "custom") {
            state.videoWidth = vp.w;
            state.videoHeight = vp.h;
            state.videoSafeMargin = vp.safeMargin;
          }
        }
        syncControlsFromState();
        setView(tpl.mode === "animation" ? "animation" : "screenshot");
        persistPrefsDebounced();
        setStatus(`Applied "${tpl.name}" (code preserved).`, "ok");
      });

      body.append(meta, p, applyBtn);
      card.append(prev, body);
      grid.appendChild(card);
    });
  };

  // ---------- Saved Presets ----------
  const renderSavedPresets = () => {
    const wrap = $("saved-presets-list");
    wrap.replaceChildren();
    if (!savedPresets.length) {
      const note = document.createElement("p");
      note.className = "tiny-note";
      note.textContent = "No saved presets yet.";
      wrap.appendChild(note);
      return;
    }
    savedPresets.forEach((p) => {
      const row = document.createElement("div");
      row.className = "preset-row";
      const name = document.createElement("span");
      name.textContent = p.name;
      name.style.overflow = "hidden";
      name.style.textOverflow = "ellipsis";
      name.style.whiteSpace = "nowrap";

      const actions = document.createElement("div");
      actions.className = "row-gap";
      const applyBtn = document.createElement("button");
      applyBtn.type = "button";
      applyBtn.className = "btn btn-quiet";
      applyBtn.textContent = "Load";
      applyBtn.addEventListener("click", () => {
        Object.assign(state, p.patch);
        syncControlsFromState();
        updatePreview();
        setStatus(`Loaded preset "${p.name}".`, "ok");
      });
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-quiet";
      delBtn.textContent = "✕";
      delBtn.setAttribute("aria-label", `Delete preset ${p.name}`);
      delBtn.addEventListener("click", () => {
        savedPresets = NS.Storage.deletePreset(p.id);
        renderSavedPresets();
      });
      actions.append(applyBtn, delBtn);
      row.append(name, actions);
      wrap.appendChild(row);
    });
  };

  // ---------- Export Progress Modal ----------
  const openExportModal = (title, msg) => {
    $("export-modal-title").textContent = title;
    $("export-modal-msg").textContent = msg;
    $("export-progress-fill").style.width = "0%";
    $("export-progress-pct").textContent = "0%";
    $("export-modal").hidden = false;
  };
  const updateExportModal = (pct, msg) => {
    const p = Math.round(Math.max(0, Math.min(1, pct)) * 100);
    $("export-progress-fill").style.width = `${p}%`;
    $("export-progress-pct").textContent = `${p}%`;
    if (msg) $("export-modal-msg").textContent = msg;
  };
  const closeExportModal = () => {
    $("export-modal").hidden = true;
    currentExportAbort = null;
  };

  const handleExportPng = async (copyOnly = false) => {
    try {
      const { blob, width, height } = await NS.Exporters.exportPng(state, customThemes, assets);
      if (copyOnly) {
        if (!navigator.clipboard || !window.ClipboardItem) {
          throw new Error("Clipboard image copy not supported in this browser.");
        }
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setStatus(`Copied PNG (${width}×${height}).`, "ok");
      } else {
        const base = (state.filename || "flick-snapcode").replace(/\.[^/.]+$/, "");
        NS.Exporters.downloadBlob(blob, `${base}-${width}x${height}.png`);
        setStatus(`Downloaded PNG (${width}×${height}).`, "ok");
      }
    } catch (err) {
      setStatus(err.message || "PNG export failed.", "err");
    }
  };

  const handleExportAnimation = async () => {
    if (currentExportAbort) return;
    pauseAnimation();
    const controller = new AbortController();
    currentExportAbort = controller;
    const base = (state.filename || "flick-snapcode").replace(/\.[^/.]+$/, "");

    try {
      if (state.videoFormat === "gif") {
        openExportModal("Exporting Animated GIF", "Capturing frames locally...");
        const res = await NS.Exporters.exportGif(state, customThemes, assets, {
          signal: controller.signal,
          onProgress: updateExportModal,
        });
        NS.Exporters.downloadBlob(res.blob, `${base}.gif`);
        setStatus(`GIF saved (${res.width}×${res.height}, ${res.frameCount} frames).`, "ok");
      } else {
        openExportModal(
          `Exporting ${state.videoFormat.toUpperCase()} Video`,
          "Recording animation canvas in real time..."
        );
        const res = await NS.Exporters.exportVideo(state, customThemes, assets, {
          signal: controller.signal,
          onProgress: updateExportModal,
        });
        NS.Exporters.downloadBlob(res.blob, `${base}.${res.ext}`);
        setStatus(
          res.usedFallback
            ? `MP4 unavailable — saved WebM (${res.width}×${res.height}).`
            : `Saved ${res.ext.toUpperCase()} (${res.width}×${res.height}, ${res.fps} FPS).`,
          "ok"
        );
      }
    } catch (err) {
      if (err.message === "Export cancelled.") setStatus("Export cancelled.", "");
      else setStatus(`Export failed: ${err.message}`, "err");
    } finally {
      closeExportModal();
    }
  };

  // ---------- OCR Helper ----------
  const handleOcrFile = async (file) => {
    const btn = $("ocr-btn");
    btn.disabled = true;
    btn.textContent = "Extracting...";
    setStatus("Loading local OCR engine...", "");
    try {
      const cleaned = await NS.Exporters.runOcr(file, (p) => {
        const pct = Math.round(p * 100);
        btn.textContent = `Extracting ${pct}%`;
        setStatus(`Extracting text locally... ${pct}%`);
      });
      if (!cleaned) {
        setStatus("No readable text found in image.", "err");
        return;
      }
      const det = NS.Syntax.detectLanguage(cleaned, state.lang);
      state.code = cleaned;
      state.lang = det.lang;
      state.filename = `extracted.${det.ext}`;
      pushHistory(state.code);
      syncControlsFromState();
      if (state.view !== "screenshot" && state.view !== "animation") setView("screenshot");
      else updatePreview();
      persistPrefsDebounced();
      setStatus(`Extracted locally (${det.lang.toUpperCase()}).`, "ok");
    } catch (err) {
      setStatus(err.message || "OCR failed.", "err");
    } finally {
      btn.disabled = false;
      btn.textContent = "Import Image";
      $("ocr-file").value = "";
    }
  };

  // ---------- Find & Replace ----------
  const updateFindCount = () => {
    const q = $("find-input").value;
    if (!q) {
      $("find-count").textContent = "";
      return;
    }
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = state.code.match(new RegExp(escaped, "gi"));
    $("find-count").textContent = `${matches ? matches.length : 0} found`;
  };

  // ---------- Bind All Events ----------
  const bindEvents = () => {
    // Top nav
    $("brand-home-btn").addEventListener("click", () => setView("home"));
    document.querySelectorAll(".nav-tab, [data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.view || btn.dataset.goto));
    });
    $("home-ocr-btn").addEventListener("click", () => $("ocr-file").click());

    $("ui-theme-btn").addEventListener("click", () => {
      state.uiTheme = state.uiTheme === "dark" ? "light" : "dark";
      syncControlsFromState();
      persistPrefsDebounced();
    });

    $("top-export-btn").addEventListener("click", () => {
      if (state.view === "animation") handleExportAnimation();
      else handleExportPng(false);
    });

    // Mobile settings drawer toggle
    $("mobile-settings-toggle").addEventListener("click", () => {
      const open = $("left-sidebar").classList.toggle("mobile-open");
      $("mobile-settings-toggle").classList.toggle("active", open);
      $("mobile-settings-toggle").textContent = open ? "Hide Settings" : "Customize Settings";
    });

    // Stage "More" tools popover menu
    const moreBtn = $("more-tools-btn");
    const moreMenu = $("more-tools-menu");
    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = moreMenu.hidden;
      moreMenu.hidden = !willOpen;
      moreBtn.setAttribute("aria-expanded", String(willOpen));
    });
    moreMenu.addEventListener("click", () => {
      moreMenu.hidden = true;
      moreBtn.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("click", (e) => {
      if (!$("more-menu-wrap").contains(e.target)) {
        moreMenu.hidden = true;
        moreBtn.setAttribute("aria-expanded", "false");
      }
    });

    // Language custom dropdown
    $("lang-trigger").addEventListener("click", () => {
      if ($("lang-menu").hidden) openLangMenu();
      else closeLangMenu();
    });
    $("lang-search").addEventListener("input", (e) => renderLangOptions(e.target.value));
    $("lang-search").addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLangMenu();
    });
    document.addEventListener("click", (e) => {
      if (!$("lang-dropdown").contains(e.target)) closeLangMenu();
    });

    // Theme & Font
    $("theme-select").addEventListener("change", (e) => {
      state.themeId = e.target.value;
      state.customThemeOverrides = {};
      syncThemeColorInputs();
      updatePreview();
      persistPrefsDebounced();
    });
    $("font-select").addEventListener("change", (e) => {
      state.fontId = e.target.value;
      updatePreview();
      persistPrefsDebounced();
    });
    $("font-color-mode").addEventListener("change", (e) => {
      state.fontColorMode = e.target.value;
      updatePreview();
      persistPrefsDebounced();
    });
    $("font-color-picker").addEventListener("input", (e) => {
      state.fontColorMode = "custom";
      state.fontColorCustom = e.target.value;
      $("font-color-mode").value = "custom";
      updatePreview();
      persistPrefsDebounced();
    });
    $("google-fonts-toggle").addEventListener("change", (e) => {
      state.loadGoogleFonts = e.target.checked;
      if (state.loadGoogleFonts) maybeLoadGoogleFont(state.fontId);
      persistPrefsDebounced();
      setTimeout(updatePreview, 350);
    });

    $("fontsize-range").addEventListener("input", (e) => {
      state.fontSize = Number(e.target.value);
      $("fontsize-val").textContent = `${state.fontSize}px`;
      updatePreview();
      persistPrefsDebounced();
    });
    $("lineheight-range").addEventListener("input", (e) => {
      state.lineHeight = Number(e.target.value);
      $("lineheight-val").textContent = state.lineHeight.toFixed(2);
      updatePreview();
      persistPrefsDebounced();
    });

    // Custom theme color overrides
    ["editorBg", "fg", "kw", "str", "fn", "com", "cursor", "activeLine"].forEach((key) => {
      $(`tc-${key}`).addEventListener("input", (e) => {
        state.customThemeOverrides = Object.assign({}, state.customThemeOverrides, { [key]: e.target.value });
        updatePreview();
      });
    });
    $("save-theme-btn").addEventListener("click", () => {
      const name = $("custom-theme-name").value;
      const merged = NS.getEffectiveTheme(state, customThemes);
      const res = NS.Storage.saveCustomTheme(name, merged);
      if (!res.ok) return setStatus(res.error, "err");
      customThemes = res.list;
      state.themeId = res.item.id;
      state.customThemeOverrides = {};
      $("custom-theme-name").value = "";
      populateThemes();
      setStatus(`Saved theme "${res.item.name}".`, "ok");
    });
    $("reset-theme-btn").addEventListener("click", () => {
      state.customThemeOverrides = {};
      syncThemeColorInputs();
      updatePreview();
    });

    // Window & Frame
    $("window-style-select").addEventListener("change", (e) => {
      state.windowStyle = e.target.value;
      updatePreview();
      persistPrefsDebounced();
    });
    $("filename-input").addEventListener("input", (e) => {
      state.filename = e.target.value;
      updatePreview();
    });
    $("padding-range").addEventListener("input", (e) => {
      state.padding = Number(e.target.value);
      $("padding-val").textContent = `${state.padding}px`;
      updatePreview();
      persistPrefsDebounced();
    });
    $("radius-range").addEventListener("input", (e) => {
      state.borderRadius = Number(e.target.value);
      $("radius-val").textContent = `${state.borderRadius}px`;
      updatePreview();
      persistPrefsDebounced();
    });
    $("shadow-range").addEventListener("input", (e) => {
      state.shadow = Number(e.target.value);
      $("shadow-val").textContent = String(state.shadow);
      updatePreview();
      persistPrefsDebounced();
    });
    $("toggle-lines").addEventListener("change", (e) => {
      state.showLineNumbers = e.target.checked;
      updatePreview();
    });
    $("toggle-header").addEventListener("change", (e) => {
      state.showHeader = e.target.checked;
      updatePreview();
    });
    $("toggle-active-line").addEventListener("change", (e) => {
      state.highlightActiveLine = e.target.checked;
      updatePreview();
    });

    // Background Studio
    document.querySelectorAll("#bg-mode-tabs .seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.bgMode;
        state.bgMode = mode === "linear" && $("bg-radial-toggle").checked ? "radial" : mode;
        syncControlsFromState();
        updatePreview();
        persistPrefsDebounced();
      });
    });
    $("bg-solid-color").addEventListener("input", (e) => {
      state.bgMode = "solid";
      state.bgSolid = e.target.value;
      $("bg-solid-val").textContent = state.bgSolid;
      updatePreview();
      persistPrefsDebounced();
    });
    const onCustomGrad = () => {
      state.bgMode = $("bg-radial-toggle").checked ? "radial" : "linear";
      state.bgCustomC1 = $("custom-c1").value;
      state.bgCustomC2 = $("custom-c2").value;
      state.bgCustomAngle = Number($("custom-angle").value);
      $("custom-angle-val").textContent = `${state.bgCustomAngle}°`;
      updatePreview();
      persistPrefsDebounced();
    };
    ["custom-c1", "custom-c2", "custom-angle", "bg-radial-toggle"].forEach((id) =>
      $(id).addEventListener("input", onCustomGrad)
    );
    $("bg-pattern-select").addEventListener("change", (e) => {
      state.bgPattern = e.target.value;
      updatePreview();
      persistPrefsDebounced();
    });
    $("bg-image-btn").addEventListener("click", () => $("bg-image-file").click());
    $("bg-image-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { img, dataUrl } = await loadImageFromFile(file);
        assets.bgImage = img;
        state.bgImageUrl = dataUrl;
        state.bgMode = "image";
        syncControlsFromState();
        updatePreview();
        setStatus("Background image loaded locally.", "ok");
      } catch (err) {
        setStatus(err.message, "err");
      }
    });
    $("bg-image-clear-btn").addEventListener("click", () => {
      assets.bgImage = null;
      state.bgImageUrl = "";
      state.bgMode = "preset";
      syncControlsFromState();
      updatePreview();
    });
    $("bg-image-fit").addEventListener("change", (e) => { state.bgImageFit = e.target.value; updatePreview(); });
    $("bg-image-pos").addEventListener("change", (e) => { state.bgImagePos = e.target.value; updatePreview(); });
    $("bg-blur-range").addEventListener("input", (e) => {
      state.bgBlur = Number(e.target.value);
      $("bg-blur-val").textContent = `${state.bgBlur}px`;
      updatePreview();
    });

    // Code Editor Input, Tab, Auto-indent, Undo/Redo
    const ta = $("code-input");
    ta.addEventListener("input", () => {
      state.code = ta.value;
      updateDomEditor();
      updateFindCount();
      clearTimeout(history.pushTimer);
      history.pushTimer = setTimeout(() => {
        pushHistory(state.code);
        persistPrefsDebounced();
      }, 280);
    });
    ta.addEventListener("click", updateActiveLineIndicator);
    ta.addEventListener("keyup", updateActiveLineIndicator);
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const val = ta.value;
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf("\n", start - 1) + 1;
          if (val.slice(lineStart, lineStart + 2) === "  ") {
            ta.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
            ta.selectionStart = Math.max(lineStart, start - 2);
            ta.selectionEnd = Math.max(lineStart, end - 2);
          }
        } else {
          ta.value = val.slice(0, start) + "  " + val.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 2;
        }
        state.code = ta.value;
        pushHistory(state.code);
        updateDomEditor();
      } else if (e.key === "Enter") {
        const start = ta.selectionStart;
        const lineStart = ta.value.lastIndexOf("\n", start - 1) + 1;
        const curLine = ta.value.slice(lineStart, start);
        const indentMatch = curLine.match(/^\s*/);
        let indent = indentMatch ? indentMatch[0] : "";
        if (/[{(\[:]$/.test(curLine.trim())) indent += "  ";
        if (indent) {
          e.preventDefault();
          const end = ta.selectionEnd;
          ta.value = ta.value.slice(0, start) + "\n" + indent + ta.value.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 1 + indent.length;
          state.code = ta.value;
          pushHistory(state.code);
          updateDomEditor();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        $("find-bar").hidden = false;
        $("find-input").focus();
      }
    });

    // Editor toolbar actions
    $("ocr-btn").addEventListener("click", () => $("ocr-file").click());
    $("ocr-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) handleOcrFile(file);
    });
    $("import-text-btn").addEventListener("click", () => $("text-file").click());
    $("text-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.code = String(reader.result || "").replace(/\r\n/g, "\n");
        state.filename = file.name;
        const det = NS.Syntax.detectLanguage(state.code, state.lang);
        state.lang = det.lang;
        pushHistory(state.code);
        syncControlsFromState();
        updatePreview();
        setStatus(`Opened ${file.name}.`, "ok");
      };
      reader.readAsText(file);
      e.target.value = "";
    });
    $("sample-btn").addEventListener("click", () => {
      const s = NS.SAMPLES[sampleIdx % NS.SAMPLES.length];
      sampleIdx++;
      state.lang = s.lang;
      state.filename = s.filename;
      state.code = s.code;
      pushHistory(state.code);
      syncControlsFromState();
      updatePreview();
      setStatus(`Loaded ${s.filename}.`, "ok");
    });
    $("undo-btn").addEventListener("click", () => {
      if (history.index > 0) {
        history.index--;
        state.code = history.stack[history.index];
        updatePreview();
      }
    });
    $("redo-btn").addEventListener("click", () => {
      if (history.index < history.stack.length - 1) {
        history.index++;
        state.code = history.stack[history.index];
        updatePreview();
      }
    });
    $("preview-toggle-btn").addEventListener("click", () => {
      forceCanvasInScreenshot = !forceCanvasInScreenshot;
      updateCanvasPreviewMode(forceCanvasInScreenshot);
      if (forceCanvasInScreenshot) renderCanvasPreview(null);
      else updateDomEditor();
    });
    $("copy-code-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(state.code);
        setStatus("Code copied.", "ok");
      } catch {
        setStatus("Clipboard blocked by browser.", "err");
      }
    });
    $("paste-code-btn").addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          state.code = text.replace(/\r\n/g, "\n");
          const det = NS.Syntax.detectLanguage(state.code, state.lang);
          state.lang = det.lang;
          pushHistory(state.code);
          syncControlsFromState();
          updatePreview();
          setStatus("Pasted from clipboard.", "ok");
        }
      } catch {
        setStatus("Clipboard read blocked — press Ctrl+V.", "err");
      }
    });
    $("clear-code-btn").addEventListener("click", () => {
      state.code = "";
      pushHistory("");
      updatePreview();
      setStatus("Editor cleared.", "");
    });

    // Find & Replace
    $("find-toggle-btn").addEventListener("click", () => {
      $("find-bar").hidden = !$("find-bar").hidden;
      if (!$("find-bar").hidden) $("find-input").focus();
    });
    $("find-close-btn").addEventListener("click", () => { $("find-bar").hidden = true; });
    $("find-input").addEventListener("input", updateFindCount);
    $("replace-one-btn").addEventListener("click", () => {
      const q = $("find-input").value;
      if (!q) return;
      const rep = $("replace-input").value;
      const idx = state.code.indexOf(q);
      if (idx === -1) return setStatus("No match found.", "");
      state.code = state.code.slice(0, idx) + rep + state.code.slice(idx + q.length);
      pushHistory(state.code);
      updatePreview();
      updateFindCount();
    });
    $("replace-all-btn").addEventListener("click", () => {
      const q = $("find-input").value;
      if (!q) return;
      const rep = $("replace-input").value;
      state.code = state.code.split(q).join(rep);
      pushHistory(state.code);
      updatePreview();
      updateFindCount();
      setStatus("Replaced all matches.", "ok");
    });

    // Drag & Drop OCR onto studio stage
    const stage = $("canvas-stage");
    ["dragenter", "dragover"].forEach((ev) => {
      stage.addEventListener(ev, (e) => {
        e.preventDefault();
        stage.classList.add("drag-active");
      });
    });
    ["dragleave", "drop"].forEach((ev) => {
      stage.addEventListener(ev, (e) => {
        e.preventDefault();
        stage.classList.remove("drag-active");
      });
    });
    stage.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (file.type.startsWith("image/")) handleOcrFile(file);
    });

    // Screenshot export panel
    $("aspect-select").addEventListener("change", (e) => {
      state.aspectPreset = e.target.value;
      $("custom-dims-row").hidden = state.aspectPreset !== "custom";
      if (forceCanvasInScreenshot) renderCanvasPreview(null);
    });
    $("custom-w").addEventListener("input", (e) => {
      state.customWidth = Number(e.target.value) || 1280;
      if (forceCanvasInScreenshot) renderCanvasPreview(null);
    });
    $("custom-h").addEventListener("input", (e) => {
      state.customHeight = Number(e.target.value) || 720;
      if (forceCanvasInScreenshot) renderCanvasPreview(null);
    });
    document.querySelectorAll("#scale-tabs .seg").forEach((b) => {
      b.addEventListener("click", () => {
        state.exportScale = Number(b.dataset.scale);
        document.querySelectorAll("#scale-tabs .seg").forEach((x) =>
          x.classList.toggle("active", x === b)
        );
        if (forceCanvasInScreenshot) renderCanvasPreview(null);
      });
    });
    $("copy-png-btn").addEventListener("click", () => handleExportPng(true));

    // Animation controls
    $("anim-play-btn").addEventListener("click", () => {
      if (anim.playing) pauseAnimation();
      else playAnimation();
    });
    $("anim-restart-btn").addEventListener("click", restartAnimation);
    $("anim-stop-btn").addEventListener("click", stopAnimation);
    $("anim-scrubber").addEventListener("input", (e) => {
      pauseAnimation();
      if (!anim.schedule) rebuildAnimSchedule();
      anim.timeMs = (Number(e.target.value) / 1000) * anim.schedule.totalDuration;
      drawCurrentAnimFrame();
    });
    $("anim-loop-quick").addEventListener("change", (e) => { state.animLoop = e.target.checked; });

    const onAnimCfg = () => {
      if (state.view === "animation") {
        rebuildAnimSchedule();
        drawCurrentAnimFrame();
      }
    };
    $("anim-mode-select").addEventListener("change", (e) => { state.animMode = e.target.value; onAnimCfg(); });
    $("anim-speed-select").addEventListener("change", (e) => {
      state.animSpeedPreset = e.target.value;
      const sp = NS.SPEED_PRESETS[state.animSpeedPreset];
      if (sp && state.animSpeedPreset !== "custom") {
        state.animCps = sp.cps;
        state.animLineDelay = sp.lineDelay;
        $("anim-cps").value = sp.cps;
        $("anim-cps-val").textContent = String(sp.cps);
        $("anim-linedelay").value = sp.lineDelay;
        $("anim-linedelay-val").textContent = String(sp.lineDelay);
      }
      onAnimCfg();
    });
    $("anim-cps").addEventListener("input", (e) => {
      state.animCps = Number(e.target.value);
      state.animSpeedPreset = "custom";
      $("anim-speed-select").value = "custom";
      $("anim-cps-val").textContent = String(state.animCps);
      onAnimCfg();
    });
    $("anim-linedelay").addEventListener("input", (e) => {
      state.animLineDelay = Number(e.target.value);
      state.animSpeedPreset = "custom";
      $("anim-speed-select").value = "custom";
      $("anim-linedelay-val").textContent = String(state.animLineDelay);
      onAnimCfg();
    });
    $("anim-init-delay").addEventListener("input", (e) => { state.animInitialDelay = Number(e.target.value) || 0; onAnimCfg(); });
    $("anim-end-hold").addEventListener("input", (e) => { state.animEndHold = Number(e.target.value) || 1200; onAnimCfg(); });
    $("anim-start-line").addEventListener("input", (e) => { state.animStartLine = Math.max(1, Number(e.target.value) || 1); onAnimCfg(); });
    $("cursor-style-select").addEventListener("change", (e) => { state.cursorStyle = e.target.value; onAnimCfg(); });
    $("cursor-visible").addEventListener("change", (e) => { state.cursorVisible = e.target.checked; onAnimCfg(); });
    $("cursor-blink").addEventListener("change", (e) => { state.cursorBlink = e.target.checked; onAnimCfg(); });
    $("anim-fade").addEventListener("change", (e) => { state.animFadeIn = e.target.checked; onAnimCfg(); });
    $("anim-zoom").addEventListener("change", (e) => { state.animZoom = e.target.checked; onAnimCfg(); });
    $("anim-camera").addEventListener("change", (e) => { state.animCamera = e.target.checked; onAnimCfg(); });
    $("anim-active-line").addEventListener("change", (e) => { state.animActiveLine = e.target.checked; onAnimCfg(); });
    $("anim-autoscroll").addEventListener("change", (e) => { state.animAutoScroll = e.target.checked; onAnimCfg(); });
    $("anim-prompt").addEventListener("change", (e) => { state.animPrompt = e.target.checked; onAnimCfg(); });
    $("anim-glow").addEventListener("change", (e) => { state.animGlow = e.target.checked; onAnimCfg(); });

    // Video & GIF Export settings
    $("video-preset-select").addEventListener("change", (e) => {
      state.videoPreset = e.target.value;
      const p = NS.VIDEO_PRESETS.find((v) => v.id === state.videoPreset);
      if (p && p.id !== "custom") {
        state.videoWidth = p.w;
        state.videoHeight = p.h;
        state.videoSafeMargin = p.safeMargin;
        $("video-w").value = p.w;
        $("video-h").value = p.h;
        $("video-margin").value = p.safeMargin;
        $("video-margin-val").textContent = `${p.safeMargin}px`;
      }
      onAnimCfg();
    });
    $("video-w").addEventListener("input", (e) => { state.videoWidth = Number(e.target.value) || 1280; onAnimCfg(); });
    $("video-h").addEventListener("input", (e) => { state.videoHeight = Number(e.target.value) || 720; onAnimCfg(); });
    $("video-format-select").addEventListener("change", (e) => {
      state.videoFormat = e.target.value;
      $("gif-opts").hidden = state.videoFormat !== "gif";
      renderCodecHint();
    });
    $("video-fps-select").addEventListener("change", (e) => { state.videoFps = Number(e.target.value); onAnimCfg(); });
    $("video-title").addEventListener("input", (e) => { state.videoTitle = e.target.value; onAnimCfg(); });
    $("video-subtitle").addEventListener("input", (e) => { state.videoSubtitle = e.target.value; onAnimCfg(); });
    $("video-intro-ms").addEventListener("input", (e) => { state.videoIntroDuration = Number(e.target.value) || 0; onAnimCfg(); });
    $("video-outro-ms").addEventListener("input", (e) => { state.videoOutroDuration = Number(e.target.value) || 0; onAnimCfg(); });
    $("video-margin").addEventListener("input", (e) => {
      state.videoSafeMargin = Number(e.target.value);
      $("video-margin-val").textContent = `${state.videoSafeMargin}px`;
      onAnimCfg();
    });
    $("gif-loop").addEventListener("change", (e) => { state.gifLoop = e.target.checked; });
    $("gif-transparent").addEventListener("change", (e) => { state.gifTransparent = e.target.checked; });
    $("export-video-btn").addEventListener("click", handleExportAnimation);
    $("export-cancel-btn").addEventListener("click", () => {
      if (currentExportAbort) currentExportAbort.abort();
    });

    // Watermark & Logo
    $("watermark-enabled").addEventListener("change", (e) => { state.watermarkEnabled = e.target.checked; updatePreview(); });
    $("watermark-text").addEventListener("input", (e) => { state.watermarkText = e.target.value; updatePreview(); });
    $("watermark-pos").addEventListener("change", (e) => { state.watermarkPosition = e.target.value; updatePreview(); });
    $("watermark-opacity").addEventListener("input", (e) => { state.watermarkOpacity = Number(e.target.value); updatePreview(); });
    $("logo-upload-btn").addEventListener("click", () => $("logo-file").click());
    $("logo-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { img, dataUrl } = await loadImageFromFile(file);
        assets.logoImage = img;
        state.logoDataUrl = dataUrl;
        updatePreview();
        setStatus("Logo uploaded locally.", "ok");
      } catch (err) {
        setStatus(err.message, "err");
      }
    });
    $("logo-clear-btn").addEventListener("click", () => {
      assets.logoImage = null;
      state.logoDataUrl = "";
      updatePreview();
    });

    // Presets & Privacy
    $("save-preset-btn").addEventListener("click", () => {
      const name = $("preset-name-input").value;
      const patch = {
        themeId: state.themeId,
        customThemeOverrides: state.customThemeOverrides,
        fontId: state.fontId,
        fontSize: state.fontSize,
        lineHeight: state.lineHeight,
        windowStyle: state.windowStyle,
        padding: state.padding,
        borderRadius: state.borderRadius,
        shadow: state.shadow,
        bgMode: state.bgMode,
        bgPresetId: state.bgPresetId,
        bgSolid: state.bgSolid,
        bgCustomC1: state.bgCustomC1,
        bgCustomC2: state.bgCustomC2,
        bgCustomAngle: state.bgCustomAngle,
        bgPattern: state.bgPattern,
        animMode: state.animMode,
        animCps: state.animCps,
        animLineDelay: state.animLineDelay,
        cursorStyle: state.cursorStyle,
      };
      const res = NS.Storage.savePreset(name, state.view, patch);
      if (!res.ok) return setStatus(res.error, "err");
      savedPresets = res.list;
      $("preset-name-input").value = "";
      renderSavedPresets();
      setStatus(`Saved preset "${res.item.name}".`, "ok");
    });

    $("save-draft-toggle").addEventListener("change", (e) => {
      state.saveDraftLocally = e.target.checked;
      if (state.saveDraftLocally) NS.Storage.saveDraft(state);
      else NS.Storage.clearDraft();
      persistPrefsDebounced();
    });

    $("reset-settings-btn").addEventListener("click", () => {
      const keepCode = state.code;
      const keepLang = state.lang;
      const keepFile = state.filename;
      Object.assign(state, NS.DEFAULT_STATE, { code: keepCode, lang: keepLang, filename: keepFile });
      assets.bgImage = null;
      assets.logoImage = null;
      syncControlsFromState();
      updatePreview();
      setStatus("Settings reset (code preserved).", "ok");
    });

    $("clear-data-btn").addEventListener("click", () => {
      NS.Storage.clearAllLocalData();
      customThemes = [];
      savedPresets = [];
      state.saveDraftLocally = false;
      $("save-draft-toggle").checked = false;
      populateThemes();
      renderSavedPresets();
      setStatus("All local browser data deleted.", "ok");
    });

    // Help modal
    $("help-btn").addEventListener("click", () => {
      renderHelpCapabilities();
      $("help-modal").hidden = false;
    });
    $("help-close-btn").addEventListener("click", () => { $("help-modal").hidden = true; });
    $("help-modal").addEventListener("click", (e) => {
      if (e.target === $("help-modal")) $("help-modal").hidden = true;
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (e.key === "Escape") {
        $("help-modal").hidden = true;
        closeLangMenu();
        $("more-tools-menu").hidden = true;
        $("more-tools-btn").setAttribute("aria-expanded", "false");
        $("find-bar").hidden = true;
      } else if (
        e.code === "Space" &&
        state.view === "animation" &&
        tag !== "textarea" &&
        tag !== "input" &&
        tag !== "select"
      ) {
        e.preventDefault();
        if (anim.playing) pauseAnimation();
        else playAnimation();
      }
    });
  };

  // ---------- Boot ----------
  initStaticOptions();
  syncControlsFromState();
  renderSavedPresets();
  bindEvents();
  const initialView = ["home", "screenshot", "animation", "templates"].includes(state.view)
    ? state.view
    : "home";
  setView(initialView);
})();
