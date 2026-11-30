(() => {
  'use strict';

  const FONT_FAMILIES = {
    default: '',
    system: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    roboto: "'Roboto', 'Noto Sans', Arial, sans-serif",
    verdana: "'Verdana', 'DejaVu Sans', Geneva, sans-serif",
    serif: "'Georgia', 'Liberation Serif', 'Times New Roman', serif",
    mono: "'DejaVu Sans Mono', 'JetBrains Mono', Consolas, monospace"
  };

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

  let settings = { ...DEFAULT_SETTINGS };
  let sidebarCollapsed = false;
  let lastUrl = location.href;
  let observedChatWindow = null;
  let activeChatObserver = null;
  let copyScheduled = false;
  let navScheduled = false;
  let scrollNavScheduled = false;
  let lastQueryCount = -1;
  let navHideTimer = null;

  function sanitizeSettings(raw) {
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
    const clean = { ...DEFAULT_SETTINGS };

    for (const key of BOOLEAN_KEYS) {
      if (typeof raw[key] === 'boolean') clean[key] = raw[key];
    }

    const fontNum = Number(raw.fontSizePx);
    if (Number.isFinite(fontNum)) {
      clean.fontSizePx = fontNum <= 0 ? 0 : Math.min(28, Math.max(12, fontNum));
    }

    const lineNum = Number(raw.lineHeight);
    if (Number.isFinite(lineNum)) {
      clean.lineHeight = lineNum <= 0 ? 0 : Math.min(2.2, Math.max(1.2, Math.round(lineNum * 10) / 10));
    }

    const codeFontNum = Number(raw.codeFontSizePx);
    if (Number.isFinite(codeFontNum)) {
      clean.codeFontSizePx = codeFontNum <= 0 ? 0 : Math.min(24, Math.max(11, codeFontNum));
    }

    clean.fontFamily = Object.prototype.hasOwnProperty.call(FONT_FAMILIES, raw.fontFamily)
      ? raw.fontFamily
      : 'default';

    return clean;
  }

  function applySettings() {
    const root = document.documentElement;
    if (!root) return;

    root.classList.toggle('glb-solid-bg', settings.solidBg);
    root.classList.toggle('glb-reduce-effects', settings.reduceEffects);
    root.classList.toggle('glb-virtualize', settings.virtualizeChats);
    root.classList.toggle('glb-hide-extras', settings.hideExtras);
    root.classList.toggle('glb-fast-copy', settings.fastCopy);
    root.classList.toggle('glb-isolate-input', settings.isolateInput);
    root.classList.toggle('glb-code-wrap', settings.codeWrap);
    root.classList.toggle('glb-msg-nav', settings.messageNav);
    root.classList.toggle('glb-full-user-msg', settings.fullWidthUserMsg);

    if (settings.fontSizePx > 0) {
      root.classList.add('glb-custom-font');
      root.style.setProperty('--glb-font-size', `${settings.fontSizePx}px`);
    } else {
      root.classList.remove('glb-custom-font');
      root.style.removeProperty('--glb-font-size');
    }

    if (settings.lineHeight > 0) {
      root.classList.add('glb-custom-line-height');
      root.style.setProperty('--glb-line-height', String(settings.lineHeight));
    } else {
      root.classList.remove('glb-custom-line-height');
      root.style.removeProperty('--glb-line-height');
    }

    if (settings.codeFontSizePx > 0) {
      root.classList.add('glb-custom-code-font');
      root.style.setProperty('--glb-code-font-size', `${settings.codeFontSizePx}px`);
    } else {
      root.classList.remove('glb-custom-code-font');
      root.style.removeProperty('--glb-code-font-size');
    }

    const familyCss = FONT_FAMILIES[settings.fontFamily] || '';
    if (familyCss) {
      root.classList.add('glb-custom-font-family');
      root.style.setProperty('--glb-font-family', familyCss);
    } else {
      root.classList.remove('glb-custom-font-family');
      root.style.removeProperty('--glb-font-family');
    }

    if (settings.fastCopy) addFastCopyButtons(document);
    if (settings.messageNav) updateMessageNav(true);
  }

  function addFastCopyButtons(scope = document) {
    if (!settings.fastCopy) return;
    const responses = scope.querySelectorAll('model-response:not([data-glb-copy])');
    for (const resp of responses) {
      const content = resp.querySelector('message-content');
      if (!content) continue;

      resp.dataset.glbCopy = '1';

      const wrap = document.createElement('div');
      wrap.className = 'glb-fast-copy-wrap';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glb-fast-copy-btn';
      btn.textContent = '⚡ Copiar rápido';

      btn.addEventListener('click', async () => {
        const text = (content.innerText || '').trim();
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = '✔ Copiado';
          setTimeout(() => {
            btn.textContent = '⚡ Copiar rápido';
          }, 1200);
        } catch {
          btn.textContent = '✖ Error al copiar';
          setTimeout(() => {
            btn.textContent = '⚡ Copiar rápido';
          }, 1500);
        }
      });

      wrap.appendChild(btn);
      content.insertAdjacentElement('afterend', wrap);
    }
  }

  function getQueries() {
    return Array.from(document.querySelectorAll('user-query'));
  }

  function getCurrentQueryIndex(queries) {
    if (!queries.length) return -1;
    const anchorY = window.innerHeight * 0.35;
    let bestIdx = 0;

    for (let i = 0; i < queries.length; i++) {
      const rect = queries[i].getBoundingClientRect();
      if (rect.top <= anchorY + 40) {
        bestIdx = i;
      } else {
        break;
      }
    }
    return bestIdx;
  }

  function scrollToQuery(queries, index) {
    if (!queries.length) return;
    const clamped = Math.max(0, Math.min(queries.length - 1, index));
    queries[clamped].scrollIntoView({ behavior: 'auto', block: 'start' });
    highlightActiveTick(clamped, queries.length);
  }

  function highlightActiveTick(activeIdx, total) {
    const nav = document.getElementById('glb-msg-nav');
    if (!nav) return;
    const counter = nav.querySelector('.glb-nav-counter');
    if (counter) counter.textContent = `${activeIdx + 1}/${total}`;
    const ticks = nav.querySelectorAll('.glb-nav-tick');
    ticks.forEach((tick, idx) => {
      tick.classList.toggle('glb-active', idx === activeIdx);
    });
  }

  function showMessageNavTemporarily() {
    const nav = document.getElementById('glb-msg-nav');
    if (!nav) return;
    nav.classList.remove('glb-nav-hidden');
    if (navHideTimer) clearTimeout(navHideTimer);
    navHideTimer = setTimeout(() => {
      if (!nav.matches(':hover')) {
        nav.classList.add('glb-nav-hidden');
      }
    }, 5000);
  }

  function ensureMessageNav() {
    let nav = document.getElementById('glb-msg-nav');
    if (nav) return nav;
    if (!document.body) return null;

    nav = document.createElement('aside');
    nav.id = 'glb-msg-nav';
    nav.setAttribute('aria-label', 'Navegador de mensajes');
    nav.addEventListener('mouseenter', () => {
      if (navHideTimer) clearTimeout(navHideTimer);
      nav.classList.remove('glb-nav-hidden');
    });
    nav.addEventListener('mouseleave', () => {
      showMessageNavTemporarily();
    });

    const makeCtrl = (label, title, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glb-nav-ctrl';
      btn.textContent = label;
      btn.title = title;
      btn.addEventListener('click', onClick);
      return btn;
    };

    nav.appendChild(
      makeCtrl('1º', 'Ir al primer mensaje', () => {
        const queries = getQueries();
        scrollToQuery(queries, 0);
      })
    );

    nav.appendChild(
      makeCtrl('▲', 'Mensaje anterior', () => {
        const queries = getQueries();
        const curr = getCurrentQueryIndex(queries);
        scrollToQuery(queries, curr - 1);
      })
    );

    const counter = document.createElement('span');
    counter.className = 'glb-nav-counter';
    counter.textContent = '0/0';
    nav.appendChild(counter);

    const ticks = document.createElement('div');
    ticks.className = 'glb-nav-ticks';
    nav.appendChild(ticks);

    nav.appendChild(
      makeCtrl('▼', 'Mensaje siguiente', () => {
        const queries = getQueries();
        const curr = getCurrentQueryIndex(queries);
        scrollToQuery(queries, curr + 1);
      })
    );

    nav.appendChild(
      makeCtrl('Fin', 'Ir al último mensaje', () => {
        const queries = getQueries();
        if (!queries.length) return;
        const responses = document.querySelectorAll('model-response');
        const lastTarget = responses.length ? responses[responses.length - 1] : queries[queries.length - 1];
        lastTarget.scrollIntoView({ behavior: 'auto', block: 'end' });
        highlightActiveTick(queries.length - 1, queries.length);
      })
    );

    document.body.appendChild(nav);
    return nav;
  }

  function updateMessageNav(force = false) {
    if (!settings.messageNav || !document.body) return;
    const queries = getQueries();
    if (!force && queries.length === lastQueryCount) return;
    lastQueryCount = queries.length;

    const nav = ensureMessageNav();
    if (!nav) return;

    nav.style.display = queries.length > 0 ? 'flex' : 'none';
    const ticks = nav.querySelector('.glb-nav-ticks');
    if (!ticks) return;

    while (ticks.firstChild) ticks.removeChild(ticks.firstChild);

    queries.forEach((q, idx) => {
      const preview = (q.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'glb-nav-tick';
      tick.title = `${idx + 1}. ${preview || 'Mensaje'}`;
      tick.addEventListener('click', () => {
        scrollToQuery(getQueries(), idx);
      });
      ticks.appendChild(tick);
    });

    if (queries.length > 0) {
      highlightActiveTick(getCurrentQueryIndex(queries), queries.length);
      showMessageNavTemporarily();
    }
  }

  function tryCollapseSidebar() {
    if (!settings.autoCollapseSidebar || sidebarCollapsed) return true;
    const sidenavOpen = document.querySelector('bard-sidenav.sidenav-open');
    if (!sidenavOpen) return false;
    const closeBtn =
      document.querySelector(
        'button[aria-label="Cerrar barra lateral"], button[aria-label="Collapse menu"], button[aria-label="Close sidebar"]'
      ) ||
      sidenavOpen.querySelector('button[data-test-id="side-nav-menu-button"], side-nav-menu-button button');
    if (closeBtn) {
      sidebarCollapsed = true;
      closeBtn.click();
      return true;
    }
    return false;
  }

  function onRouteChange() {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    lastQueryCount = -1;
    if (settings.messageNav) setTimeout(() => updateMessageNav(true), 200);
    if (!settings.autoCollapseSidebar) return;
    sidebarCollapsed = false;
    setTimeout(tryCollapseSidebar, 80);
  }

  function scheduleChatUpdates(scope) {
    if (settings.fastCopy && !copyScheduled) {
      copyScheduled = true;
      requestAnimationFrame(() => {
        copyScheduled = false;
        addFastCopyButtons(scope);
      });
    }
    if (settings.messageNav && !navScheduled) {
      navScheduled = true;
      requestAnimationFrame(() => {
        navScheduled = false;
        updateMessageNav(false);
      });
    }
  }

  function attachChatObserver(bootObserver) {
    const chatWindow = document.querySelector('chat-window');
    if (!chatWindow) return false;
    if (observedChatWindow === chatWindow) return true;

    observedChatWindow = chatWindow;
    if (activeChatObserver) activeChatObserver.disconnect();
    if (bootObserver && (!settings.autoCollapseSidebar || sidebarCollapsed)) {
      bootObserver.disconnect();
    }

    addFastCopyButtons(chatWindow);
    updateMessageNav(true);
    activeChatObserver = new MutationObserver(() => {
      onRouteChange();
      scheduleChatUpdates(chatWindow);
    });
    activeChatObserver.observe(chatWindow, { childList: true, subtree: true });
    return true;
  }

  function initObservers() {
    if (!document.body) return;

    window.addEventListener('popstate', onRouteChange);
    document.addEventListener(
      'scroll',
      (e) => {
        if (!settings.messageNav || scrollNavScheduled) return;
        const t = e.target;
        if (!t || (t !== document && !t.matches?.('infinite-scroller.chat-history, #chat-history, .chat-history-scroll-container'))) {
          return;
        }
        scrollNavScheduled = true;
        requestAnimationFrame(() => {
          scrollNavScheduled = false;
          const queries = getQueries();
          if (queries.length > 0) {
            highlightActiveTick(getCurrentQueryIndex(queries), queries.length);
          }
        });
      },
      { passive: true, capture: true }
    );
    document.addEventListener(
      'click',
      (e) => {
        if (e.target && e.target.closest('bard-sidenav a[href]')) {
          setTimeout(onRouteChange, 120);
        }
      },
      true
    );

    const bootObserver = new MutationObserver(() => {
      tryCollapseSidebar();
      attachChatObserver(bootObserver);
      if ((!settings.autoCollapseSidebar || sidebarCollapsed) && observedChatWindow) {
        bootObserver.disconnect();
      }
    });

    tryCollapseSidebar();
    attachChatObserver(bootObserver);

    if ((!sidebarCollapsed && settings.autoCollapseSidebar) || !observedChatWindow) {
      bootObserver.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => bootObserver.disconnect(), 12000);
    }
  }

  applySettings();

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      settings = sanitizeSettings(stored);
      applySettings();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const next = { ...settings };
      for (const [key, change] of Object.entries(changes)) {
        next[key] = change.newValue;
      }
      settings = sanitizeSettings(next);
      applySettings();
    });
  }

  if (document.body) {
    initObservers();
  } else {
    document.addEventListener('DOMContentLoaded', initObservers, { once: true });
  }
})();
