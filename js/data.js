function generateRoundRobinMatches(players) {
  const list = players.map(p => p.id);
  if (list.length % 2 !== 0) list.push(null); // Descanso

  const numRounds = list.length - 1;
  const half = list.length / 2;
  const matches = [];

  for (let round = 0; round < numRounds; round++) {
    for (let i = 0; i < half; i++) {
      const p1 = list[i];
      const p2 = list[list.length - 1 - i];
      matches.push({
        id: `r${round + 1}-m${i + 1}-${Date.now()}`,
        round: round + 1,
        p1,
        p2,
        sets: null // Ej: [[6,4],[3,6],[6,2]]
      });
    }
    // Rotación round-robin manteniendo fijo el primero
    const fixed = list[0];
    const rest = list.slice(1);
    rest.unshift(rest.pop());
    list.splice(0, list.length, fixed, ...rest);
  }
  return matches;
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
