function renderHeader(state, isAdmin) {
  document.getElementById("league-title").textContent = state.settings.title || "🎾 Liguilla de Tenis";
  const adminBtn = document.getElementById("btn-admin-toggle");
  adminBtn.textContent = isAdmin ? "🔓 Salir Admin" : "🔒 Admin";

  document.querySelectorAll(".admin-only").forEach(el => {
    el.classList.toggle("hidden", !isAdmin);
  });

  const badge = document.getElementById("sync-badge");
  if (state.settings.firebaseUrl) {
    badge.textContent = "Nube";
    badge.className = "badge badge-cloud";
  } else {
    badge.textContent = "Local";
    badge.className = "badge badge-local";
  }
}

function renderStandings(state) {
  const tbody = document.getElementById("standings-body");
  const rows = calculateStandings(state);

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="muted">Todavía no hay jugadores inscritos.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r, i) => `
    <tr>
      <td><strong>${i + 1}</strong></td>
      <td class="left"><strong>${r.name}</strong></td>
      <td>${r.pj}</td>
      <td>${r.pg}</td>
      <td>${r.pp}</td>
      <td>${r.setsWon}-${r.setsLost}</td>
      <td>${r.gamesWon}-${r.gamesLost}</td>
      <td><strong>${r.pts}</strong></td>
    </tr>
  `).join("");
}

function renderSchedule(state, isAdmin, onEditMatch) {
  const container = document.getElementById("schedule-container");
  if (!state.matches.length) {
    container.innerHTML = `<p class="muted">Aún no se ha generado el calendario de partidos.</p>`;
    return;
  }

  const rounds = {};
  state.matches.forEach(m => {
    if (!rounds[m.round]) rounds[m.round] = [];
    rounds[m.round].push(m);
  });

  container.innerHTML = Object.keys(rounds).sort((a, b) => a - b).map(roundNum => {
    const matchesHtml = rounds[roundNum].map(m => {
      if (!m.p1 || !m.p2) {
        const resting = getPlayerName(state, m.p1 || m.p2);
        return `<div class="match-card"><span class="match-bye">💤 Descansa: ${resting}</span></div>`;
      }
      const p1 = getPlayerName(state, m.p1);
      const p2 = getPlayerName(state, m.p2);
      const scoreText = m.sets && m.sets.length
        ? m.sets.map(s => `${s[0]}-${s[1]}`).join(", ")
        : "Pendiente";

      const actionBtn = isAdmin
        ? `<button class="btn btn-outline btn-edit-match" data-id="${m.id}">${m.sets ? "Editar" : "Anotar"}</button>`
        : "";

      return `
        <div class="match-card">
          <div>
            <strong>${p1}</strong> vs <strong>${p2}</strong>
            <div class="match-score">${scoreText}</div>
          </div>
          ${actionBtn}
        </div>
      `;
    }).join("");

    return `<div class="round-block"><h3 class="round-title">Jornada ${roundNum}</h3>${matchesHtml}</div>`;
  }).join("");

  if (isAdmin) {
    container.querySelectorAll(".btn-edit-match").forEach(btn => {
      btn.addEventListener("click", () => onEditMatch(btn.dataset.id));
    });
  }
}

function renderPlayers(state, onDeletePlayer) {
  const ul = document.getElementById("players-list");
  if (!state.players.length) {
    ul.innerHTML = `<li class="muted">No hay jugadores. Añade alguno arriba.</li>`;
    return;
  }
  ul.innerHTML = state.players.map(p => `
    <li>
      <span>${p.name}</span>
      <button class="btn btn-danger btn-sm" data-id="${p.id}">Quitar</button>
    </li>
  `).join("");

  ul.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => onDeletePlayer(btn.dataset.id));
  });
}

function renderSettingsForm(state) {
  document.getElementById("setting-title").value = state.settings.title || "";
  document.getElementById("setting-pin").value = state.settings.pin || "1234";
  document.getElementById("setting-firebase-url").value = state.settings.firebaseUrl || "";
}