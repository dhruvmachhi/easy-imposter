import { dom, showRoom } from "./dom.js";
import { actions } from "./actions.js";

const CATEGORY_ICON = {
  Animals: "bi bi-emoji-smile",
  Food: "bi bi-cup-hot",
  Movies: "bi bi-film",
  Places: "bi bi-geo-alt",
  Jobs: "bi bi-briefcase",
  Sports: "bi bi-trophy"
};
let categoriesExpanded = false;

function phaseText(phase) {
  if (phase === "lobby") return "Lobby";
  if (phase === "round") return "Round in progress";
  if (phase === "voting") return "Voting phase";
  return "";
}

function createCheckbox(id, label, checked, onChange, iconClass = null) {
  const wrap = document.createElement("label");
  wrap.className = "category-item";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = id;
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));

  const text = document.createElement("span");
  text.textContent = label;

  const labelWrap = document.createElement("span");
  labelWrap.className = "category-label";

  if (iconClass) {
    const icon = document.createElement("i");
    icon.className = iconClass;
    labelWrap.appendChild(icon);
  }
  labelWrap.appendChild(text);

  wrap.append(input, labelWrap);
  return wrap;
}

function renderHostSettings(state) {
  const { room, categories } = state;
  if (!room) return;

  dom.hostSettings.innerHTML = "";

  const settingsStack = document.createElement("div");
  settingsStack.className = "settings-stack";

  const optionsSection = document.createElement("div");
  optionsSection.className = "settings-section";

  const toggleTitle = document.createElement("p");
  toggleTitle.className = "hint settings-title";
  toggleTitle.textContent = "Round Controls";
  optionsSection.appendChild(toggleTitle);

  const toggles = document.createElement("div");
  toggles.className = "settings-options";

  toggles.append(
    createCheckbox("show-hints", "Show category hints", room.settings.showCategoryHints, (checked) => {
      actions.updateSettings({ showCategoryHints: checked });
    }),
    createCheckbox("enable-voting", "Enable voting", room.settings.enableVoting, (checked) => {
      actions.updateSettings({ enableVoting: checked });
    }),
    createCheckbox("choose-starter", "Auto choose starter", room.settings.chooseStarter, (checked) => {
      actions.updateSettings({ chooseStarter: checked });
    })
  );

  optionsSection.appendChild(toggles);
  settingsStack.appendChild(optionsSection);

  const categorySection = document.createElement("details");
  categorySection.className = "settings-section settings-categories";
  categorySection.open = categoriesExpanded;
  categorySection.addEventListener("toggle", () => {
    categoriesExpanded = categorySection.open;
  });

  const categorySummary = document.createElement("summary");
  categorySummary.innerHTML = '<i class="bi bi-grid-3x2-gap"></i> Word Categories';
  categorySection.appendChild(categorySummary);

  const categoryList = document.createElement("div");
  categoryList.className = "category-list";

  for (const category of categories) {
    const checked = room.settings.categories.includes(category);
    const icon = CATEGORY_ICON[category] || "bi bi-tag";
    categoryList.appendChild(
      createCheckbox(`cat-${category}`, category, checked, () => {
        const set = new Set(room.settings.categories);
        if (set.has(category)) set.delete(category);
        else set.add(category);
        actions.updateSettings({ categories: [...set] });
      }, icon)
    );
  }

  categorySection.appendChild(categoryList);
  settingsStack.appendChild(categorySection);
  dom.hostSettings.appendChild(settingsStack);
}

function renderQRCode(roomCode) {
  const joinUrl = new URL(window.location.href);
  joinUrl.searchParams.set("room", roomCode);
  const encoded = encodeURIComponent(joinUrl.toString());

  dom.qrWrap.innerHTML = `
    <small class="room-code-label">Room code</small>
    <strong class="room-code-value">${roomCode}</strong>
    <img alt="Join QR" src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encoded}" />
    <small>Players can scan this or enter the room code.</small>
  `;
}

function renderSecretCard(state) {
  const { room, self } = state;
  if (!room || !self) return;

  if (self.role === "imposter") {
    dom.secretTitle.innerHTML = "You are<br />Imposter";
    dom.secretWord.textContent = "";
  } else {
    dom.secretTitle.textContent = "Your word";
    dom.secretWord.textContent = self.secretWord || "";
  }

  if (self.category) {
    const icon = CATEGORY_ICON[self.category] || "bi bi-tag";
    dom.categoryHint.innerHTML = `<i class="${icon}"></i> Category: ${self.category}`;
  } else {
    dom.categoryHint.textContent = "Category hidden by host.";
  }

  if (!self.selectedStarterId) {
    dom.starterHint.textContent = "";
    return;
  }

  const starter = room.players.find((p) => p.id === self.selectedStarterId);
  dom.starterHint.textContent = starter ? `Suggested starter: ${starter.name}` : "";
}

function renderRoundVisibility(state) {
  const { room, self } = state;
  if (!room || !self) return;

  const roundActive = room.phase === "round" || room.phase === "voting";
  dom.secretPanel.classList.toggle("hidden", !roundActive);
  dom.lobbyPanel.classList.toggle("hidden", roundActive);

  if (roundActive) return;

  dom.secretTitle.textContent = "Waiting for round to start";
  dom.secretWord.textContent = "";
  dom.categoryHint.textContent = "";
  dom.starterHint.textContent = "";

  dom.lobbyMessage.textContent = self.isHost
    ? "Configure settings, then start the round once everyone has joined."
    : "Waiting for the host to start the round.";
}

function renderPlayers(state) {
  const { room, self } = state;
  if (!room || !self) return;

  dom.playersList.innerHTML = "";

  for (const player of room.players) {
    const li = document.createElement("li");
    li.className = "player-item";

    const left = document.createElement("div");
    left.className = "player-meta";

    const identity = document.createElement("div");
    identity.className = "player-identity";

    const name = document.createElement("strong");
    name.textContent = `${player.name}${player.id === self.id ? " (You)" : ""}`;
    identity.appendChild(name);

    if (player.isHost) {
      const hostBadge = document.createElement("span");
      hostBadge.className = "badge host";
      hostBadge.textContent = "Host";
      identity.appendChild(hostBadge);
    }

    if (player.id === self.id) {
      const rename = document.createElement("button");
      rename.className = "ghost inline-rename";
      rename.type = "button";
      rename.dataset.action = "rename-self";
      rename.textContent = "Rename";
      identity.appendChild(rename);
    }

    const badges = document.createElement("div");
    badges.className = "player-badges";

    if (room.phase === "voting") {
      const voteBadge = document.createElement("span");
      voteBadge.className = `badge voted ${player.hasVoted ? "ok" : "pending"}`;
      voteBadge.innerHTML = player.hasVoted
        ? '<i class="bi bi-check-circle-fill"></i> Voted'
        : '<i class="bi bi-hourglass-split"></i> Waiting';
      badges.appendChild(voteBadge);
    }

    left.appendChild(identity);
    if (badges.childElementCount) left.appendChild(badges);

    li.appendChild(left);

    if (self.isHost && !player.isHost) {
      const kick = document.createElement("button");
      kick.className = "danger";
      kick.textContent = "Kick";
      kick.addEventListener("click", () => actions.kick(player.id));
      li.appendChild(kick);
    }

    dom.playersList.appendChild(li);
  }
}

function renderVoting(state) {
  const { room, self } = state;
  if (!room || !self) return;

  const enabled = room.phase === "voting" && room.settings.enableVoting;
  dom.votePanel.classList.toggle("hidden", !enabled);

  if (!enabled) return;

  dom.voteList.innerHTML = "";

  for (const player of room.players) {
    if (player.id === self.id) continue;

    const li = document.createElement("li");
    li.className = "player-item";

    const name = document.createElement("strong");
    name.textContent = player.name;

    const button = document.createElement("button");
    const selected = self.voteTargetId === player.id;
    button.textContent = selected ? "Voted" : "Vote";
    button.className = selected ? "primary" : "";
    button.addEventListener("click", () => actions.vote(player.id));

    li.append(name, button);
    dom.voteList.appendChild(li);
  }
}

function renderResults(state) {
  const { room, lastResults } = state;
  if (!room) return;

  const showResults = room.phase === "lobby" && Boolean(lastResults);
  dom.resultsPanel.classList.toggle("hidden", !showResults);
  if (!showResults) return;

  dom.resultsImposter.textContent = `Imposter: ${lastResults.imposterName || "Unknown"}`;
  dom.resultsList.innerHTML = "";

  const totals = lastResults.voteTotals || {};
  const rows = room.players.map((player) => ({
    id: player.id,
    name: player.name,
    votes: totals[player.id] || 0,
    isImposter: player.id === lastResults.imposterId
  }));

  rows.sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));

  const maxVotes = rows.reduce((max, row) => Math.max(max, row.votes), 0);
  for (const row of rows) {
    const li = document.createElement("li");
    li.className = "player-item";

    const name = document.createElement("strong");
    name.textContent = row.name;

    const voteBadge = document.createElement("span");
    voteBadge.className = `badge results-votes ${row.votes === maxVotes && maxVotes > 0 ? "leader" : ""}`;
    voteBadge.textContent = `${row.votes} vote${row.votes === 1 ? "" : "s"}`;

    if (row.isImposter) {
      const imposterBadge = document.createElement("span");
      imposterBadge.className = "badge results-imposter-badge";
      imposterBadge.textContent = "Imposter";
      li.append(name, imposterBadge, voteBadge);
    } else {
      li.append(name, voteBadge);
    }

    dom.resultsList.appendChild(li);
  }
}

function renderHostControls(state) {
  const { room, self } = state;
  if (!room || !self) return;

  const isHost = self.isHost;
  dom.hostPanel.classList.toggle("hidden", !isHost);
  dom.openSettingsBtn.classList.toggle("hidden", !isHost);

  if (!isHost) {
    dom.hostSettings.innerHTML = "";
    return;
  }

  const inRound = room.phase === "round" || room.phase === "voting";
  dom.startRoundBtn.classList.toggle("hidden", room.phase !== "lobby");
  dom.startVotingBtn.classList.toggle("hidden", room.phase !== "round" || !room.settings.enableVoting);
  dom.endRoundBtn.classList.toggle("hidden", !inRound);

  renderHostSettings(state);
}

export function render(state) {
  if (!state.room || !state.self) {
    showRoom(false);
    return;
  }

  showRoom(true);
  dom.roomTitle.textContent = `Room ${state.room.code}`;
  dom.selfName.textContent = `You: ${state.self.name}`;
  dom.phaseLabel.textContent = phaseText(state.room.phase);
  dom.roomCard.classList.toggle("round-focus", state.room.phase === "round" || state.room.phase === "voting");

  renderQRCode(state.room.code);
  renderRoundVisibility(state);
  renderHostControls(state);
  if (state.room.phase !== "lobby") {
    renderSecretCard(state);
  }
  renderPlayers(state);
  renderVoting(state);
  renderResults(state);
}
