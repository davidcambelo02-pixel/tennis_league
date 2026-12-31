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
  renderStandings(state, openPlayerProfile);
  renderSchedule(state, isAdmin, openResultModal, addMatchComment, openPlayerProfile);
  updateCountdownBanner(state);
  if (isAdmin) {
    renderPlayers(state, startEditPlayer, deletePlayer, openPlayerProfile);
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

function openPlayerProfile(playerId) {
  renderPlayerProfileModal(state, playerId);
}

function resetPlayerForm() {
  document.getElementById("edit-player-id").value = "";
  document.getElementById("input-player-alias").value = "";
  document.getElementById("input-player-fullname").value = "";
  document.getElementById("input-player-hand").value = "Diestro";
  document.getElementById("input-player-attr1").value = "";
  document.getElementById("input-player-attr2").value = "";
  document.getElementById("input-player-desc").value = "";
  document.getElementById("btn-submit-player").textContent = "Añadir jugador";
  document.getElementById("btn-cancel-edit-player").classList.add("hidden");
}

function startEditPlayer(id) {
  const player = getPlayerById(state, id);
  if (!player) return;

  const attrs = Array.isArray(player.attributes) ? player.attributes : [];
  document.getElementById("edit-player-id").value = player.id;
  document.getElementById("input-player-alias").value = player.name || "";
  document.getElementById("input-player-fullname").value = player.fullName || "";
  document.getElementById("input-player-hand").value = player.hand || "Diestro";
  document.getElementById("input-player-attr1").value = attrs[0] || "";
  document.getElementById("input-player-attr2").value = attrs[1] || "";
  document.getElementById("input-player-desc").value = player.description || "";
  document.getElementById("btn-submit-player").textContent = "Guardar cambios";
  document.getElementById("btn-cancel-edit-player").classList.remove("hidden");
  document.getElementById("input-player-alias").focus();
}

function deletePlayer(id) {
  state.players = state.players.filter(p => p.id !== id);
  if (document.getElementById("edit-player-id").value === id) {
    resetPlayerForm();
  }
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

  // Cerrar modal de ficha de jugador
  document.getElementById("btn-profile-close").addEventListener("click", () => {
    document.getElementById("modal-player-profile").classList.add("hidden");
  });
  document.getElementById("modal-player-profile").addEventListener("click", e => {
    if (e.target.id === "modal-player-profile") {
      document.getElementById("modal-player-profile").classList.add("hidden");
    }
  });

  // Botón Admin
  document.getElementById("btn-admin-toggle").addEventListener("click", () => {
    if (isAdmin) {
      isAdmin = false;
      resetPlayerForm();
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

  // Añadir o editar jugador con ficha completa
  document.getElementById("form-add-player").addEventListener("submit", e => {
    e.preventDefault();
    const editId = document.getElementById("edit-player-id").value;
    const alias = document.getElementById("input-player-alias").value.trim();
    if (!alias) return;

    const fullName = document.getElementById("input-player-fullname").value.trim();
    const hand = document.getElementById("input-player-hand").value;
    const attr1 = document.getElementById("input-player-attr1").value.trim();
    const attr2 = document.getElementById("input-player-attr2").value.trim();
    const description = document.getElementById("input-player-desc").value.trim();
    const attributes = [attr1, attr2].filter(Boolean);

    if (editId) {
      const existing = getPlayerById(state, editId);
      if (existing) {
        existing.name = alias;
        existing.fullName = fullName;
        existing.hand = hand;
        existing.attributes = attributes;
        existing.description = description;
      }
    } else {
      state.players.push({
        id: "p-" + Date.now(),
        name: alias,
        fullName,
        hand,
        attributes,
        description
      });
    }

    resetPlayerForm();
    syncAndSave();
  });

  document.getElementById("btn-cancel-edit-player").addEventListener("click", resetPlayerForm);

  // Cargar ejemplo con fichas completas
  document.getElementById("btn-load-sample").addEventListener("click", () => {
    state.players = [
      {
        id: "p-sample-0",
        name: "El Muro",
        fullName: "Carlos García López",
        hand: "Diestro",
        attributes: ["Defensa sólida", "Gran resto"],
        description: "No da una bola por perdida y alarga los puntos hasta que desespera al rival."
      },
      {
        id: "p-sample-1",
        name: "La Zurda",
        fullName: "Lucía Fernández Ruiz",
        hand: "Zurdo",
        attributes: ["Saque liftado", "Derecha profunda"],
        description: "Abre ángulos imposibles con su efecto de zurda."
      },
      {
        id: "p-sample-2",
        name: "Martita",
        fullName: "Marta Sánchez Pérez",
        hand: "Diestro",
        attributes: ["Volea fina", "Cabeza fría"],
        description: "Sube a la red en cuanto ve una bola corta."
      },
      {
        id: "p-sample-3",
        name: "Cañonero",
        fullName: "Diego Romero Díaz",
        hand: "Diestro",
        attributes: ["Saque potente", "Primer golpe"],
        description: "Busca el winner en los dos primeros golpes de cada punto."
      },
      {
        id: "p-sample-4",
        name: "Maestro",
        fullName: "Álvaro Torres Gil",
        hand: "Diestro",
        attributes: ["Dejadas", "Lectura táctica"],
        description: "Cambia el ritmo con cortados y globos cuando menos lo esperas."
      },
      {
        id: "p-sample-5",
        name: "Rayo",
        fullName: "Sofía Navarro Mora",
        hand: "Ambidiestro",
        attributes: ["Velocidad", "Revés a dos manos"],
        description: "Llega a todas y contraataca con mucha agresividad."
      }
    ];
    resetPlayerForm();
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
    resetPlayerForm();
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