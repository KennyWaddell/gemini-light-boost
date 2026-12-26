(() => {
  'use strict';

  const { FONT_FAMILIES, DEFAULT_SETTINGS, sanitizeSettings } = globalThis.GLBSettings;

  let settings = { ...DEFAULT_SETTINGS };
  let sidebarCollapsed = false;
  let lastUrl = location.href;
  let observedChatWindow = null;
  let activeChatObserver = null;
  let copyScheduled = false;
  let navScheduled = false;
  let scrollNavScheduled = false;
  let lastQuerySignature = '';
  let navHideTimer = null;
  let routeCollapseTimer = null;
  let routeNavTimer = null;
  let routeReattachTimer = null;
  let routeClickTimer = null;
  let routeClickFallbackTimer = null;
  let routeReattachRetryTimer = null;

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
    if (settings.messageNav) {
      updateMessageNav(true);
    } else if (navHideTimer) {
      clearTimeout(navHideTimer);
      navHideTimer = null;
      lastQuerySignature = '';
    }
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

      let btnTimer = null;
      const flashLabel = (label, ms) => {
        btn.textContent = label;
        if (btnTimer) clearTimeout(btnTimer);
        btnTimer = setTimeout(() => {
          btn.textContent = '⚡ Copiar rápido';
          btnTimer = null;
        }, ms);
      };

      btn.addEventListener('click', async () => {
        const text = (content.innerText || '').trim();
        if (!text) {
          flashLabel('Sin texto', 1200);
          return;
        }
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          flashLabel('✖ Portapapeles no disponible', 1600);
          return;
        }
        try {
          await navigator.clipboard.writeText(text);
          flashLabel('✔ Copiado', 1200);
        } catch {
          flashLabel('✖ Error al copiar', 1500);
        }
      });

      wrap.appendChild(btn);
      content.insertAdjacentElement('afterend', wrap);
    }
  }

  function getQueries() {
    return Array.from(document.querySelectorAll('user-query'));
  }

  function getQueryPreview(queryEl) {
    const textEl = queryEl.querySelector('.query-text, .query-text-line');
    const source = textEl ? textEl.textContent : queryEl.textContent;
    return (source || '').replace(/\s+/g, ' ').trim();
  }

  function buildQuerySignature(queries) {
    if (!queries.length) return '0';
    const first = getQueryPreview(queries[0]).slice(0, 24);
    const last = getQueryPreview(queries[queries.length - 1]).slice(0, 24);
    return `${queries.length}:${first}:${last}`;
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
    showMessageNavTemporarily();
  }

  function highlightActiveTick(activeIdx, total) {
    const nav = document.getElementById('glb-msg-nav');
    if (!nav) return;
    const counter = nav.querySelector('.glb-nav-counter');
    if (counter) counter.textContent = `${activeIdx + 1}/${total}`;

    const prevBtn = nav.querySelector('[data-glb-nav="prev"]');
    const nextBtn = nav.querySelector('[data-glb-nav="next"]');
    if (prevBtn) prevBtn.disabled = activeIdx <= 0;
    if (nextBtn) nextBtn.disabled = activeIdx >= total - 1;

    const ticks = nav.querySelectorAll('.glb-nav-tick');
    ticks.forEach((tick, idx) => {
      tick.classList.toggle('glb-active', idx === activeIdx);
    });
  }

  function showMessageNavTemporarily() {
    const nav = document.getElementById('glb-msg-nav');
    if (!nav || !settings.messageNav) return;
    nav.classList.remove('glb-nav-hidden');
    if (navHideTimer) clearTimeout(navHideTimer);
    navHideTimer = setTimeout(() => {
      navHideTimer = null;
      if (!nav.matches(':hover') && !nav.matches(':focus-within')) {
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
      if (navHideTimer) {
        clearTimeout(navHideTimer);
        navHideTimer = null;
      }
      nav.classList.remove('glb-nav-hidden');
    });
    nav.addEventListener('mouseleave', showMessageNavTemporarily);
    nav.addEventListener('focusin', () => {
      if (navHideTimer) {
        clearTimeout(navHideTimer);
        navHideTimer = null;
      }
      nav.classList.remove('glb-nav-hidden');
    });
    nav.addEventListener('focusout', showMessageNavTemporarily);

    const makeCtrl = (label, title, roleKey, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glb-nav-ctrl';
      btn.textContent = label;
      btn.title = title;
      btn.setAttribute('aria-label', title);
      if (roleKey) btn.dataset.glbNav = roleKey;
      btn.addEventListener('click', onClick);
      return btn;
    };

    nav.appendChild(
      makeCtrl('1º', 'Ir al primer mensaje', 'first', () => {
        scrollToQuery(getQueries(), 0);
      })
    );

    nav.appendChild(
      makeCtrl('▲', 'Mensaje anterior', 'prev', () => {
        const queries = getQueries();
        scrollToQuery(queries, getCurrentQueryIndex(queries) - 1);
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
      makeCtrl('▼', 'Mensaje siguiente', 'next', () => {
        const queries = getQueries();
        scrollToQuery(queries, getCurrentQueryIndex(queries) + 1);
      })
    );

    nav.appendChild(
      makeCtrl('Fin', 'Ir al último mensaje', 'last', () => {
        const queries = getQueries();
        if (!queries.length) return;
        const responses = document.querySelectorAll('model-response');
        const lastTarget = responses.length ? responses[responses.length - 1] : queries[queries.length - 1];
        lastTarget.scrollIntoView({ behavior: 'auto', block: 'end' });
        highlightActiveTick(queries.length - 1, queries.length);
        showMessageNavTemporarily();
      })
    );

    document.body.appendChild(nav);
    return nav;
  }

  function updateMessageNav(force = false) {
    if (!settings.messageNav || !document.body) return;
    const queries = getQueries();
    const signature = buildQuerySignature(queries);
    if (!force && signature === lastQuerySignature) return;
    lastQuerySignature = signature;

    const nav = ensureMessageNav();
    if (!nav) return;

    nav.style.display = queries.length > 0 ? 'flex' : 'none';
    const ticks = nav.querySelector('.glb-nav-ticks');
    if (!ticks) return;

    while (ticks.firstChild) ticks.removeChild(ticks.firstChild);

    queries.forEach((q, idx) => {
      const preview = getQueryPreview(q).slice(0, 60);
      const tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'glb-nav-tick';
      const label = `${idx + 1}. ${preview || 'Mensaje'}`;
      tick.title = label;
      tick.setAttribute('aria-label', label);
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
    const candidates = [
      ...document.querySelectorAll(
        'button[aria-label="Cerrar barra lateral"], button[aria-label="Collapse menu"], button[aria-label="Close sidebar"]'
      ),
      ...sidenavOpen.querySelectorAll('button[data-test-id="side-nav-menu-button"], side-nav-menu-button button')
    ];
    const closeBtn = candidates.find((el) => el.offsetParent !== null) || candidates[0];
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
    lastQuerySignature = '';

    if (routeReattachTimer) clearTimeout(routeReattachTimer);
    if (routeReattachRetryTimer) clearTimeout(routeReattachRetryTimer);
    routeReattachTimer = setTimeout(() => {
      routeReattachTimer = null;
      if (!attachChatObserver(null)) {
        routeReattachRetryTimer = setTimeout(() => {
          routeReattachRetryTimer = null;
          attachChatObserver(null);
        }, 500);
      }
    }, 150);

    if (routeNavTimer) clearTimeout(routeNavTimer);
    if (settings.messageNav) {
      routeNavTimer = setTimeout(() => {
        routeNavTimer = null;
        updateMessageNav(true);
      }, 220);
    }

    if (routeCollapseTimer) clearTimeout(routeCollapseTimer);
    if (!settings.autoCollapseSidebar) return;
    sidebarCollapsed = false;
    routeCollapseTimer = setTimeout(() => {
      routeCollapseTimer = null;
      tryCollapseSidebar();
    }, 80);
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
    if (observedChatWindow === chatWindow && chatWindow.isConnected) return true;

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
    window.addEventListener('hashchange', onRouteChange);
    document.addEventListener(
      'scroll',
      (e) => {
        if (!settings.messageNav || scrollNavScheduled) return;
        const t = e.target;
        if (
          !t ||
          (t !== document &&
            t !== document.documentElement &&
            !(t instanceof Element &&
              t.matches('infinite-scroller.chat-history, #chat-history, .chat-history-scroll-container')))
        ) {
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
        if (!(e.target instanceof Element) || !e.target.closest('bard-sidenav a[href]')) return;
        const prevUrl = location.href;
        if (routeClickTimer) clearTimeout(routeClickTimer);
        if (routeClickFallbackTimer) clearTimeout(routeClickFallbackTimer);
        routeClickTimer = setTimeout(() => {
          routeClickTimer = null;
          onRouteChange();
          if (location.href === prevUrl) {
            routeClickFallbackTimer = setTimeout(() => {
              routeClickFallbackTimer = null;
              onRouteChange();
            }, 500);
          }
        }, 120);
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
      setTimeout(() => bootObserver.disconnect(), 30000);
    }
  }

  applySettings();

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) return;
      settings = sanitizeSettings(stored);
      applySettings();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const next = { ...settings };
      for (const [key, change] of Object.entries(changes)) {
        if (Object.prototype.hasOwnProperty.call(change, 'newValue')) {
          next[key] = change.newValue;
        } else {
          delete next[key];
        }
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
