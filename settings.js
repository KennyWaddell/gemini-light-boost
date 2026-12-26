(() => {
  'use strict';

  const FONT_FAMILIES = Object.freeze({
    default: '',
    system: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    roboto: "'Roboto', 'Noto Sans', Arial, sans-serif",
    verdana: "'Verdana', 'DejaVu Sans', Geneva, sans-serif",
    serif: "'Georgia', 'Liberation Serif', 'Times New Roman', serif",
    mono: "'DejaVu Sans Mono', 'JetBrains Mono', Consolas, monospace"
  });

  const DEFAULT_SETTINGS = Object.freeze({
    solidBg: true,
    reduceEffects: true,
    virtualizeChats: true,
    hideExtras: true,
    autoCollapseSidebar: true,
    fastCopy: true,
    isolateInput: true,
    codeWrap: true,
    messageNav: true,
    fullWidthUserMsg: false,
    fontFamily: 'default',
    fontSizePx: 17.5,
    lineHeight: 1.6,
    codeFontSizePx: 0
  });

  const RESET_SETTINGS = Object.freeze({
    ...DEFAULT_SETTINGS,
    fullWidthUserMsg: false,
    fontFamily: 'default',
    fontSizePx: 0,
    lineHeight: 0,
    codeFontSizePx: 0
  });

  const BOOLEAN_KEYS = Object.freeze([
    'solidBg',
    'reduceEffects',
    'virtualizeChats',
    'hideExtras',
    'autoCollapseSidebar',
    'fastCopy',
    'isolateInput',
    'codeWrap',
    'messageNav',
    'fullWidthUserMsg'
  ]);

  function sanitizeNumber(value, min, max, step, fallback) {
    if (typeof value === 'string' && value.trim() === '') return 0;
    if (typeof value !== 'number' && typeof value !== 'string') return fallback;
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    if (num <= 0) return 0;
    const clamped = Math.min(max, Math.max(min, num));
    if (step > 0) {
      return Math.round(clamped / step) * step;
    }
    return clamped;
  }

  function sanitizeSettings(raw) {
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
    const clean = { ...DEFAULT_SETTINGS };

    for (const key of BOOLEAN_KEYS) {
      if (typeof raw[key] === 'boolean') clean[key] = raw[key];
    }

    if (Object.prototype.hasOwnProperty.call(raw, 'fontSizePx')) {
      const v = sanitizeNumber(raw.fontSizePx, 12, 28, 0.5, DEFAULT_SETTINGS.fontSizePx);
      clean.fontSizePx = Math.round(v * 10) / 10;
    }

    if (Object.prototype.hasOwnProperty.call(raw, 'lineHeight')) {
      const v = sanitizeNumber(raw.lineHeight, 1.2, 2.2, 0.1, DEFAULT_SETTINGS.lineHeight);
      clean.lineHeight = Math.round(v * 10) / 10;
    }

    if (Object.prototype.hasOwnProperty.call(raw, 'codeFontSizePx')) {
      const v = sanitizeNumber(raw.codeFontSizePx, 11, 24, 0.5, DEFAULT_SETTINGS.codeFontSizePx);
      clean.codeFontSizePx = Math.round(v * 10) / 10;
    }

    clean.fontFamily = Object.prototype.hasOwnProperty.call(FONT_FAMILIES, raw.fontFamily)
      ? raw.fontFamily
      : 'default';

    return clean;
  }

  globalThis.GLBSettings = Object.freeze({
    FONT_FAMILIES,
    DEFAULT_SETTINGS,
    RESET_SETTINGS,
    BOOLEAN_KEYS,
    sanitizeNumber,
    sanitizeSettings
  });
})();
