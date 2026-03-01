export const dom = {
  entryCard: document.getElementById("entry-card"),
  roomCard: document.getElementById("room-card"),
  nameInput: document.getElementById("name-input"),
  roomCodeInput: document.getElementById("room-code-input"),
  openUiSettingsBtn: document.getElementById("open-ui-settings-btn"),
  closeUiSettingsBtn: document.getElementById("close-ui-settings-btn"),
  uiSettingsModal: document.getElementById("ui-settings-modal"),
  uiThemeSelect: document.getElementById("ui-theme-select"),
  roundCountdown: document.getElementById("round-countdown"),
  countdownLabel: document.getElementById("countdown-label"),
  countdownNumber: document.getElementById("countdown-number"),
  countdownSub: document.getElementById("countdown-sub"),
  roundTimer: document.getElementById("round-timer"),
  roundTimerValue: document.getElementById("round-timer-value"),
  createRoomBtn: document.getElementById("create-room-btn"),
  joinRoomBtn: document.getElementById("join-room-btn"),
  openScanBtn: document.getElementById("open-scan-btn"),
  roomTitle: document.getElementById("room-title"),
  selfName: document.getElementById("self-name"),
  phaseLabel: document.getElementById("phase-label"),
  qrWrap: document.getElementById("qr-wrap"),
  joinPanel: document.getElementById("join-panel"),
  secretPanel: document.getElementById("secret-panel"),
  toggleQrBtn: document.getElementById("toggle-qr-btn"),
  toggleCardBtn: document.getElementById("toggle-card-btn"),
  lobbyPanel: document.getElementById("lobby-panel"),
  lobbyMessage: document.getElementById("lobby-message"),
  openSettingsBtn: document.getElementById("open-settings-btn"),
  renameModal: document.getElementById("rename-modal"),
  settingsModal: document.getElementById("settings-modal"),
  scanModal: document.getElementById("scan-modal"),
  closeRenameBtn: document.getElementById("close-rename-btn"),
  closeSettingsBtn: document.getElementById("close-settings-btn"),
  closeScanBtn: document.getElementById("close-scan-btn"),
  scanVideo: document.getElementById("scan-video"),
  scanStatus: document.getElementById("scan-status"),
  renameInput: document.getElementById("rename-input"),
  renameBtn: document.getElementById("rename-btn"),
  leaveBtn: document.getElementById("leave-btn"),
  secretCard: document.getElementById("secret-card"),
  secretTitle: document.getElementById("secret-title"),
  secretWord: document.getElementById("secret-word"),
  categoryHint: document.getElementById("category-hint"),
  starterHint: document.getElementById("starter-hint"),
  hostPanel: document.getElementById("host-panel"),
  hostSettings: document.getElementById("host-settings"),
  startRoundBtn: document.getElementById("start-round-btn"),
  startVotingBtn: document.getElementById("start-voting-btn"),
  endRoundBtn: document.getElementById("end-round-btn"),
  playersList: document.getElementById("players-list"),
  votePanel: document.getElementById("vote-panel"),
  voteList: document.getElementById("vote-list"),
  resultsPanel: document.getElementById("results-panel"),
  resultsImposter: document.getElementById("results-imposter"),
  resultsList: document.getElementById("results-list"),
  toast: document.getElementById("toast")
};

let toastTimer = null;

export function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.remove("hidden");

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.add("hidden");
  }, 2800);
}

export function showRoom(show) {
  dom.entryCard.classList.toggle("hidden", show);
  dom.roomCard.classList.toggle("hidden", !show);

  if (!show) {
    closeModal(dom.renameModal);
    closeModal(dom.settingsModal);
    closeModal(dom.scanModal);
    closeModal(dom.uiSettingsModal);
  }
}

export function openModal(modal) {
  if (!modal) return;
  modal.classList.remove("hidden");
}

export function closeModal(modal) {
  if (!modal) return;
  modal.classList.add("hidden");
}
