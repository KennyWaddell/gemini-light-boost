(() => {
  'use strict';

  const { DEFAULT_SETTINGS, RESET_SETTINGS, BOOLEAN_KEYS, sanitizeSettings } = globalThis.GLBSettings;

  let statusTimer = null;
  let lastSavedJson = '';

  function showStatus(text, isError = false) {
    const el = document.getElementById('statusMsg');
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? '#f28b82' : '#81c995';
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      el.textContent = '';
      statusTimer = null;
    }, isError ? 2000 : 1200);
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
    const raw = {};
    for (const key of BOOLEAN_KEYS) {
      const input = document.getElementById(key);
      if (input) raw[key] = input.checked;
    }

    const fontInput = document.getElementById('fontSizePx');
    if (fontInput) raw.fontSizePx = fontInput.value;

    const lineInput = document.getElementById('lineHeight');
    if (lineInput) raw.lineHeight = lineInput.value;

    const codeFontInput = document.getElementById('codeFontSizePx');
    if (codeFontInput) raw.codeFontSizePx = codeFontInput.value;

    const fontSelect = document.getElementById('fontFamily');
    if (fontSelect) raw.fontFamily = fontSelect.value;

    return sanitizeSettings(raw);
  }

  function persistSettings(next, successLabel) {
    chrome.storage.local.set(next, () => {
      if (chrome.runtime && chrome.runtime.lastError) {
        showStatus('Error al guardar', true);
        return;
      }
      lastSavedJson = JSON.stringify(next);
      showStatus(successLabel);
    });
  }

  function saveCurrent() {
    const next = readForm();
    renderForm(next);
    if (JSON.stringify(next) === lastSavedJson) return;
    persistSettings(next, 'Guardado');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const versionEl = document.querySelector('.version');
    if (versionEl && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
      versionEl.textContent = `v${chrome.runtime.getManifest().version}`;
    }

    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) {
        renderForm(DEFAULT_SETTINGS);
        showStatus('Error al leer ajustes', true);
        return;
      }
      const clean = sanitizeSettings(stored);
      lastSavedJson = JSON.stringify(clean);
      renderForm(clean);
    });

    for (const key of BOOLEAN_KEYS) {
      const input = document.getElementById(key);
      if (input) input.addEventListener('change', saveCurrent);
    }

    for (const id of ['fontFamily', 'fontSizePx', 'lineHeight', 'codeFontSizePx']) {
      const input = document.getElementById(id);
      if (!input) continue;
      input.addEventListener('change', saveCurrent);
      if (input.tagName === 'INPUT') {
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') saveCurrent();
        });
      }
    }

    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        renderForm(RESET_SETTINGS);
        persistSettings(RESET_SETTINGS, 'Restablecido');
      });
    }
  });
})();
