(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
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
  };

  const RESET_SETTINGS = {
    ...DEFAULT_SETTINGS,
    fullWidthUserMsg: false,
    fontFamily: 'default',
    fontSizePx: 0,
    lineHeight: 0,
    codeFontSizePx: 0
  };

  const BOOLEAN_KEYS = [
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
  ];

  let statusTimer = null;

  function showStatus(text) {
    const el = document.getElementById('statusMsg');
    if (!el) return;
    el.textContent = text;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      el.textContent = '';
    }, 1200);
  }

  function sanitizeNumber(value, min, max, allowZero) {
    const num = Number(value);
    if (!Number.isFinite(num)) return min;
    if (allowZero && num <= 0) return 0;
    return Math.min(max, Math.max(min, num));
  }

  function renderForm(settings) {
    for (const key of BOOLEAN_KEYS) {
      const input = document.getElementById(key);
      if (input) input.checked = Boolean(settings[key]);
    }
    const fontInput = document.getElementById('fontSizePx');
    if (fontInput) fontInput.value = String(settings.fontSizePx);

    const lineInput = document.getElementById('lineHeight');
    if (lineInput) lineInput.value = String(settings.lineHeight);

    const codeFontInput = document.getElementById('codeFontSizePx');
    if (codeFontInput) codeFontInput.value = String(settings.codeFontSizePx);

    const fontSelect = document.getElementById('fontFamily');
    if (fontSelect) fontSelect.value = settings.fontFamily || 'default';
  }

  function readForm() {
    const next = { ...DEFAULT_SETTINGS };
    for (const key of BOOLEAN_KEYS) {
      const input = document.getElementById(key);
      if (input) next[key] = input.checked;
    }

    const fontInput = document.getElementById('fontSizePx');
    if (fontInput) next.fontSizePx = sanitizeNumber(fontInput.value, 12, 28, true);

    const lineInput = document.getElementById('lineHeight');
    if (lineInput) {
      const val = sanitizeNumber(lineInput.value, 1.2, 2.2, true);
      next.lineHeight = val === 0 ? 0 : Math.round(val * 10) / 10;
    }

    const codeFontInput = document.getElementById('codeFontSizePx');
    if (codeFontInput) next.codeFontSizePx = sanitizeNumber(codeFontInput.value, 11, 24, true);

    const fontSelect = document.getElementById('fontFamily');
    if (fontSelect) next.fontFamily = fontSelect.value || 'default';

    return next;
  }

  function saveCurrent() {
    const next = readForm();
    renderForm(next);
    chrome.storage.local.set(next, () => {
      showStatus('Guardado');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      renderForm(stored);
    });

    for (const key of BOOLEAN_KEYS) {
      const input = document.getElementById(key);
      if (input) input.addEventListener('change', saveCurrent);
    }

    for (const id of ['fontFamily', 'fontSizePx', 'lineHeight', 'codeFontSizePx']) {
      const input = document.getElementById(id);
      if (input) input.addEventListener('change', saveCurrent);
    }

    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        renderForm(RESET_SETTINGS);
        chrome.storage.local.clear(() => {
          chrome.storage.local.set(RESET_SETTINGS, () => {
            showStatus('Restablecido');
          });
        });
      });
    }
  });
})();
