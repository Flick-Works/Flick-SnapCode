(() => {
  "use strict";

  const NS = (window.FlickSnapCode = window.FlickSnapCode || {});

  const roundRect = (ctx, x, y, w, h, r) => {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  // Deterministic pseudo-random jitter so typewriter export matches preview frame-for-frame
  const hashNum = (n) => {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const buildAnimationSchedule = (code, state) => {
    const safeCode = String(code ?? "");
    const lines = safeCode.split("\n");
    const startIdx = Math.max(0, Math.min(lines.length - 1, (Number(state.animStartLine) || 1) - 1));
    const introMs = Math.max(0, Number(state.videoIntroDuration) || 0);
    const outroMs = Math.max(0, Number(state.videoOutroDuration) || 0);
    // Keep typing crisp from character 1 — finish fade-in before line 1 types
    const fadeDur = 280;
    const initDelay = Math.max(state.animFadeIn ? fadeDur + 120 : 0, Number(state.animInitialDelay) || 0);
    const endHold = Math.max(200, Number(state.animEndHold) || 1500);
    const cps = Math.max(4, Number(state.animCps) || 20);
    const lineDelay = state.animLineDelay !== undefined ? Math.max(0, Number(state.animLineDelay)) : 0;
    const mode = state.animMode || "char";

    // Characters before startIdx appear immediately
    const preText = startIdx > 0 ? lines.slice(0, startIdx).join("\n") + "\n" : "";
    const animText = lines.slice(startIdx).join("\n");

    const steps = []; // { time, text, lineIdx, colIdx }
    let t = introMs + initDelay;

    if (mode === "instant") {
      steps.push({ time: introMs, text: safeCode, lineIdx: lines.length - 1, colIdx: (lines[lines.length - 1] || "").length, typing: false });
      const totalDuration = introMs + Math.max(1000, initDelay + endHold) + outroMs;
      return { steps, totalDuration, introMs, outroMs, typingEnd: introMs + initDelay, fullText: safeCode };
    }

    steps.push({ time: introMs, text: preText, lineIdx: startIdx, colIdx: 0, typing: false });

    if (mode === "line") {
      for (let i = startIdx; i < lines.length; i++) {
        const upTo = lines.slice(0, i + 1).join("\n");
        const dur = Math.max(120, lineDelay + (lines[i].length / cps) * 350);
        t += dur;
        steps.push({ time: t, text: upTo, lineIdx: i, colIdx: lines[i].length, typing: true });
      }
    } else if (mode === "word") {
      const tokens = animText.match(/(\S+|\s+)/g) || [];
      let built = preText;
      let li = startIdx;
      let ci = 0;
      for (const part of tokens) {
        built += part;
        const nls = part.split("\n");
        if (nls.length > 1) {
          li += nls.length - 1;
          ci = nls[nls.length - 1].length;
        } else {
          ci += part.length;
        }
        const isSpace = /^\s+$/.test(part);
        t += isSpace ? (part.includes("\n") ? lineDelay : 12) : Math.max(35, (part.length / cps) * 1450);
        steps.push({ time: t, text: built, lineIdx: li, colIdx: ci, typing: true });
      }
    } else {
      // char | typewriter | terminal | cursor-follow
      let built = preText;
      let li = startIdx;
      let ci = 0;
      const baseMs = 1000 / cps;
      for (let i = 0; i < animText.length; i++) {
        const ch = animText[i];
        built += ch;
        if (ch === "\n") {
          li++;
          ci = 0;
          t += mode === "terminal" ? Math.max(lineDelay, 220) : lineDelay;
        } else {
          ci++;
          let stepMs = baseMs;
          if (mode === "typewriter" || mode === "cursor-follow") {
            const jitter = 0.65 + hashNum(i + 1) * 0.75;
            stepMs = baseMs * jitter;
            if (";,.:{}".includes(ch)) stepMs += baseMs * 1.4;
          } else if (mode === "terminal") {
            stepMs = baseMs * (0.7 + hashNum(i + 3) * 0.55);
          }
          t += stepMs;
        }
        steps.push({ time: t, text: built, lineIdx: li, colIdx: ci, typing: true });
      }
    }

    const typingEnd = t;
    const totalDuration = typingEnd + endHold + outroMs;
    return { steps, totalDuration, introMs, outroMs, typingEnd, fullText: safeCode };
  };

  const sampleSchedule = (schedule, timeMs) => {
    const clamped = Math.max(0, Math.min(schedule.totalDuration, timeMs));
    const { steps, introMs, outroMs, typingEnd, totalDuration } = schedule;

    let phase = "typing";
    let overlayAlpha = 0;
    let overlayKind = "";
    if (introMs > 0 && clamped < introMs) {
      phase = "intro";
      overlayKind = "intro";
      const p = clamped / introMs;
      overlayAlpha = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1;
    } else if (outroMs > 0 && clamped > totalDuration - outroMs) {
      phase = "outro";
      overlayKind = "outro";
      const p = (clamped - (totalDuration - outroMs)) / outroMs;
      overlayAlpha = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1;
    } else if (clamped >= typingEnd) {
      phase = "hold";
    }

    // Binary search last step <= clamped
    let lo = 0;
    let hi = steps.length - 1;
    let idx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (steps[mid].time <= clamped) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    const cur = steps[idx] || { text: "", lineIdx: 0, colIdx: 0, typing: false };
    const progress = totalDuration > 0 ? clamped / totalDuration : 1;
    const typingProgress = typingEnd > introMs ? Math.max(0, Math.min(1, (clamped - introMs) / (typingEnd - introMs))) : 1;

    return {
      timeMs: clamped,
      phase,
      overlayAlpha,
      overlayKind,
      text: cur.text,
      lineIdx: cur.lineIdx,
      colIdx: cur.colIdx,
      isTyping: phase === "typing",
      progress,
      typingProgress,
      cursorBlinkOn: Math.floor(clamped / 530) % 2 === 0,
      fadeAlpha: clamped < introMs + 420 && phase !== "intro"
        ? Math.min(1, Math.max(0, (clamped - introMs) / 420))
        : 1,
      glowStrength: phase === "hold" ? Math.min(1, (clamped - typingEnd) / 600) : 0,
    };
  };

  const drawBackground = (ctx, state, w, h, assets = {}) => {
    const mode = state.bgMode || "preset";
    if (mode === "transparent") {
      ctx.clearRect(0, 0, w, h);
      return;
    }

    if (mode === "solid") {
      ctx.fillStyle = state.bgSolid || "#14161b";
      ctx.fillRect(0, 0, w, h);
    } else if (mode === "image" && assets.bgImage) {
      const img = assets.bgImage;
      ctx.save();
      if (state.bgBlur > 0) {
        ctx.filter = `blur(${Math.min(40, state.bgBlur)}px)`;
      }
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const fit = state.bgImageFit || "cover";
      const ratio = fit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
      const dw = iw * ratio;
      const dh = ih * ratio;
      const dx = (w - dw) / 2;
      let dy = (h - dh) / 2;
      if (state.bgImagePos === "top") dy = 0;
      else if (state.bgImagePos === "bottom") dy = h - dh;
      // Bleed slightly when blurred to avoid transparent edges
      const bleed = state.bgBlur > 0 ? state.bgBlur * 1.5 : 0;
      ctx.drawImage(img, dx - bleed, dy - bleed, dw + bleed * 2, dh + bleed * 2);
      ctx.restore();
    } else {
      let type = "linear";
      let angle = Number(state.bgCustomAngle) || 135;
      let colors = [state.bgCustomC1 || "#6366f1", state.bgCustomC2 || "#ec4899"];

      if (mode === "preset") {
        const preset = NS.getBgPreset(state.bgPresetId);
        type = preset.type || "linear";
        angle = preset.angle || 135;
        colors = preset.colors;
      } else if (mode === "radial") {
        type = "radial";
      }

      let grad;
      if (type === "radial") {
        const r = Math.max(w, h) * 0.72;
        grad = ctx.createRadialGradient(w * 0.5, h * 0.42, r * 0.05, w * 0.5, h * 0.5, r);
      } else {
        const rad = (angle * Math.PI) / 180;
        const cx = w / 2;
        const cy = h / 2;
        const half = (Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad))) / 2;
        grad = ctx.createLinearGradient(
          cx - Math.sin(rad) * half,
          cy + Math.cos(rad) * half,
          cx + Math.sin(rad) * half,
          cy - Math.cos(rad) * half
        );
      }
      colors.forEach((c, idx) => grad.addColorStop(idx / Math.max(colors.length - 1, 1), c));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle decorative pattern overlays
    const pattern = state.bgPattern || "none";
    if (pattern === "dots") {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      const gap = Math.max(18, Math.round(Math.min(w, h) / 28));
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (pattern === "grid") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.065)";
      ctx.lineWidth = 1;
      const gap = Math.max(28, Math.round(Math.min(w, h) / 18));
      ctx.beginPath();
      for (let x = 0; x <= w; x += gap) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = 0; y <= h; y += gap) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    } else if (pattern === "shapes") {
      ctx.save();
      const g1 = ctx.createRadialGradient(w * 0.16, h * 0.18, 0, w * 0.16, h * 0.18, w * 0.42);
      g1.addColorStop(0, "rgba(255,255,255,0.12)");
      g1.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w * 0.86, h * 0.82, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawWindowChrome = (ctx, style, theme, title, wx, wy, ww, headerH, radius, isLight) => {
    const subtle = isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.07)";
    ctx.save();
    roundRect(ctx, wx, wy, ww, headerH, radius);
    ctx.clip();
    ctx.fillStyle = theme.headerBg || theme.editorBg;
    ctx.fillRect(wx, wy, ww, headerH);
    ctx.restore();

    // Bottom divider
    ctx.strokeStyle = subtle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx, wy + headerH - 0.5);
    ctx.lineTo(wx + ww, wy + headerH - 0.5);
    ctx.stroke();

    const cy = wy + headerH / 2;

    if (style === "macos") {
      [
        [wx + 18, "#ff5f56"],
        [wx + 37, "#ffbd2e"],
        [wx + 56, "#27c93f"],
      ].forEach(([dx, color]) => {
        ctx.beginPath();
        ctx.arc(dx, cy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
      if (title) {
        ctx.font = `500 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillStyle = isLight ? "rgba(31,35,40,0.65)" : "rgba(235,235,245,0.62)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, wx + ww / 2, cy);
      }
    } else if (style === "windows") {
      if (title) {
        ctx.font = `500 12px "Segoe UI", -apple-system, sans-serif`;
        ctx.fillStyle = isLight ? "rgba(31,35,40,0.75)" : "rgba(235,235,245,0.72)";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(title, wx + 16, cy);
      }
      ctx.strokeStyle = isLight ? "rgba(31,35,40,0.55)" : "rgba(235,235,245,0.55)";
      ctx.lineWidth = 1.2;
      // Minimize
      ctx.beginPath();
      ctx.moveTo(wx + ww - 84, cy + 1);
      ctx.lineTo(wx + ww - 74, cy + 1);
      ctx.stroke();
      // Maximize
      ctx.strokeRect(wx + ww - 56, cy - 4.5, 9, 9);
      // Close
      ctx.beginPath();
      ctx.moveTo(wx + ww - 27, cy - 4.5);
      ctx.lineTo(wx + ww - 18, cy + 4.5);
      ctx.moveTo(wx + ww - 18, cy - 4.5);
      ctx.lineTo(wx + ww - 27, cy + 4.5);
      ctx.stroke();
    } else if (style === "browser") {
      [
        [wx + 18, "#ff5f56"],
        [wx + 35, "#ffbd2e"],
        [wx + 52, "#27c93f"],
      ].forEach(([dx, color]) => {
        ctx.beginPath();
        ctx.arc(dx, cy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
      const pillW = Math.min(ww * 0.56, 360);
      const pillX = wx + (ww - pillW) / 2;
      roundRect(ctx, pillX, cy - 11, pillW, 22, 6);
      ctx.fillStyle = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.07)";
      ctx.fill();
      ctx.font = `11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillStyle = isLight ? "rgba(31,35,40,0.65)" : "rgba(235,235,245,0.6)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title || "localhost:3000/snippet", wx + ww / 2, cy);
    } else if (style === "terminal") {
      ctx.font = `600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.fillStyle = isLight ? "rgba(31,35,40,0.72)" : "rgba(235,235,245,0.72)";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`>_  ${title || "zsh — 80×24"}`, wx + 16, cy);
    } else if (title) {
      // minimal
      ctx.font = `500 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.fillStyle = isLight ? "rgba(31,35,40,0.5)" : "rgba(235,235,245,0.5)";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, wx + 18, cy);
    }
  };

  // Compute ideal natural dimensions for Auto Fit screenshot exports
  const measureNaturalSize = (state, customThemes = []) => {
    const fontMeta = NS.getFont(state.fontId);
    const fontSize = Math.max(10, Number(state.fontSize) || 15);
    const lineHeight = Math.round(fontSize * (Number(state.lineHeight) || 1.65));
    const pad = Math.max(0, Number(state.padding) || 48);
    const innerPadX = 26;
    const innerPadY = 22;
    const headerH = state.showHeader ? (state.windowStyle === "browser" ? 44 : 40) : 0;

    const lines = String(state.code || " ").split("\n");
    const mc = document.createElement("canvas");
    const mctx = mc.getContext("2d");
    mctx.font = `${fontSize}px ${fontMeta.stack}`;

    const gutterW = state.showLineNumbers ? Math.ceil(mctx.measureText(String(lines.length)).width) + 26 : 0;
    const maxLineW = Math.max(300, ...lines.map((l) => mctx.measureText(l || " ").width));

    const winW = Math.ceil(innerPadX * 2 + gutterW + maxLineW + (state.animPrompt ? 24 : 0));
    const winH = Math.ceil(headerH + innerPadY * 2 + Math.max(1, lines.length) * lineHeight);
    const extraTop = state.videoTitle || state.videoSubtitle ? (state.videoSubtitle ? 74 : 48) : 0;
    const extraBottom = state.watermarkEnabled && state.watermarkText ? 22 : 0;
    return {
      width: Math.ceil(winW + pad * 2),
      height: Math.ceil(winH + pad * 2 + extraTop + extraBottom),
      winW,
      winH,
      headerH,
      gutterW,
      lineHeight,
      innerPadX,
      innerPadY,
    };
  };

  const renderScene = (ctx, state, opts = {}) => {
    const {
      width,
      height,
      scale = 1,
      animFrame = null,
      customThemes = [],
      assets = {},
      isPreview = false,
      checkerboardForTransparent = false,
    } = opts;

    const theme = NS.getEffectiveTheme(state, customThemes);
    const isLight = Boolean(theme.isLight);
    const fontMeta = NS.getFont(state.fontId);
    const isAnimated = Boolean(animFrame);
    const visibleCode = isAnimated ? animFrame.text : String(state.code || "");
    const fullLines = String(state.code || " ").split("\n");
    const visLines = visibleCode.split("\n");

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // Optional checkerboard hint in preview only (NEVER exported to PNG/GIF!)
    if (state.bgMode === "transparent" && isPreview && checkerboardForTransparent) {
      const sz = 14;
      for (let y = 0; y < height; y += sz) {
        for (let x = 0; x < width; x += sz) {
          ctx.fillStyle = ((x / sz + y / sz) | 0) % 2 === 0 ? "#1f2024" : "#2a2b31";
          ctx.fillRect(x, y, sz, sz);
        }
      }
    } else {
      drawBackground(ctx, state, width, height, assets);
    }

    // Intro / Outro overlay for social video
    if (isAnimated && animFrame.overlayKind && animFrame.overlayAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = animFrame.overlayAlpha;
      const titleText =
        animFrame.overlayKind === "intro"
          ? state.videoTitle || state.filename || "Flick SnapCode"
          : "Thanks for watching";
      const subText =
        animFrame.overlayKind === "intro"
          ? state.videoSubtitle || "Code Animation"
          : state.watermarkText || "Built with Flick SnapCode";
      const tSize = Math.round(Math.min(width, height) * 0.068);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${tSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(titleText, width / 2, height * 0.46, width * 0.84);
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.font = `400 ${Math.round(tSize * 0.42)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(subText, width / 2, height * 0.56, width * 0.8);
      ctx.restore();
      ctx.restore();
      return;
    }

    // Layout calculations
    const isPortrait = height > width;
    const baseFontSize = Math.max(10, Number(state.fontSize) || 15);
    const pad = Math.max(12, Number(state.padding) || 48);
    const safeMargin = isAnimated ? Math.max(0, Number(state.videoSafeMargin) || 0) : 0;
    const outerPad = Math.max(pad, safeMargin * 0.55);

    const hasTitle = Boolean(state.videoTitle || state.videoSubtitle);
    const titleBlockH = hasTitle
      ? Math.round((state.videoTitle ? (isPortrait ? 58 : 48) : 0) + (state.videoSubtitle ? 34 : 0) + 18)
      : 0;

    // Fit font cleanly when exporting fixed dimensions (e.g. 1080×1920, 1920×1080, 1080×1080)
    const availW = Math.max(240, width - outerPad * 2);
    const availH = Math.max(180, height - outerPad * 2 - titleBlockH - (state.watermarkEnabled ? 28 : 0));

    const headerH = state.showHeader ? (state.windowStyle === "browser" ? 46 : 42) : 0;
    const innerPadX = 28;
    const innerPadY = 24;

    let renderFontSize = baseFontSize;
    let measureLineW = 0;
    let gutterW = 0;

    const measureWith = (fs) => {
      ctx.font = `${fs}px ${fontMeta.stack}`;
      const gw = state.showLineNumbers ? Math.ceil(ctx.measureText(String(fullLines.length)).width) + 26 : 0;
      const lw = Math.max(260, ...fullLines.map((l) => ctx.measureText(l || " ").width)) + (state.animPrompt ? fs * 1.6 : 0);
      return { gw, lw };
    };

    // Scale code generously for large 1080p/vertical canvases while staying readable
    if (width >= 900 && height >= 700 && (isAnimated || state.aspectPreset !== "auto")) {
      const targetScale = isPortrait ? 1.95 : 1.85;
      renderFontSize = Math.round(baseFontSize * targetScale);
      const m = measureWith(renderFontSize);
      const maxFitW = availW - innerPadX * 2 - m.gw;
      if (m.lw > maxFitW && maxFitW > 120) {
        renderFontSize = Math.max(14, Math.floor(renderFontSize * (maxFitW / m.lw)));
      }
      const lh = Math.round(renderFontSize * (Number(state.lineHeight) || 1.65));
      const totalCodeH = headerH + innerPadY * 2 + fullLines.length * lh;
      if (!state.animAutoScroll && totalCodeH > availH) {
        renderFontSize = Math.max(14, Math.floor(renderFontSize * (availH / totalCodeH)));
      }
    }

    const finalMeasure = measureWith(renderFontSize);
    gutterW = finalMeasure.gw;
    measureLineW = finalMeasure.lw;
    const lineHeight = Math.round(renderFontSize * (Number(state.lineHeight) || 1.65));

    const naturalWinW = Math.ceil(innerPadX * 2 + gutterW + measureLineW);
    const naturalWinH = Math.ceil(headerH + innerPadY * 2 + fullLines.length * lineHeight);

    const winW = Math.min(availW, Math.max(Math.min(availW, isPortrait ? availW * 0.96 : 500), naturalWinW));
    const winH = Math.min(availH, naturalWinH);

    // Subtle entrance & camera effects in Animation Studio
    let camScale = 1;
    let camShiftX = 0;
    let camShiftY = 0;
    if (isAnimated) {
      if (state.animZoom) {
        camScale = 0.96 + 0.04 * animFrame.typingProgress;
      }
      if (state.animCamera) {
        camShiftX = Math.sin(animFrame.progress * Math.PI * 2) * 8;
        camShiftY = Math.cos(animFrame.progress * Math.PI) * 5;
      }
      if (state.animMode === "cursor-follow" && animFrame.isTyping) {
        camScale = Math.max(camScale, 1.05);
        const curLineY = headerH + innerPadY + animFrame.lineIdx * lineHeight;
        const fracY = Math.min(1, curLineY / Math.max(1, naturalWinH));
        camShiftY += (0.5 - fracY) * Math.min(36, winH * 0.12);
      }
    }

    const contentTop = outerPad + (availH + titleBlockH - (winH + titleBlockH)) / 2;

    // Optional Title & Subtitle above window
    if (hasTitle) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      let ty = contentTop;
      if (state.videoTitle) {
        const ts = isPortrait ? Math.round(width * 0.046) : Math.round(Math.min(width * 0.028, 42));
        ctx.font = `700 ${ts}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(state.videoTitle, width / 2, ty, availW);
        ty += ts + 10;
      }
      if (state.videoSubtitle) {
        const ss = isPortrait ? Math.round(width * 0.025) : Math.round(Math.min(width * 0.015, 22));
        ctx.font = `400 ${ss}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.fillText(state.videoSubtitle, width / 2, ty, availW);
      }
      ctx.restore();
    }

    const wx = Math.round((width - winW) / 2);
    const wy = Math.round(contentTop + titleBlockH);
    const radius = Math.max(0, Number(state.borderRadius) || 12);
    const shadowAmount = Math.max(0, Number(state.shadow) || 0);

    ctx.save();
    if (isAnimated && state.animFadeIn) {
      ctx.globalAlpha = animFrame.fadeAlpha;
    }

    if (camScale !== 1 || camShiftX !== 0 || camShiftY !== 0) {
      ctx.translate(width / 2 + camShiftX, height / 2 + camShiftY);
      ctx.scale(camScale, camScale);
      ctx.translate(-width / 2, -height / 2);
    }

    // Drop shadow & optional subtle ending glow
    if (shadowAmount > 0 || (isAnimated && state.animGlow && animFrame.glowStrength > 0)) {
      ctx.save();
      if (isAnimated && state.animGlow && animFrame.glowStrength > 0) {
        ctx.shadowColor = `rgba(99,102,241,${0.32 * animFrame.glowStrength})`;
        ctx.shadowBlur = shadowAmount * 1.4 + 28;
        ctx.shadowOffsetY = 8;
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.48)";
        ctx.shadowBlur = shadowAmount * 1.25;
        ctx.shadowOffsetY = Math.round(shadowAmount * 0.42);
      }
      roundRect(ctx, wx, wy, winW, winH, radius);
      ctx.fillStyle = theme.editorBg;
      ctx.fill();
      ctx.restore();
    }

    // Window body
    roundRect(ctx, wx, wy, winW, winH, radius);
    ctx.fillStyle = theme.editorBg;
    ctx.fill();

    // Header chrome
    if (state.showHeader) {
      drawWindowChrome(ctx, state.windowStyle || "macos", theme, state.filename, wx, wy, winW, headerH, radius, isLight);
    }

    // Border stroke
    roundRect(ctx, wx, wy, winW, winH, radius);
    ctx.strokeStyle = theme.border || (isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.12)");
    ctx.lineWidth = 1;
    ctx.stroke();

    // Clip code region for clean auto-scroll
    const codeX = wx + innerPadX;
    const codeY = wy + headerH + innerPadY;
    const codeAreaW = winW - innerPadX * 2;
    const codeAreaH = winH - headerH - innerPadY * 2;

    ctx.save();
    roundRect(ctx, wx + 1, wy + headerH, winW - 2, winH - headerH - 1, Math.max(0, radius - 1));
    ctx.clip();

    // Auto-scroll offset when code overflows window height
    const activeLineIdx = isAnimated ? animFrame.lineIdx : Math.max(0, Math.min(visLines.length - 1, Number(state.activeLineIndex) || 0));
    let scrollY = 0;
    if (naturalWinH > winH && (!isAnimated || state.animAutoScroll)) {
      const targetY = (activeLineIdx + 2) * lineHeight;
      if (targetY > codeAreaH) {
        scrollY = Math.min(naturalWinH - winH, targetY - codeAreaH);
      }
    }

    // Active-line highlight
    const showActiveLine = isAnimated ? state.animActiveLine : state.highlightActiveLine;
    if (showActiveLine && activeLineIdx >= 0 && activeLineIdx < visLines.length) {
      const ay = codeY + activeLineIdx * lineHeight - scrollY;
      ctx.fillStyle = theme.activeLine || (isLight ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.05)");
      ctx.fillRect(wx + 1, ay - 2, winW - 2, lineHeight);
    }

    // Tokenized syntax rendering (shared tokenizer = 100% parity with editor!)
    const tokenLines = NS.Syntax.tokenizeLines(visibleCode, state.lang);
    ctx.font = `${renderFontSize}px ${fontMeta.stack}`;
    ctx.textBaseline = "top";

    const lineStartX = codeX + gutterW;
    const promptOffset = state.animPrompt ? Math.ceil(ctx.measureText("$ ").width) : 0;

    let cursorX = lineStartX + promptOffset;
    let cursorY = codeY - scrollY;

    tokenLines.forEach((lineTokens, i) => {
      const y = codeY + i * lineHeight - scrollY;
      if (y + lineHeight < wy + headerH - 10 || y > wy + winH + 10) return;

      if (state.showLineNumbers) {
        ctx.fillStyle = theme.gutter || (isLight ? "#8c959f" : "#5c6370");
        ctx.textAlign = "right";
        ctx.fillText(String(i + 1), codeX + gutterW - 18, y + (lineHeight - renderFontSize) * 0.16);
      }

      ctx.textAlign = "left";
      let x = lineStartX;

      if (state.animPrompt && (state.windowStyle === "terminal" || state.animMode === "terminal")) {
        ctx.fillStyle = theme.fn || "#50fa7b";
        ctx.fillText("$ ", x, y + (lineHeight - renderFontSize) * 0.16);
        x += promptOffset;
      }

      for (const tok of lineTokens) {
        const color = tok.type === "plain" ? theme.fg : (theme[tok.type] || theme.fg);
        ctx.fillStyle = color;
        ctx.fillText(tok.text, x, y + (lineHeight - renderFontSize) * 0.16);
        x += ctx.measureText(tok.text).width;
      }

      if (i === tokenLines.length - 1) {
        cursorX = x;
        cursorY = y;
      }
    });

    // Realistic blinking cursor (in Animation Studio)
    if (isAnimated && state.cursorVisible) {
      const visible = !state.cursorBlink || animFrame.isTyping || animFrame.cursorBlinkOn;
      if (visible) {
        const cStyle = state.cursorStyle || "bar";
        const cColor = theme.cursor || theme.fg;
        ctx.fillStyle = cColor;
        const textTop = cursorY + (lineHeight - renderFontSize) * 0.12;
        if (cStyle === "block") {
          ctx.globalAlpha *= 0.82;
          ctx.fillRect(cursorX + 1, textTop, Math.max(8, renderFontSize * 0.58), renderFontSize * 1.15);
        } else if (cStyle === "underscore") {
          ctx.fillRect(cursorX + 1, textTop + renderFontSize * 1.05, Math.max(8, renderFontSize * 0.6), Math.max(2, renderFontSize * 0.12));
        } else {
          ctx.fillRect(cursorX + 1, textTop, Math.max(2, renderFontSize * 0.12), renderFontSize * 1.15);
        }
      }
    }

    ctx.restore(); // end code clip
    ctx.restore(); // end fade/camera

    // Optional Logo & Watermark
    if (assets.logoImage) {
      const sz = Math.max(16, Number(state.logoSize) || 28);
      const iw = assets.logoImage.naturalWidth || assets.logoImage.width;
      const ih = assets.logoImage.naturalHeight || assets.logoImage.height;
      const rw = iw >= ih ? sz : (iw / ih) * sz;
      const rh = ih >= iw ? sz : (ih / iw) * sz;
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Number(state.watermarkOpacity) || 0.85);
      const lx = state.watermarkPosition === "bottom-left" ? 22 : width - rw - 22;
      const ly = state.watermarkPosition === "top-right" ? 18 : height - rh - 18;
      ctx.drawImage(assets.logoImage, lx, ly, rw, rh);
      ctx.restore();
    }

    if (state.watermarkEnabled && state.watermarkText) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(1, Number(state.watermarkOpacity) || 0.65));
      ctx.font = `500 ${Math.max(11, Math.round(Math.min(width, height) * 0.018))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillStyle = isLight && state.bgPresetId === "paper" ? "rgba(15,23,42,0.7)" : "rgba(255,255,255,0.82)";
      const pos = state.watermarkPosition || "bottom-right";
      const logoPad = assets.logoImage ? (Number(state.logoSize) || 28) + 10 : 0;
      if (pos === "bottom-left") {
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(state.watermarkText, 22 + logoPad, height - 16);
      } else if (pos === "top-right") {
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        ctx.fillText(state.watermarkText, width - 22 - logoPad, 16);
      } else {
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(state.watermarkText, width - 22 - logoPad, height - 16);
      }
      ctx.restore();
    }

    ctx.restore(); // end scale transform
  };

  NS.Renderer = {
    buildAnimationSchedule,
    sampleSchedule,
    measureNaturalSize,
    renderScene,
    roundRect,
  };
})();
