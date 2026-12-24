(() => {
  "use strict";

  const NS = (window.FlickSnapCode = window.FlickSnapCode || {});

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const getScreenshotDimensions = (state, customThemes) => {
    const preset = NS.ASPECT_PRESETS.find((p) => p.id === state.aspectPreset) || NS.ASPECT_PRESETS[0];
    if (preset.id === "auto") {
      return NS.Renderer.measureNaturalSize(state, customThemes);
    }
    if (preset.id === "custom") {
      return {
        width: Math.max(200, Math.min(4096, Number(state.customWidth) || 1280)),
        height: Math.max(200, Math.min(4096, Number(state.customHeight) || 720)),
      };
    }
    return { width: preset.w, height: preset.h };
  };

  const exportPng = (state, customThemes, assets) => {
    const dims = getScreenshotDimensions(state, customThemes);
    const scale = Math.max(1, Math.min(3, Number(state.exportScale) || 2));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(dims.width * scale);
    canvas.height = Math.round(dims.height * scale);
    const ctx = canvas.getContext("2d");

    NS.Renderer.renderScene(ctx, state, {
      width: dims.width,
      height: dims.height,
      scale,
      customThemes,
      assets,
      isPreview: false,
      checkerboardForTransparent: false,
    });

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error("Canvas failed to encode PNG."));
        resolve({ blob, canvas, width: canvas.width, height: canvas.height });
      }, "image/png");
    });
  };

  const detectSupportedVideoFormats = () => {
    const supported = { webm: null, mp4: null };
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
      return supported;
    }
    const webmCandidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    for (const mime of webmCandidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        supported.webm = mime;
        break;
      }
    }
    const mp4Candidates = [
      "video/mp4;codecs=avc1.42E01E",
      "video/mp4;codecs=h264",
      "video/mp4",
    ];
    for (const mime of mp4Candidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        supported.mp4 = mime;
        break;
      }
    }
    return supported;
  };

  const exportVideo = (state, customThemes, assets, opts = {}) => {
    const { onProgress, signal } = opts;
    const formats = detectSupportedVideoFormats();
    const requested = state.videoFormat === "mp4" ? "mp4" : "webm";
    const mime = requested === "mp4" ? formats.mp4 || formats.webm : formats.webm || formats.mp4;
    const ext = mime && mime.startsWith("video/mp4") ? "mp4" : "webm";

    if (!mime) {
      return Promise.reject(new Error("Video recording (MediaRecorder) is not supported in this browser."));
    }

    const width = Math.max(320, Math.min(1920, Number(state.videoWidth) || 1280));
    const height = Math.max(240, Math.min(1920, Number(state.videoHeight) || 720));
    const fps = [24, 30, 60].includes(Number(state.videoFps)) ? Number(state.videoFps) : 30;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    if (typeof canvas.captureStream !== "function") {
      return Promise.reject(new Error("canvas.captureStream() is not supported in this browser."));
    }

    const schedule = NS.Renderer.buildAnimationSchedule(state.code, state);
    const totalMs = Math.max(500, schedule.totalDuration);

    const stream = canvas.captureStream(0);
    const videoTrack = stream.getVideoTracks()[0];
    const chunks = [];
    const videoBitsPerSecond = width * height >= 1920 * 1080 ? 5_000_000 : 3_000_000;
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond });

    let timerId = null;
    let cancelled = false;

    const cleanup = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      stream.getTracks().forEach((t) => t.stop());
    };

    return new Promise((resolve, reject) => {
      const onAbort = () => {
        cancelled = true;
        cleanup();
        if (recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
        reject(new Error("Export cancelled."));
      };
      if (signal) signal.addEventListener("abort", onAbort, { once: true });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = (e) => {
        cleanup();
        reject(e.error || new Error("MediaRecorder encountered an error."));
      };
      recorder.onstop = () => {
        cleanup();
        if (signal) signal.removeEventListener("abort", onAbort);
        if (cancelled) return;
        const blob = new Blob(chunks, { type: mime });
        if (!blob.size) return reject(new Error("Generated video file was empty."));
        resolve({ blob, ext, mime, width, height, fps, durationMs: totalMs, usedFallback: requested === "mp4" && ext !== "mp4" });
      };

      const frameInterval = 1000 / fps;
      const totalFrames = Math.max(2, Math.ceil(totalMs / frameInterval));
      let frameIdx = 0;

      // Paint initial frame before starting recorder so frame 0 is sharp
      const frame0 = NS.Renderer.sampleSchedule(schedule, 0);
      NS.Renderer.renderScene(ctx, state, { width, height, scale: 1, animFrame: frame0, customThemes, assets });

      recorder.start();
      if (videoTrack && typeof videoTrack.requestFrame === "function") {
        videoTrack.requestFrame();
      }

      const renderNextFrame = () => {
        if (cancelled) return;
        frameIdx++;
        const simTime = Math.min(totalMs, frameIdx * frameInterval);
        const frame = NS.Renderer.sampleSchedule(schedule, simTime);
        NS.Renderer.renderScene(ctx, state, { width, height, scale: 1, animFrame: frame, customThemes, assets });

        if (videoTrack && typeof videoTrack.requestFrame === "function") {
          videoTrack.requestFrame();
        }

        if (onProgress) {
          onProgress(
            Math.min(1, frameIdx / totalFrames),
            `Rendering ${ext.toUpperCase()} (${frameIdx}/${totalFrames})...`
          );
        }

        if (frameIdx >= totalFrames) {
          timerId = setTimeout(() => {
            if (!cancelled && recorder.state !== "inactive") recorder.stop();
          }, 120);
          return;
        }

        timerId = setTimeout(renderNextFrame, frameInterval);
      };

      timerId = setTimeout(renderNextFrame, frameInterval);
    });
  };

  // --- Lightweight, Zero-Dependency GIF89a Encoder ---
  // Uses a fast 256-color palette (3-3-2 RGB quantized or adaptive sample) + standard LZW
  const writeBytes = (out, arr) => {
    for (let i = 0; i < arr.length; i++) out.push(arr[i] & 0xff);
  };
  const writeU16 = (out, v) => {
    out.push(v & 0xff, (v >> 8) & 0xff);
  };
  const writeStr = (out, s) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  };

  const lzwEncode = (indexedPixels, minCodeSize = 8) => {
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    const out = [];
    let codeSize = minCodeSize + 1;
    let nextCode = endCode + 1;
    const maxCode = 4096;

    let dict = new Map();
    const resetDict = () => {
      dict = new Map();
      codeSize = minCodeSize + 1;
      nextCode = endCode + 1;
    };

    let bitBuf = 0;
    let bitCount = 0;
    const emit = (code) => {
      bitBuf |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        out.push(bitBuf & 0xff);
        bitBuf >>= 8;
        bitCount -= 8;
      }
    };

    emit(clearCode);
    let prefix = indexedPixels[0];
    for (let i = 1; i < indexedPixels.length; i++) {
      const k = indexedPixels[i];
      const key = (prefix << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        emit(prefix);
        if (nextCode < maxCode) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }
    emit(prefix);
    emit(endCode);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return out;
  };

  // Build crisp 256-color palette (index 255 reserved for transparency when requested)
  const buildAdaptivePalette = (imageDataList, transparent) => {
    const counts = new Map();
    for (const data of imageDataList) {
      const step = 4 * 4; // sample every 4th pixel for speed
      for (let i = 0; i < data.length; i += step) {
        const a = data[i + 3];
        if (transparent && a < 128) continue;
        // 5-bit per channel quantization bucket
        const r = data[i] >> 3;
        const g = data[i + 1] >> 3;
        const b = data[i + 2] >> 3;
        const key = (r << 10) | (g << 5) | b;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const maxColors = transparent ? 255 : 256;
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxColors);
    const palette = new Uint8Array(256 * 3);
    top.forEach(([key], idx) => {
      palette[idx * 3] = ((key >> 10) & 31) * 8 + 4;
      palette[idx * 3 + 1] = ((key >> 5) & 31) * 8 + 4;
      palette[idx * 3 + 2] = (key & 31) * 8 + 4;
    });
    const paletteLen = top.length;
    const lut = new Map();
    top.forEach(([key], idx) => lut.set(key, idx));

    const nearest = (r, g, b) => {
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const exact = lut.get(key);
      if (exact !== undefined) return exact;
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < paletteLen; i++) {
        const dr = r - palette[i * 3];
        const dg = g - palette[i * 3 + 1];
        const db = b - palette[i * 3 + 2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      lut.set(key, best);
      return best;
    };

    return { palette, nearest, transparentIdx: transparent ? 255 : -1 };
  };

  const exportGif = async (state, customThemes, assets, opts = {}) => {
    const { onProgress, signal } = opts;
    const srcW = Math.max(240, Number(state.videoWidth) || 960);
    const srcH = Math.max(180, Number(state.videoHeight) || 540);
    // Keep GIFs crisp & memory-safe (cap max edge to 840px)
    const maxEdge = 840;
    const ratio = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const width = Math.round(srcW * ratio);
    const height = Math.round(srcH * ratio);

    const fps = Math.max(6, Math.min(24, Number(state.videoFps) > 20 ? 15 : Number(state.videoFps) || 12));
    const transparent = Boolean(state.gifTransparent && state.bgMode === "transparent");
    const loop = state.gifLoop !== false;

    const schedule = NS.Renderer.buildAnimationSchedule(state.code, state);
    const totalMs = Math.max(500, Math.min(20000, schedule.totalDuration));
    const frameInterval = 1000 / fps;
    const delayCs = Math.max(2, Math.round(frameInterval / 10));
    const frameCount = Math.max(2, Math.ceil(totalMs / frameInterval));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const rawFrames = [];
    for (let i = 0; i < frameCount; i++) {
      if (signal?.aborted) throw new Error("Export cancelled.");
      const t = i * frameInterval;
      const frame = NS.Renderer.sampleSchedule(schedule, t);
      NS.Renderer.renderScene(ctx, state, {
        width: srcW,
        height: srcH,
        scale: ratio,
        animFrame: frame,
        customThemes,
        assets,
      });
      rawFrames.push(ctx.getImageData(0, 0, width, height).data);
      if (onProgress) onProgress((i + 1) / (frameCount * 2), `Capturing GIF frame ${i + 1}/${frameCount}...`);
      if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    const { palette, nearest, transparentIdx } = buildAdaptivePalette(rawFrames.slice(0, 24), transparent);

    const out = [];
    // GIF Header
    writeStr(out, "GIF89a");
    writeU16(out, width);
    writeU16(out, height);
    out.push(0xf7, 0x00, 0x00); // Global color table (256 colors)
    writeBytes(out, palette);

    // NETSCAPE2.0 looping extension
    if (loop) {
      out.push(0x21, 0xff, 0x0b);
      writeStr(out, "NETSCAPE2.0");
      out.push(0x03, 0x01, 0x00, 0x00, 0x00);
    }

    const indexed = new Uint8Array(width * height);
    for (let f = 0; f < rawFrames.length; f++) {
      if (signal?.aborted) throw new Error("Export cancelled.");
      const data = rawFrames[f];
      for (let p = 0, q = 0; p < data.length; p += 4, q++) {
        if (transparent && data[p + 3] < 128) {
          indexed[q] = transparentIdx;
        } else {
          indexed[q] = nearest(data[p], data[p + 1], data[p + 2]);
        }
      }

      // Graphic Control Extension
      out.push(0x21, 0xf9, 0x04, transparent ? 0x09 : 0x04);
      writeU16(out, delayCs);
      out.push(transparent ? transparentIdx : 0, 0x00);

      // Image Descriptor
      out.push(0x2c);
      writeU16(out, 0);
      writeU16(out, 0);
      writeU16(out, width);
      writeU16(out, height);
      out.push(0x00);

      // LZW Image Data
      out.push(0x08);
      const compressed = lzwEncode(indexed, 8);
      for (let i = 0; i < compressed.length; i += 255) {
        const chunk = compressed.slice(i, i + 255);
        out.push(chunk.length);
        writeBytes(out, chunk);
      }
      out.push(0x00);

      if (onProgress) {
        onProgress(0.5 + (f + 1) / (frameCount * 2), `Encoding GIF frame ${f + 1}/${frameCount}...`);
      }
      await new Promise((r) => setTimeout(r, 0));
    }

    out.push(0x3b); // Trailer
    const blob = new Blob([new Uint8Array(out)], { type: "image/gif" });
    return { blob, width, height, fps, frameCount };
  };

  // --- Lazy-loaded Client-side OCR (Tesseract.js WASM) ---
  let tesseractPromise = null;
  const loadTesseract = () => {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!tesseractPromise) {
      tesseractPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        script.onload = () => resolve(window.Tesseract);
        script.onerror = () => {
          tesseractPromise = null;
          reject(new Error("Could not load OCR engine (check internet connection)."));
        };
        document.head.appendChild(script);
      });
    }
    return tesseractPromise;
  };

  const runOcr = async (file, onProgress) => {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("Please provide a valid image file.");
    }
    const Tesseract = await loadTesseract();
    const res = await Tesseract.recognize(file, "eng", {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number" && onProgress) {
          onProgress(m.progress);
        }
      },
    });
    return NS.Syntax.cleanOcrCode(res?.data?.text || "");
  };

  NS.Exporters = {
    downloadBlob,
    getScreenshotDimensions,
    exportPng,
    detectSupportedVideoFormats,
    exportVideo,
    exportGif,
    runOcr,
  };
})();
