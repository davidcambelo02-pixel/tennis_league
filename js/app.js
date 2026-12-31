let state = loadLocalState();
let isAdmin = false;
let countdownInterval = null;

async function syncAndSave() {
  saveLocalState(state);
  if (state.settings.firebaseUrl) {
    try {
      await pushCloudState(state);
    } catch (e) {
      console.error("Error sincronizando con Firebase:", e);
    }
  }
  renderAll();
}

function renderAll() {
  renderHeader(state, isAdmin);
  renderStandings(state);
  renderSchedule(state, isAdmin, openResultModal, addMatchComment);
  updateCountdownBanner(state);
  if (isAdmin) {
    renderPlayers(state, deletePlayer);
    renderSettingsForm(state);
  }
}

function startCountdownLoop() {
  if (countdownInterval) clearInterval(countdownInterval);
  let lastRound = getCurrentRound(state);
  countdownInterval = setInterval(() => {
    const nowRound = getCurrentRound(state);
    if (nowRound !== lastRound) {
      lastRound = nowRound;
      renderAll();
    } else {
      updateCountdownBanner(state);
    }
  }, 1000);
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${tabName}`));
}

function deletePlayer(id) {
  state.players = state.players.filter(p => p.id !== id);
  syncAndSave();
}

function addMatchComment(matchId, author, text) {
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  if (!Array.isArray(match.comments)) match.comments = [];

  const now = new Date();
  const dateStr = now.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  match.comments.push({ author, text, date: dateStr });
  syncAndSave();
}

function openResultModal(matchId) {
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;

  document.getElementById("result-match-id").value = match.id;
  document.getElementById("result-p1-name").textContent = getPlayerName(state, match.p1);
  document.getElementById("result-p2-name").textContent = getPlayerName(state, match.p2);

  const s = match.sets || [];
  document.getElementById("s1-p1").value = s[0]?.[0] ?? "";
  document.getElementById("s1-p2").value = s[0]?.[1] ?? "";
  document.getElementById("s2-p1").value = s[1]?.[0] ?? "";
  document.getElementById("s2-p2").value = s[1]?.[1] ?? "";
  document.getElementById("s3-p1").value = s[2]?.[0] ?? "";
  document.getElementById("s3-p2").value = s[2]?.[1] ?? "";

  document.getElementById("btn-clear-result").classList.toggle("hidden", !match.sets);
  document.getElementById("modal-result").classList.remove("hidden");
}

function bindEvents() {
  // Pestañas
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Botón Admin
  document.getElementById("btn-admin-toggle").addEventListener("click", () => {
    if (isAdmin) {
      isAdmin = false;
      switchTab("standings");
      renderAll();
    } else {
      document.getElementById("pin-error").classList.add("hidden");
      document.getElementById("input-pin").value = "";
      document.getElementById("modal-pin").classList.remove("hidden");
    }
  });

  document.getElementById("btn-pin-cancel").addEventListener("click", () => {
    document.getElementById("modal-pin").classList.add("hidden");
  });

  document.getElementById("form-pin").addEventListener("submit", e => {
    e.preventDefault();
    const entered = document.getElementById("input-pin").value.trim();
    if (entered === String(state.settings.pin ?? "1234").trim()) {
      isAdmin = true;
      document.getElementById("modal-pin").classList.add("hidden");
      renderAll();
    } else {
      document.getElementById("pin-error").classList.remove("hidden");
    }
  });

  // Añadir jugador
  document.getElementById("form-add-player").addEventListener("submit", e => {
    e.preventDefault();
    const input = document.getElementById("input-player-name");
    const name = input.value.trim();
    if (!name) return;
    state.players.push({ id: "p-" + Date.now(), name });
    input.value = "";
    syncAndSave();
  });

  // Cargar ejemplo
  document.getElementById("btn-load-sample").addEventListener("click", () => {
    state.players = ["Carlos", "Lucía", "Marta", "Diego", "Álvaro", "Sofía"].map((name, i) => ({
      id: `p-sample-${i}`, name
    }));
    syncAndSave();
  });

  // Generar calendario (ida y vuelta)
  document.getElementById("btn-generate-schedule").addEventListener("click", () => {
    if (state.players.length < 2) {
      alert("Necesitas al menos 2 jugadores.");
      return;
    }
    if (state.matches.length && !confirm("Esto reemplazará el calendario y resultados actuales. ¿Continuar?")) return;
    state.matches = generateRoundRobinMatches(state.players);
    if (!state.settings.startDate) {
      state.settings.startDate = getTodayIsoDate();
    }
    syncAndSave();
  });

  // Guardar resultado
  document.getElementById("form-result").addEventListener("submit", e => {
    e.preventDefault();
    const matchId = document.getElementById("result-match-id").value;
    const match = state.matches.find(m => m.id === matchId);
    if (!match) return;

    const sets = [
      [Number(document.getElementById("s1-p1").value), Number(document.getElementById("s1-p2").value)],
      [Number(document.getElementById("s2-p1").value), Number(document.getElementById("s2-p2").value)]
    ];
    const s3p1 = document.getElementById("s3-p1").value;
    const s3p2 = document.getElementById("s3-p2").value;
    if (s3p1 !== "" && s3p2 !== "") {
      sets.push([Number(s3p1), Number(s3p2)]);
    }

    match.sets = sets;
    document.getElementById("modal-result").classList.add("hidden");
    syncAndSave();
  });

  document.getElementById("btn-clear-result").addEventListener("click", () => {
    const matchId = document.getElementById("result-match-id").value;
    const match = state.matches.find(m => m.id === matchId);
    if (match) match.sets = null;
    document.getElementById("modal-result").classList.add("hidden");
    syncAndSave();
  });

  document.getElementById("btn-result-cancel").addEventListener("click", () => {
    document.getElementById("modal-result").classList.add("hidden");
  });

  // Ajustes
  document.getElementById("form-settings").addEventListener("submit", e => {
    e.preventDefault();
    state.settings.title = document.getElementById("setting-title").value.trim() || "Liguilla de Tenis";
    state.settings.pin = document.getElementById("setting-pin").value.trim() || "1234";
    state.settings.startDate = document.getElementById("setting-start-date").value || getTodayIsoDate();
    state.settings.firebaseUrl = document.getElementById("setting-firebase-url").value.trim();
    syncAndSave();
    alert("Ajustes guardados.");
  });

  // Copiar para WhatsApp
  document.getElementById("btn-copy-wa").addEventListener("click", () => {
    const rows = calculateStandings(state);
    if (!rows.length) return;
    const totalRounds = getTotalRounds(state);
    const currentRound = getCurrentRound(state);
    const header = totalRounds
      ? `*${state.settings.title} — Jornada ${currentRound}/${totalRounds}*`
      : `*${state.settings.title} — Clasificación*`;

    const lines = [header, ""];
    rows.forEach((r, i) => {
      lines.push(`${i + 1}. *${r.name}* — ${r.pts} pts (${r.pg}G-${r.pp}P | Sets ${r.setsWon}-${r.setsLost})`);
    });
    navigator.clipboard.writeText(lines.join("\n"));
    alert("Clasificación copiada para WhatsApp.");
  });

  // Exportar / Importar / Reset
  document.getElementById("btn-export-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "liguilla-tenis-backup.json";
    a.click();
  });

  document.getElementById("input-import-json").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = { ...createDefaultState(), ...JSON.parse(reader.result) };
        syncAndSave();
        alert("Datos importados correctamente.");
      } catch {
        alert("Archivo JSON no válido.");
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-reset-all").addEventListener("click", () => {
    if (!confirm("¿Seguro que quieres borrar todos los datos?")) return;
    state = createDefaultState();
    syncAndSave();
  });
}

async function init() {
  bindEvents();
  if (state.settings.firebaseUrl) {
    try {
      const cloud = await fetchCloudState(state.settings.firebaseUrl);
      if (cloud) {
        state = { ...createDefaultState(), ...cloud };
        saveLocalState(state);
      }
    } catch (e) {
      console.warn("Usando copia local:", e);
    }
  }
  renderAll();
  startCountdownLoop();
}

init();