(() => {
  if (window.__tv4CleanPauseInitialized) return;
  window.__tv4CleanPauseInitialized = true;

  const DEFAULT_SETTINGS = {
    enabled: true,
    hideControlsOnPause: false,
  };

  let settings = { ...DEFAULT_SETTINGS };
  let dismissedCount = 0;
  let dismissing = false;
  let uiHiddenManually = false;
  let uiHiddenByAutoPause = false;
  let autoHideTimestamp = 0;
  let lastPointer = null;

  const observedPauseContainers = new WeakSet();
  const root = document.documentElement;

  function applyRootAttributes() {
    if (!root) return;
    if (settings.enabled) {
      root.removeAttribute("data-tv4-clean-pause");
    } else {
      root.setAttribute("data-tv4-clean-pause", "off");
      setUiHidden(false);
    }
  }

  function setUiHidden(hidden) {
    if (!root) return;
    if (hidden && settings.enabled) {
      root.setAttribute("data-tv4-clean-pause-hide-ui", "on");
    } else {
      root.removeAttribute("data-tv4-clean-pause-hide-ui");
      uiHiddenManually = false;
      uiHiddenByAutoPause = false;
    }
  }

  function isTextInput(target) {
    if (!target || !(target instanceof Element)) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    return target.isContentEditable;
  }

  function dismissPauseAd(pauseEl) {
    if (!settings.enabled || dismissing || !pauseEl) return false;
    if (pauseEl.style.display === "none") return false;

    dismissing = true;
    try {
      const closeBtn = document.getElementById("close-pause-ad-button");
      if (closeBtn) {
        // TV4 Play binds `closeBtn.onpointerdown = () => this.hide()` which resets
        // `isPauseAd: false`, hides `.avod-web-player-pause`, and restores normal skin controls.
        closeBtn.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: false,
            cancelable: true,
          })
        );
      }

      // Fallback in case the close button handler hasn't attached yet
      if (pauseEl.style.display !== "none") {
        pauseEl.style.display = "none";
      }

      const visitLink = document.querySelector(".visit-advertiser-link");
      if (visitLink && visitLink.style.visibility !== "hidden") {
        visitLink.style.visibility = "hidden";
      }

      dismissedCount += 1;
      return true;
    } finally {
      dismissing = false;
    }
  }

  function watchPauseContainer(pauseEl) {
    if (!pauseEl || observedPauseContainers.has(pauseEl)) return;
    observedPauseContainers.add(pauseEl);

    const attrObserver = new MutationObserver(() => {
      dismissPauseAd(pauseEl);
    });
    attrObserver.observe(pauseEl, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });

    // Dismiss immediately if already active on mount/load
    dismissPauseAd(pauseEl);
  }

  function scanForPauseContainers(scope = document) {
    if (!scope || !scope.querySelectorAll) return;
    const containers = scope.querySelectorAll(".avod-web-player-pause");
    for (const el of containers) {
      watchPauseContainer(el);
      dismissPauseAd(el);
    }
  }

  function startDomObserver() {
    const target = document.documentElement;
    if (!target) return;

    const treeObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.classList.contains("avod-web-player-pause")) {
            watchPauseContainer(node);
          } else if (node.querySelector) {
            const found = node.querySelector(".avod-web-player-pause");
            if (found) watchPauseContainer(found);
          }
        }
      }
    });

    treeObserver.observe(target, { childList: true, subtree: true });
    scanForPauseContainers();
  }

  // Listen to video pause/play events (capture phase because media events don't bubble)
  document.addEventListener(
    "pause",
    (event) => {
      if (!settings.enabled) return;
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (!target.classList.contains("main") && !target.closest(".avod-web-player-media")) {
        return;
      }

      scanForPauseContainers();

      if (settings.hideControlsOnPause) {
        uiHiddenByAutoPause = true;
        uiHiddenManually = false;
        autoHideTimestamp = Date.now();
        lastPointer = null;
        setUiHidden(true);
      }
    },
    true
  );

  document.addEventListener(
    "play",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLVideoElement)) return;
      if (uiHiddenByAutoPause || uiHiddenManually) {
        setUiHidden(false);
      }
    },
    true
  );

  // Restore auto-hidden controls when the user intentionally moves the mouse
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!uiHiddenByAutoPause) return;
      if (Date.now() - autoHideTimestamp < 400) {
        lastPointer = { x: event.clientX, y: event.clientY };
        return;
      }
      if (!lastPointer) {
        lastPointer = { x: event.clientX, y: event.clientY };
        return;
      }
      const dx = event.clientX - lastPointer.x;
      const dy = event.clientY - lastPointer.y;
      if (dx * dx + dy * dy > 400) {
        setUiHidden(false);
      }
    },
    { passive: true }
  );

  // Press H to toggle hiding/showing the player controls overlay on demand
  document.addEventListener("keydown", (event) => {
    if (!settings.enabled) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "h" && event.key !== "H") return;
    if (isTextInput(event.target)) return;
    if (!document.getElementById("skin-container")) return;

    const currentlyHidden = root.getAttribute("data-tv4-clean-pause-hide-ui") === "on";
    if (currentlyHidden) {
      setUiHidden(false);
    } else {
      uiHiddenManually = true;
      uiHiddenByAutoPause = false;
      setUiHidden(true);
    }
  });

  // Sync settings from chrome.storage.local
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      settings = { ...DEFAULT_SETTINGS, ...stored };
      applyRootAttributes();
      if (settings.enabled) {
        scanForPauseContainers();
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      if (changes.enabled) {
        settings.enabled = Boolean(changes.enabled.newValue);
      }
      if (changes.hideControlsOnPause) {
        settings.hideControlsOnPause = Boolean(changes.hideControlsOnPause.newValue);
        if (!settings.hideControlsOnPause && uiHiddenByAutoPause) {
          setUiHidden(false);
        }
      }
      applyRootAttributes();
      if (settings.enabled) {
        scanForPauseContainers();
      }
    });
  }

  // Answer popup status queries
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message && message.type === "TV4_CLEAN_PAUSE_GET_STATUS") {
        sendResponse({
          enabled: settings.enabled,
          hideControlsOnPause: settings.hideControlsOnPause,
          dismissedCount,
          hasPlayer: Boolean(document.querySelector(".avod-web-player-container")),
        });
      }
    });
  }

  applyRootAttributes();
  startDomObserver();
})();
