function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function renderHeader(state, isAdmin) {
  document.getElementById("league-title").textContent = state.settings.title || "Liguilla de Tenis";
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
  const info = document.getElementById("standings-round-info");
  const rows = calculateStandings(state);
  const totalRounds = getTotalRounds(state);
  const currentRound = getCurrentRound(state);

  if (totalRounds > 0) {
    const legLabel = currentRound <= totalRounds / 2 ? "1.ª vuelta (Ida)" : "2.ª vuelta (Vuelta)";
    info.textContent = `Jornada ${currentRound} de ${totalRounds} · ${legLabel}`;
  } else {
    info.textContent = "Sin calendario generado";
  }

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="muted">Todavía no hay jugadores inscritos.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r, i) => {
    const posClass = i === 0 ? "pos-1" : i === 1 ? "pos-2" : i === 2 ? "pos-3" : "";
    return `
      <tr>
        <td><span class="pos-pill ${posClass}">${i + 1}</span></td>
        <td class="left"><strong>${escapeHtml(r.name)}</strong></td>
        <td>${r.pj}</td>
        <td>${r.pg}</td>
        <td>${r.pp}</td>
        <td>${r.setsWon}-${r.setsLost}</td>
        <td>${r.gamesWon}-${r.gamesLost}</td>
        <td><strong>${r.pts}</strong></td>
      </tr>
    `;
  }).join("");
}

function renderSchedule(state, isAdmin, onEditMatch, onAddComment) {
  const container = document.getElementById("schedule-container");
  const totalRounds = getTotalRounds(state);
  const currentRound = getCurrentRound(state);

  if (!state.matches.length) {
    container.innerHTML = `<p class="muted">Aún no se ha generado el calendario de partidos.</p>`;
    return;
  }

  const rounds = {};
  state.matches.forEach(m => {
    if (!rounds[m.round]) rounds[m.round] = [];
    rounds[m.round].push(m);
  });

  // En vista NO admin solo se muestran la jornada actual y las anteriores
  const visibleRounds = Object.keys(rounds)
    .map(Number)
    .filter(r => isAdmin || r <= currentRound)
    .sort((a, b) => b - a); // Más reciente arriba

  container.innerHTML = visibleRounds.map(roundNum => {
    const isCurrent = roundNum === currentRound;
    const isFuture = roundNum > currentRound;
    const legText = roundNum <= totalRounds / 2 ? "Ida" : "Vuelta";
    const statusBadge = isCurrent
      ? `<span class="round-badge">Jornada actual · ${legText}</span>`
      : isFuture
        ? `<span class="round-badge round-badge-locked">Oculta al público · ${legText}</span>`
        : `<span class="round-badge round-badge-locked">Finalizada · ${legText}</span>`;

    const matchesHtml = rounds[roundNum].map(m => {
      if (!m.p1 || !m.p2) {
        const resting = escapeHtml(getPlayerName(state, m.p1 || m.p2));
        return `<div class="match-card"><span class="match-bye">💤 Descansa: ${resting}</span></div>`;
      }

      const p1 = escapeHtml(getPlayerName(state, m.p1));
      const p2 = escapeHtml(getPlayerName(state, m.p2));
      const isPlayed = Boolean(m.sets && m.sets.length);
      const scoreHtml = isPlayed
        ? `<div class="match-score">${m.sets.map(s => `${s[0]}-${s[1]}`).join(", ")}</div>`
        : `<div class="match-pending">Pendiente de juego</div>`;

      const actionBtn = isAdmin
        ? `<button class="btn btn-outline btn-sm btn-edit-match" data-id="${m.id}">${isPlayed ? "Editar" : "Anotar"}</button>`
        : "";

      // Desplegable de comentarios SOLO para partidos ya jugados (calendario limpio por defecto)
      let commentsHtml = "";
      if (isPlayed) {
        const comments = Array.isArray(m.comments) ? m.comments : [];
        const itemsHtml = comments.length
          ? comments.map(c => `
              <div class="comment-item">
                <div class="comment-meta">
                  <strong>${escapeHtml(c.author || "Anónimo")}</strong>
                  <span>${escapeHtml(c.date || "")}</span>
                </div>
                <div>${escapeHtml(c.text)}</div>
              </div>
            `).join("")
          : `<p class="muted">Sin comentarios todavía. ¡Sé el primero en comentar!</p>`;

        commentsHtml = `
          <details class="comments-details">
            <summary>💬 Comentarios (${comments.length})</summary>
            <div class="comments-body">
              ${itemsHtml}
              <form class="comment-form" data-match-id="${m.id}">
                <input type="text" name="author" placeholder="Tu nombre" required maxlength="24" />
                <input type="text" name="text" placeholder="Escribe un comentario del partido..." required maxlength="240" />
                <button type="submit" class="btn btn-primary btn-sm">Enviar</button>
              </form>
            </div>
          </details>
        `;
      }

      return `
        <div class="match-card">
          <div class="match-main">
            <div>
              <div class="match-teams"><strong>${p1}</strong> vs <strong>${p2}</strong></div>
              ${scoreHtml}
            </div>
            ${actionBtn}
          </div>
          ${commentsHtml}
        </div>
      `;
    }).join("");

    return `
      <div class="round-block">
        <div class="round-header">
          <h3 class="round-title">Jornada ${roundNum}</h3>
          ${statusBadge}
        </div>
        ${matchesHtml}
      </div>
    `;
  }).join("");

  if (isAdmin) {
    container.querySelectorAll(".btn-edit-match").forEach(btn => {
      btn.addEventListener("click", () => onEditMatch(btn.dataset.id));
    });
  }

  container.querySelectorAll(".comment-form").forEach(form => {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const matchId = form.dataset.matchId;
      const author = form.author.value.trim();
      const text = form.text.value.trim();
      if (!author || !text) return;
      onAddComment(matchId, author, text);
    });
  });
}

function updateCountdownBanner(state) {
  const banner = document.getElementById("countdown-banner");
  const timerEl = document.getElementById("countdown-timer");
  const nextRoundEl = document.getElementById("countdown-next-round");
  const nextDate = getNextReleaseDate(state);

  if (!nextDate) {
    banner.classList.add("hidden");
    return;
  }

  const nextRoundNum = getCurrentRound(state) + 1;
  nextRoundEl.textContent = `Jornada ${nextRoundNum}`;
  banner.classList.remove("hidden");

  const diff = nextDate.getTime() - Date.now();
  if (diff <= 0) {
    timerEl.textContent = "¡Publicando...!";
    return;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  timerEl.textContent = `${days}d ${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function renderPlayers(state, onDeletePlayer) {
  const ul = document.getElementById("players-list");
  if (!state.players.length) {
    ul.innerHTML = `<li class="muted">No hay jugadores. Añade alguno arriba.</li>`;
    return;
  }
  ul.innerHTML = state.players.map(p => `
    <li>
      <span>${escapeHtml(p.name)}</span>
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
  document.getElementById("setting-start-date").value = state.settings.startDate || getTodayIsoDate();
  document.getElementById("setting-firebase-url").value = state.settings.firebaseUrl || "";
}