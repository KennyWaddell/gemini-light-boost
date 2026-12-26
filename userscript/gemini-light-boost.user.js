// ==UserScript==
// @name         Gemini Light Boost
// @namespace    https://gemini.google.com/
// @version      1.0.0
// @description  Aligera gemini.google.com: fondo negro sólido, texto 17.5px, oculta secciones no usadas, minimiza la barra al iniciar/cambiar de chat, virtualiza chats largos y añade copiado rápido.
// @match        https://gemini.google.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STYLE_ID = 'gemini-light-boost-style';

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;

    const css = `
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important;
        scroll-behavior: auto !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: none !important;
        text-shadow: none !important;
        will-change: auto !important;
      }

      html,
      body,
      chat-app,
      bard-sidenav-container,
      chat-window,
      chat-window.show-lm-background,
      .chat-container {
        background: #0a0a0a !important;
        background-image: none !important;
      }

      chat-loading-animation,
      .lm-glow,
      .nl-bg-layer,
      .nl-blob,
      .gradient-strip,
      .top-gradient-container,
      .bottom-gradient-container,
      .mat-ripple-element,
      .mat-mdc-button-persistent-ripple,
      .mdc-button__ripple {
        display: none !important;
      }

      expandable-section[storagekey="notebooks"],
      gem-nav-list-item:has(a[href="/students"]),
      gem-nav-list-item:has(a[href="/scheduled"]),
      gem-nav-list-item:has(a[href="library"]),
      gem-nav-list-item:has(a[href="/library"]),
      chat-spark-toggle,
      hallucination-disclaimer {
        display: none !important;
      }

      user-query,
      user-query .query-text,
      model-response,
      message-content,
      message-content p,
      message-content li,
      rich-textarea .ql-editor,
      rich-textarea .ql-editor p {
        font-size: 17.5px !important;
        line-height: 1.6 !important;
      }

      user-query ol,
      user-query ul,
      message-content ol,
      message-content ul {
        padding-inline-start: 28px !important;
      }

      .conversation-container {
        content-visibility: auto;
        contain-intrinsic-size: auto 360px;
      }

      input-area-v2 {
        contain: layout style;
      }

      .glb-fast-copy-wrap {
        display: flex;
        justify-content: flex-end;
        margin: 6px 0 2px 0;
      }

      .glb-fast-copy-btn {
        background: #1b1c1d;
        color: #e3e3e3;
        border: 1px solid #3c4043;
        border-radius: 14px;
        padding: 4px 12px;
        font-size: 12.5px;
        line-height: 1.4;
        cursor: pointer;
        font-family: inherit;
      }

      .glb-fast-copy-btn:hover {
        background: #282a2c;
        border-color: #5f6368;
      }

      .glb-fast-copy-btn:focus-visible {
        outline: 2px solid #8ab4f8 !important;
        outline-offset: 2px;
      }
    `;

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function addFastCopyButtons(root = document) {
    const responses = root.querySelectorAll('model-response:not([data-glb-copy])');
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

  function setupDomObservers() {
    let sidebarCollapsed = false;
    let lastUrl = location.href;
    let observedChatWindow = null;
    let activeChatObserver = null;
    let copyScheduled = false;
    let routeCollapseTimer = null;
    let routeReattachTimer = null;
    let routeReattachRetryTimer = null;
    let routeClickTimer = null;
    let routeClickFallbackTimer = null;

    const tryCollapseSidebar = () => {
      if (sidebarCollapsed) return true;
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
    };

    const scheduleFastCopy = (scope) => {
      if (copyScheduled) return;
      copyScheduled = true;
      requestAnimationFrame(() => {
        copyScheduled = false;
        addFastCopyButtons(scope);
      });
    };

    const attachChatObserver = (bootObserver) => {
      const chatWindow = document.querySelector('chat-window');
      if (!chatWindow) return false;
      if (observedChatWindow === chatWindow && chatWindow.isConnected) return true;

      observedChatWindow = chatWindow;
      if (activeChatObserver) activeChatObserver.disconnect();
      if (bootObserver && sidebarCollapsed) bootObserver.disconnect();

      addFastCopyButtons(chatWindow);
      activeChatObserver = new MutationObserver(() => {
        onRouteChange();
        scheduleFastCopy(chatWindow);
      });
      activeChatObserver.observe(chatWindow, { childList: true, subtree: true });
      return true;
    };

    const onRouteChange = () => {
      if (location.href === lastUrl) return;
      lastUrl = location.href;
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
      if (routeCollapseTimer) clearTimeout(routeCollapseTimer);
      sidebarCollapsed = false;
      routeCollapseTimer = setTimeout(() => {
        routeCollapseTimer = null;
        tryCollapseSidebar();
      }, 80);
    };

    const start = () => {
      if (!document.body) return;

      window.addEventListener('popstate', onRouteChange);
      window.addEventListener('hashchange', onRouteChange);
      document.addEventListener('click', (e) => {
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
      }, true);

      const bootObserver = new MutationObserver(() => {
        tryCollapseSidebar();
        attachChatObserver(bootObserver);
        if (sidebarCollapsed && observedChatWindow) {
          bootObserver.disconnect();
        }
      });

      tryCollapseSidebar();
      attachChatObserver(bootObserver);

      if (!sidebarCollapsed || !observedChatWindow) {
        bootObserver.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => bootObserver.disconnect(), 30000);
      }
    };

    if (document.body) {
      start();
    } else {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    }
  }

  injectStyles();
  setupDomObservers();
})();
