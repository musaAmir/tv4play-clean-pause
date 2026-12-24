const DEFAULT_SETTINGS = {
  enabled: true,
  hideControlsOnPause: false,
};

const enabledToggle = document.getElementById("enabled-toggle");
const hideUiToggle = document.getElementById("hide-ui-toggle");
const statusEl = document.getElementById("status");

function updateStatusText(tabStatus) {
  if (!enabledToggle.checked) {
    statusEl.textContent = "Avstängd";
    statusEl.classList.remove("active");
    return;
  }

  if (!tabStatus) {
    statusEl.textContent = "Aktiv på tv4play.se";
    statusEl.classList.remove("active");
    return;
  }

  const n = tabStatus.dismissedCount || 0;
  statusEl.classList.add("active");
  if (n === 0) {
    statusEl.textContent = "Aktiv på denna flik";
  } else if (n === 1) {
    statusEl.textContent = "Aktiv · 1 pausreklam stoppad";
  } else {
    statusEl.textContent = `Aktiv · ${n} pausreklamer stoppade`;
  }
}

function queryActiveTabStatus() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) {
      updateStatusText(null);
      return;
    }

    chrome.tabs.sendMessage(tab.id, { type: "TV4_CLEAN_PAUSE_GET_STATUS" }, (response) => {
      if (chrome.runtime.lastError || !response) {
        updateStatusText(null);
        return;
      }
      updateStatusText(response);
    });
  });
}

chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
  enabledToggle.checked = Boolean(stored.enabled);
  hideUiToggle.checked = Boolean(stored.hideControlsOnPause);
  queryActiveTabStatus();
});

enabledToggle.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: enabledToggle.checked }, () => {
    queryActiveTabStatus();
  });
});

hideUiToggle.addEventListener("change", () => {
  chrome.storage.local.set({ hideControlsOnPause: hideUiToggle.checked });
});
