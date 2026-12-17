// Tabelle der Ligaphase.
// Sieg 3, Unentschieden 1, Niederlage 0.
// Reihenfolge bei Punktgleichheit:
//   1. Tordifferenz  2. mehr erzielte Tore  3. direkter Vergleich (Punkte, dann Tordifferenz)
//   4. Los (fester Zufallswert je Spieler, damit alle dieselbe Tabelle sehen)

// Fester "Los"-Wert aus der Spieler-ID (zufällige UUID = faires Los).
export function lotValue(id) {
  let h = 2166136261;
  for (const ch of String(id)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function emptyRow(player) {
  return {
    id: player.id,
    name: player.name,
    team: player.team,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
    lotUsed: false,
  };
}

function tally(rows, matches) {
  for (const m of matches) {
    if (m.home_goals == null || m.away_goals == null) continue;
    const h = rows.get(m.home_id);
    const a = rows.get(m.away_id);
    if (!h || !a) continue;
    h.played++;
    a.played++;
    h.goalsFor += m.home_goals;
    h.goalsAgainst += m.away_goals;
    a.goalsFor += m.away_goals;
    a.goalsAgainst += m.home_goals;
    if (m.home_goals > m.away_goals) {
      h.won++;
      a.lost++;
      h.points += 3;
    } else if (m.home_goals < m.away_goals) {
      a.won++;
      h.lost++;
      a.points += 3;
    } else {
      h.drawn++;
      a.drawn++;
      h.points++;
      a.points++;
    }
  }
  for (const r of rows.values()) r.goalDiff = r.goalsFor - r.goalsAgainst;
}

const baseKey = (r) => [r.points, r.goalDiff, r.goalsFor];

function compareKeys(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
  return 0;
}

/**
 * @param {{id,name,team}[]} players
 * @param {{stage,home_id,away_id,home_goals,away_goals}[]} matches  (nur Liga-Spiele werden gezählt)
 * @returns Tabellenzeilen, sortiert, mit `rank` (1-basiert)
 */
export function computeStandings(players, matches) {
  const league = matches.filter((m) => (m.stage ?? 'league') === 'league');
  const rows = new Map(players.map((p) => [p.id, emptyRow(p)]));
  tally(rows, league);

  const sorted = [...rows.values()].sort((a, b) => compareKeys(baseKey(a), baseKey(b)));

  // Gruppen mit gleichem Punkte/Tordifferenz/Tore-Stand per direktem Vergleich auflösen.
  const result = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && compareKeys(baseKey(sorted[i]), baseKey(sorted[j])) === 0) j++;
    const group = sorted.slice(i, j);
    if (group.length > 1) {
      const ids = new Set(group.map((r) => r.id));
      const mini = new Map(group.map((r) => [r.id, emptyRow(r)]));
      tally(
        mini,
        league.filter((m) => ids.has(m.home_id) && ids.has(m.away_id)),
      );
      group.sort((a, b) => {
        const ma = mini.get(a.id);
        const mb = mini.get(b.id);
        const c = compareKeys([ma.points, ma.goalDiff], [mb.points, mb.goalDiff]);
        if (c !== 0) return c;
        a.lotUsed = b.lotUsed = true;
        return lotValue(b.id) - lotValue(a.id);
      });
    }
    result.push(...group);
    i = j;
  }
  // Nur dann "Los" markieren, wenn die Spieler wirklich schon gespielt haben.
  result.forEach((r, idx) => {
    r.rank = idx + 1;
    if (r.played === 0) r.lotUsed = false;
  });
  return result;
}

/** Alle Liga-Spiele gespielt? */
export function leagueFinished(matches) {
  const league = matches.filter((m) => m.stage === 'league');
  return league.length > 0 && league.every((m) => m.home_goals != null && m.away_goals != null);
}
