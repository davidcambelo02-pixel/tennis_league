/**
 * Genera un calendario completo de IDA Y VUELTA (2 enfrentamientos directos por pareja).
 * Si hay número impar de jugadores, añade un descanso (null) por jornada.
 */
function generateRoundRobinMatches(players) {
  const list = players.map(p => p.id);
  if (list.length % 2 !== 0) list.push(null);

  const numRoundsFirstLeg = list.length - 1;
  const half = list.length / 2;
  const firstLeg = [];
  const stamp = Date.now();

  for (let round = 0; round < numRoundsFirstLeg; round++) {
    for (let i = 0; i < half; i++) {
      const p1 = list[i];
      const p2 = list[list.length - 1 - i];
      firstLeg.push({
        id: `r${round + 1}-m${i + 1}-${stamp}`,
        round: round + 1,
        leg: 1,
        p1,
        p2,
        sets: null,
        comments: []
      });
    }
    const fixed = list[0];
    const rest = list.slice(1);
    rest.unshift(rest.pop());
    list.splice(0, list.length, fixed, ...rest);
  }

  // Segunda vuelta: mismos emparejamientos invirtiendo p1 y p2
  const secondLeg = firstLeg.map(m => ({
    id: `r${m.round + numRoundsFirstLeg}-${m.id.split("-")[1]}-${stamp}`,
    round: m.round + numRoundsFirstLeg,
    leg: 2,
    p1: m.p2,
    p2: m.p1,
    sets: null,
    comments: []
  }));

  return [...firstLeg, ...secondLeg];
}

function getTotalRounds(state) {
  if (!state.matches || !state.matches.length) return 0;
  return Math.max(...state.matches.map(m => m.round));
}

/**
 * Calcula qué domingo a las 00:00 (hora local) se abrió la Jornada 1.
 * Si no hay fecha de inicio configurada, usa el domingo inmediatamente anterior o hoy si es domingo.
 */
function getLeagueStartSunday(state) {
  if (state.settings && state.settings.startDate) {
    const [y, m, d] = state.settings.startDate.split("-").map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay()); // Domingo 00:00 actual
  return start;
}

/**
 * Calcula la jornada actual (1..totalRounds) en función de los domingos a las 00:00 transcurridos.
 */
function getCurrentRound(state) {
  const totalRounds = getTotalRounds(state);
  if (totalRounds === 0) return 0;

  const startSunday = getLeagueStartSunday(state);
  const now = new Date();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const diff = now.getTime() - startSunday.getTime();
  const weeksPassed = diff < 0 ? 0 : Math.floor(diff / weekMs);

  return Math.min(totalRounds, Math.max(1, weeksPassed + 1));
}

/**
 * Devuelve la fecha exacta del próximo domingo a las 00:00 en que se publicará la siguiente jornada.
 */
function getNextReleaseDate(state) {
  const totalRounds = getTotalRounds(state);
  const currentRound = getCurrentRound(state);
  if (totalRounds === 0 || currentRound >= totalRounds) return null;

  const startSunday = getLeagueStartSunday(state);
  const next = new Date(startSunday.getTime());
  next.setDate(next.getDate() + currentRound * 7);
  next.setHours(0, 0, 0, 0);
  return next;
}

function getTodayIsoDate() {
  const now = new Date();
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  sunday.setDate(sunday.getDate() - sunday.getDay());
  const y = sunday.getFullYear();
  const m = String(sunday.getMonth() + 1).padStart(2, "0");
  const d = String(sunday.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPlayerName(state, id) {
  if (!id) return "Descansa";
  const found = state.players.find(p => p.id === id);
  return found ? found.name : "Jugador";
}

function computeMatchSummary(sets) {
  let s1 = 0, s2 = 0, g1 = 0, g2 = 0;
  for (const [a, b] of sets) {
    g1 += a;
    g2 += b;
    if (a > b) s1++;
    else if (b > a) s2++;
  }
  const winner = s1 > s2 ? 1 : (s2 > s1 ? 2 : 0);
  return { s1, s2, g1, g2, winner };
}

function calculateStandings(state) {
  const stats = {};
  state.players.forEach(p => {
    stats[p.id] = {
      id: p.id,
      name: p.name,
      pj: 0, pg: 0, pp: 0,
      setsWon: 0, setsLost: 0,
      gamesWon: 0, gamesLost: 0,
      pts: 0
    };
  });

  state.matches.forEach(m => {
    if (!m.p1 || !m.p2 || !m.sets || !m.sets.length) return;
    const p1 = stats[m.p1];
    const p2 = stats[m.p2];
    if (!p1 || !p2) return;

    const { s1, s2, g1, g2, winner } = computeMatchSummary(m.sets);
    if (winner === 0) return;

    p1.pj++; p2.pj++;
    p1.setsWon += s1; p1.setsLost += s2;
    p2.setsWon += s2; p2.setsLost += s1;
    p1.gamesWon += g1; p1.gamesLost += g2;
    p2.gamesWon += g2; p2.gamesLost += g1;

    if (winner === 1) {
      p1.pg++; p1.pts += 3;
      p2.pp++; p2.pts += 1;
    } else {
      p2.pg++; p2.pts += 3;
      p1.pp++; p1.pts += 1;
    }
  });

  return Object.values(stats).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const setDiffA = a.setsWon - a.setsLost;
    const setDiffB = b.setsWon - b.setsLost;
    if (setDiffB !== setDiffA) return setDiffB - setDiffA;
    return (b.gamesWon - b.gamesLost) - (a.gamesWon - a.gamesLost);
  });
}