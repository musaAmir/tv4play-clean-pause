// ==UserScript==
// @name         TV4 Play — Ren Pausbild
// @namespace    https://github.com/musaAmir/tv4play-clean-pause
// @version      1.0.0
// @description  Tar bort pausreklam och svart skärm på TV4 Play så att stillbilden alltid syns när du pausar. Tryck H för att dölja/visa spelarkontrollerna.
// @author       Amir Musa
// @license      MIT
// @homepageURL  https://github.com/musaAmir/tv4play-clean-pause
// @supportURL   https://github.com/musaAmir/tv4play-clean-pause/issues
// @match        https://www.tv4play.se/*
// @match        https://tv4play.se/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  "use strict";

  if (window.__tv4CleanPauseInitialized) return;
  window.__tv4CleanPauseInitialized = true;

  const STYLE_ID = "tv4-clean-pause-style";
  const CSS = `
    .avod-web-player-pause,
    .avod-web-player-pause .pause-image,
    .visit-advertiser-link,
    .avod-web-player-skin div:has(> div > #close-pause-ad-button):not(:has(#skin-container)) {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    html[data-tv4-clean-pause-hide-ui="on"] #skin-container {
      opacity: 0 !important;
      pointer-events: none !important;
      transition: opacity 0.12s ease !important;
    }
  `;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  const observed = new WeakSet();
  let dismissing = false;

  function dismissPauseAd(pauseEl) {
    if (dismissing || !pauseEl || pauseEl.style.display === "none") return;
    dismissing = true;
    try {
      const closeBtn = document.getElementById("close-pause-ad-button");
      if (closeBtn) {
        closeBtn.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: false, cancelable: true })
        );
      }
      if (pauseEl.style.display !== "none") {
        pauseEl.style.display = "none";
      }
      const visitLink = document.querySelector(".visit-advertiser-link");
      if (visitLink && visitLink.style.visibility !== "hidden") {
        visitLink.style.visibility = "hidden";
      }
    } finally {
      dismissing = false;
    }
  }

  function watchPauseContainer(pauseEl) {
    if (!pauseEl || observed.has(pauseEl)) return;
    observed.add(pauseEl);
    new MutationObserver(() => dismissPauseAd(pauseEl)).observe(pauseEl, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    dismissPauseAd(pauseEl);
  }

  function scan() {
    for (const el of document.querySelectorAll(".avod-web-player-pause")) {
      watchPauseContainer(el);
      dismissPauseAd(el);
    }
  }

  function isTextInput(target) {
    if (!(target instanceof Element)) return false;
    return (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable
    );
  }

  const root = document.documentElement;
  injectStyle();

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.classList.contains("avod-web-player-pause")) {
          watchPauseContainer(node);
        } else if (node.querySelector) {
          const found = node.querySelector(".avod-web-player-pause");
          if (found) watchPauseContainer(found);
        }
      }
    }
  }).observe(root, { childList: true, subtree: true });

  document.addEventListener(
    "pause",
    (e) => {
      if (e.target instanceof HTMLVideoElement) scan();
    },
    true
  );

  document.addEventListener(
    "play",
    (e) => {
      if (e.target instanceof HTMLVideoElement) {
        root.removeAttribute("data-tv4-clean-pause-hide-ui");
      }
    },
    true
  );

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== "h" && e.key !== "H") return;
    if (isTextInput(e.target) || !document.getElementById("skin-container")) return;

    if (root.getAttribute("data-tv4-clean-pause-hide-ui") === "on") {
      root.removeAttribute("data-tv4-clean-pause-hide-ui");
    } else {
      root.setAttribute("data-tv4-clean-pause-hide-ui", "on");
    }
  });

  scan();
})();
