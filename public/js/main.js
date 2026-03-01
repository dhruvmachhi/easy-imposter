import { appState, clearState, setServerState } from "./state.js";
import { closeModal, dom, openModal, toast } from "./dom.js";
import { actions } from "./actions.js";
import { onActionError, onKicked, onRoundResults, onStateUpdate } from "./socket.js";
import { render } from "./render.js";
import { applyTheme, loadTheme, syncThemeSelects } from "./theme.js";

let scanStream = null;
let scanRaf = null;
let qrDetector = null;
let countdownInterval = null;
let lastPhase = null;
let roundTimerInterval = null;
let activeRoundStartAt = null;

function getName() {
  return dom.nameInput.value.trim();
}

function getRoomCode() {
  return dom.roomCodeInput.value.trim().toUpperCase();
}

function togglePanel(panel, button) {
  if (!panel || !button) return;
  panel.classList.toggle("collapsed");
  const collapsed = panel.classList.contains("collapsed");
  const openLabel = button.dataset.labelOpen || "Show";
  const closeLabel = button.dataset.labelClose || "Hide";
  button.textContent = collapsed ? openLabel : closeLabel;
  button.setAttribute("aria-expanded", String(!collapsed));
}

function setPanelCollapsed(panel, button, collapsed) {
  if (!panel || !button) return;
  panel.classList.toggle("collapsed", collapsed);
  const openLabel = button.dataset.labelOpen || "Show";
  const closeLabel = button.dataset.labelClose || "Hide";
  button.textContent = collapsed ? openLabel : closeLabel;
  button.setAttribute("aria-expanded", String(!collapsed));
}

function openRenameModal() {
  dom.renameInput.value = appState.self?.name || "";
  openModal(dom.renameModal);
  dom.renameInput.focus();
}

function parseRoomCode(rawValue) {
  if (!rawValue) return null;

  const trimmed = rawValue.trim();
  try {
    const url = new URL(trimmed);
    const fromParam = url.searchParams.get("room");
    if (fromParam) return fromParam.toUpperCase();
  } catch (_err) {
    // Not a URL, fallback to plain code parsing.
  }

  const plainCode = trimmed.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  return plainCode.length >= 4 ? plainCode.slice(0, 6) : null;
}

function normalizeRoomCodeInput() {
  const normalized = dom.roomCodeInput.value.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6);
  if (dom.roomCodeInput.value !== normalized) {
    dom.roomCodeInput.value = normalized;
  }
}

function stopCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  dom.roundCountdown.classList.add("hidden");
}

function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function stopRoundTimer() {
  if (roundTimerInterval) {
    clearInterval(roundTimerInterval);
    roundTimerInterval = null;
  }
  activeRoundStartAt = null;
  dom.roundTimer.classList.add("hidden");
  dom.roundTimerValue.textContent = "00:00";
}

function startRoundTimer(startedAt) {
  if (!startedAt) {
    stopRoundTimer();
    return;
  }
  if (activeRoundStartAt === startedAt && roundTimerInterval) return;

  stopRoundTimer();
  activeRoundStartAt = startedAt;
  dom.roundTimer.classList.remove("hidden");

  const tick = () => {
    dom.roundTimerValue.textContent = formatElapsed(Date.now() - startedAt);
  };
  tick();
  roundTimerInterval = setInterval(tick, 1000);
}

function startPhaseCountdown({ label, sub, seconds = 3 }) {
  stopCountdown();
  let remaining = seconds;
  dom.countdownLabel.textContent = label;
  dom.countdownSub.textContent = sub;
  dom.countdownNumber.textContent = String(remaining);
  dom.roundCountdown.classList.remove("hidden");

  countdownInterval = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      dom.countdownNumber.textContent = String(remaining);
      return;
    }

    dom.countdownNumber.textContent = "GO!";
    clearInterval(countdownInterval);
    countdownInterval = null;
    setTimeout(() => {
      dom.roundCountdown.classList.add("hidden");
    }, 700);
  }, 900);
}

function stopScanner() {
  if (scanRaf) {
    cancelAnimationFrame(scanRaf);
    scanRaf = null;
  }

  if (scanStream) {
    for (const track of scanStream.getTracks()) track.stop();
    scanStream = null;
  }

  if (dom.scanVideo) {
    dom.scanVideo.srcObject = null;
  }
}

async function openScanner() {
  if (!navigator.mediaDevices?.getUserMedia) {
    toast("Camera is not supported on this device.");
    return;
  }

  openModal(dom.scanModal);
  dom.scanStatus.textContent = "Starting camera...";

  if ("BarcodeDetector" in window) {
    qrDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
  } else {
    dom.scanStatus.textContent = "QR scan is not supported in this browser. Enter code manually.";
    return;
  }

  try {
    scanStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });

    dom.scanVideo.srcObject = scanStream;
    dom.scanStatus.textContent = "Point camera at the room QR code.";

    const tick = async () => {
      if (!qrDetector || !dom.scanVideo || dom.scanVideo.readyState < 2) {
        scanRaf = requestAnimationFrame(tick);
        return;
      }

      try {
        const codes = await qrDetector.detect(dom.scanVideo);
        if (codes?.length) {
          const roomCode = parseRoomCode(codes[0].rawValue || "");
          if (roomCode) {
            dom.roomCodeInput.value = roomCode;
            closeModal(dom.scanModal);
            stopScanner();
            toast(`Scanned room code: ${roomCode}`);
            return;
          }
        }
      } catch (_err) {
        // Continue scanning.
      }

      scanRaf = requestAnimationFrame(tick);
    };

    scanRaf = requestAnimationFrame(tick);
  } catch (_err) {
    dom.scanStatus.textContent = "Could not access camera. Check permissions and try again.";
  }
}

function wireThemeControls() {
  const current = applyTheme(loadTheme());
  syncThemeSelects(current, dom.uiThemeSelect);

  const onThemeChange = (event) => {
    const next = applyTheme(event.target.value);
    syncThemeSelects(next, dom.uiThemeSelect);
  };

  dom.uiThemeSelect.addEventListener("change", onThemeChange);
  dom.openUiSettingsBtn.addEventListener("click", () => {
    openModal(dom.uiSettingsModal);
  });
  dom.closeUiSettingsBtn.addEventListener("click", () => closeModal(dom.uiSettingsModal));
}

function wireEntryActions() {
  dom.createRoomBtn.addEventListener("click", () => {
    const name = getName();
    if (!name) return toast("Enter your name.");
    actions.createRoom(name);
  });

  dom.joinRoomBtn.addEventListener("click", () => {
    const name = getName();
    const code = getRoomCode();
    if (!name) return toast("Enter your name.");
    if (!code) return toast("Enter room code.");
    actions.joinRoom(name, code);
  });

  dom.openSettingsBtn.addEventListener("click", () => {
    if (!appState.self?.isHost) return;
    openModal(dom.settingsModal);
  });

  dom.openScanBtn.addEventListener("click", () => {
    openScanner();
  });

  dom.roomCodeInput.addEventListener("input", normalizeRoomCodeInput);
  dom.roomCodeInput.addEventListener("blur", normalizeRoomCodeInput);

  dom.toggleQrBtn.addEventListener("click", () => togglePanel(dom.joinPanel, dom.toggleQrBtn));
  dom.toggleCardBtn.addEventListener("click", () => togglePanel(dom.secretPanel, dom.toggleCardBtn));

  dom.closeRenameBtn.addEventListener("click", () => closeModal(dom.renameModal));
  dom.closeSettingsBtn.addEventListener("click", () => closeModal(dom.settingsModal));
  dom.closeScanBtn.addEventListener("click", () => {
    closeModal(dom.scanModal);
    stopScanner();
  });

  dom.renameBtn.addEventListener("click", () => {
    const name = dom.renameInput.value.trim();
    if (!name) return toast("Enter a name.");
    actions.rename(name);
    closeModal(dom.renameModal);
  });

  dom.startRoundBtn.addEventListener("click", () => actions.startRound());
  dom.startVotingBtn.addEventListener("click", () => actions.startVoting());
  dom.endRoundBtn.addEventListener("click", () => actions.endRound());

  dom.leaveBtn.addEventListener("click", () => {
    stopCountdown();
    stopRoundTimer();
    stopScanner();
    window.location.href = window.location.origin;
  });

  dom.playersList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action='rename-self']");
    if (!button) return;
    openRenameModal();
  });

  [dom.renameModal, dom.settingsModal, dom.scanModal, dom.uiSettingsModal].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target !== modal) return;
      closeModal(modal);
      if (modal === dom.scanModal) stopScanner();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeModal(dom.renameModal);
    closeModal(dom.settingsModal);
    closeModal(dom.scanModal);
    closeModal(dom.uiSettingsModal);
    stopCountdown();
    stopRoundTimer();
    stopScanner();
  });
}

function wireRevealGesture() {
  const reveal = () => dom.secretCard.classList.add("reveal");
  const hide = () => dom.secretCard.classList.remove("reveal");

  dom.secretCard.addEventListener("mousedown", reveal);
  dom.secretCard.addEventListener("touchstart", reveal, { passive: true });

  dom.secretCard.addEventListener("mouseup", hide);
  dom.secretCard.addEventListener("mouseleave", hide);
  dom.secretCard.addEventListener("touchend", hide);
  dom.secretCard.addEventListener("touchcancel", hide);
}

function wireSocketEvents() {
  onStateUpdate((payload) => {
    setServerState(payload);
    render(appState);

    if (!appState.room) {
      stopCountdown();
      stopRoundTimer();
      return;
    }

    const currentPhase = appState.room?.phase ?? null;
    const roundStartedAt = appState.room?.round?.startedAt || null;
    if (lastPhase !== "round" && currentPhase === "round") {
      appState.lastResults = null;
      startPhaseCountdown({
        label: "Round Starting",
        sub: "Get ready and check your card",
        seconds: 3
      });
      setPanelCollapsed(dom.joinPanel, dom.toggleQrBtn, true);
      setPanelCollapsed(dom.secretPanel, dom.toggleCardBtn, false);
    }
    if (lastPhase !== "voting" && currentPhase === "voting") {
      startPhaseCountdown({
        label: "Voting Starts",
        sub: "Get ready to cast your vote",
        seconds: 3
      });
    }
    if (currentPhase === "lobby") {
      stopCountdown();
      stopRoundTimer();
    } else if (roundStartedAt) {
      startRoundTimer(roundStartedAt);
    }
    lastPhase = currentPhase;

    if (appState.self?.name) {
      dom.nameInput.value = appState.self.name;
    }

    if (appState.room?.code) {
      dom.roomCodeInput.value = appState.room.code;
    }
  });

  onActionError(({ message }) => toast(message));

  onKicked(({ message }) => {
    toast(message || "You were removed.");
    stopCountdown();
    stopRoundTimer();
    stopScanner();
    clearState();
    render(appState);
  });

  onRoundResults((results) => {
    appState.lastResults = results;
    render(appState);
    if (!results?.imposterName) return;
    toast(`All votes in. Imposter was ${results.imposterName}.`);
  });
}

function preloadFromURL() {
  const params = new URLSearchParams(window.location.search);
  const room = params.get("room");
  if (room) dom.roomCodeInput.value = room.toUpperCase();
  normalizeRoomCodeInput();
}

function bootstrap() {
  wireThemeControls();
  wireEntryActions();
  wireRevealGesture();
  wireSocketEvents();
  preloadFromURL();
}

bootstrap();
