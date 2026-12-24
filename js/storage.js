(() => {
  "use strict";

  const NS = (window.FlickSnapCode = window.FlickSnapCode || {});

  const KEYS = {
    presets: "flick_snapcode_presets_v2",
    customThemes: "flick_snapcode_themes_v2",
    draft: "flick_snapcode_draft_v2",
    prefs: "flick_snapcode_prefs_v2",
  };

  const safeParse = (raw, fallback) => {
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  };

  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? safeParse(raw, fallback) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJson = (key, val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  };

  const loadPresets = () => {
    const arr = readJson(KEYS.presets, []);
    return Array.isArray(arr) ? arr : [];
  };

  const savePreset = (name, type, patch) => {
    const cleanName = String(name || "").trim().slice(0, 48);
    if (!cleanName) return { ok: false, error: "Preset name is required." };
    const list = loadPresets();
    const item = {
      id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: type || "screenshot", // screenshot | animation | background
      createdAt: Date.now(),
      patch: JSON.parse(JSON.stringify(patch)),
    };
    list.unshift(item);
    const ok = writeJson(KEYS.presets, list.slice(0, 50));
    return ok ? { ok: true, item, list } : { ok: false, error: "Storage quota exceeded." };
  };

  const deletePreset = (id) => {
    const list = loadPresets().filter((p) => p.id !== id);
    writeJson(KEYS.presets, list);
    return list;
  };

  const loadCustomThemes = () => {
    const arr = readJson(KEYS.customThemes, []);
    return Array.isArray(arr) ? arr : [];
  };

  const saveCustomTheme = (name, themeObj) => {
    const cleanName = String(name || "").trim().slice(0, 40);
    if (!cleanName) return { ok: false, error: "Theme name is required." };
    const list = loadCustomThemes();
    const id = `ct_${Date.now().toString(36)}`;
    const item = Object.assign({}, themeObj, { id, name: cleanName, custom: true });
    list.unshift(item);
    const ok = writeJson(KEYS.customThemes, list.slice(0, 30));
    return ok ? { ok: true, item, list } : { ok: false, error: "Storage quota exceeded." };
  };

  const deleteCustomTheme = (id) => {
    const list = loadCustomThemes().filter((t) => t.id !== id);
    writeJson(KEYS.customThemes, list);
    return list;
  };

  // Only saves safe UI preferences (never code!) unless draft mode is explicitly enabled
  const savePrefs = (state) => {
    const safePrefs = {
      view: state.view,
      uiTheme: state.uiTheme,
      themeId: state.themeId,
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
      saveDraftLocally: Boolean(state.saveDraftLocally),
      loadGoogleFonts: Boolean(state.loadGoogleFonts),
    };
    writeJson(KEYS.prefs, safePrefs);
  };

  const loadPrefs = () => readJson(KEYS.prefs, null);

  const saveDraft = (state) => {
    if (!state.saveDraftLocally) return;
    writeJson(KEYS.draft, {
      code: String(state.code || "").slice(0, 120000),
      lang: state.lang,
      filename: state.filename,
      updatedAt: Date.now(),
    });
  };

  const loadDraft = () => readJson(KEYS.draft, null);

  const clearDraft = () => {
    try {
      localStorage.removeItem(KEYS.draft);
    } catch {
      // ignore
    }
  };

  const clearAllLocalData = () => {
    try {
      Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
      return true;
    } catch {
      return false;
    }
  };

  NS.Storage = {
    loadPresets,
    savePreset,
    deletePreset,
    loadCustomThemes,
    saveCustomTheme,
    deleteCustomTheme,
    savePrefs,
    loadPrefs,
    saveDraft,
    loadDraft,
    clearDraft,
    clearAllLocalData,
  };
})();
