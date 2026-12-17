// Zufallsauslosung der Ligaphase.
//
// Gerade Spielerzahl:   jeder spielt 3 Spiele an 3 Spieltagen (keiner pausiert).
// Ungerade Spielerzahl: jeder spielt 4 Spiele an 5 Spieltagen und pausiert genau einmal.
//   (Mit 4 Spieltagen geht "alle gleich viele Spiele" bei ungerader Zahl nicht auf.)
// Immer: keine Begegnung doppelt, niemand spielt zweimal am selben Spieltag.

export function formatFor(count) {
  const even = count % 2 === 0;
  const gamesPerPlayer = even ? 3 : 4;
  const rounds = even ? 3 : 5;
  return {
    gamesPerPlayer,
    rounds,
    totalGames: (count * gamesPerPlayer) / 2,
  };
}

function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// Sucht eine zufällige Paarung aller Spieler in `pool` ohne bereits gespielte Begegnungen.
function randomMatching(pool, used, rand) {
  if (pool.length === 0) return [];
  const [first, ...rest] = pool;
  for (const partner of shuffle(rest, rand)) {
    if (used.has(pairKey(first, partner))) continue;
    const remaining = rest.filter((p) => p !== partner);
    const sub = randomMatching(remaining, used, rand);
    if (sub) return [[first, partner], ...sub];
  }
  return null;
}

// Wie viele Spieler pausieren an welchem Spieltag (nur bei ungerader Zahl).
// Jeder pausiert genau einmal, Pausen möglichst gleichmäßig verteilt, je Spieltag ungerade Anzahl.
function byeCounts(count, rounds) {
  if (count % 2 === 0) return new Array(rounds).fill(0);
  const counts = new Array(rounds).fill(1);
  let left = count - rounds;
  let i = 0;
  while (left > 0) {
    counts[i % rounds] += 2;
    left -= 2;
    i++;
  }
  return counts;
}

/**
 * Erzeugt einen Spielplan.
 * @param {string[]} ids  Spieler-IDs (mindestens 4)
 * @param {() => number} rand  Zufallsquelle (Standard: Math.random)
 * @returns {{round:number, slot:number, home:string, away:string}[]}
 */
export function drawSchedule(ids, rand = Math.random) {
  const n = ids.length;
  if (n < 4) throw new Error('Mindestens 4 Spieler nötig');
  const { rounds } = formatFor(n);
  const byes = byeCounts(n, rounds);

  for (let attempt = 0; attempt < 2000; attempt++) {
    const order = shuffle(ids, rand);
    // Pausen verteilen: Spieler der Reihe nach auf die Spieltage.
    const byeRound = new Map();
    let k = 0;
    byes.forEach((c, r) => {
      for (let i = 0; i < c; i++) byeRound.set(order[k++], r);
    });

    const used = new Set();
    const matches = [];
    let ok = true;
    for (let r = 0; r < rounds && ok; r++) {
      const pool = shuffle(
        ids.filter((id) => byeRound.get(id) !== r),
        rand,
      );
      const m = randomMatching(pool, used, rand);
      if (!m) {
        ok = false;
        break;
      }
      m.forEach(([a, b], i) => {
        used.add(pairKey(a, b));
        const flip = rand() < 0.5;
        matches.push({ round: r + 1, slot: i + 1, home: flip ? b : a, away: flip ? a : b });
      });
    }
    if (ok) return matches;
  }
  throw new Error('Auslosung fehlgeschlagen, bitte erneut versuchen');
}

/** Prüft einen Spielplan. Gibt eine Liste von Fehlern zurück (leer = ok). */
export function validateSchedule(ids, matches) {
  const errors = [];
  const { gamesPerPlayer, rounds } = formatFor(ids.length);
  const games = new Map(ids.map((id) => [id, 0]));
  const pairs = new Set();
  const perRound = new Set();
  for (const m of matches) {
    if (m.home === m.away) errors.push(`Spiel gegen sich selbst: ${m.home}`);
    const key = pairKey(m.home, m.away);
    if (pairs.has(key)) errors.push(`Doppelte Begegnung: ${key}`);
    pairs.add(key);
    for (const p of [m.home, m.away]) {
      if (!games.has(p)) errors.push(`Unbekannter Spieler: ${p}`);
      games.set(p, (games.get(p) || 0) + 1);
      const rk = `${m.round}|${p}`;
      if (perRound.has(rk)) errors.push(`${p} spielt zweimal an Spieltag ${m.round}`);
      perRound.add(rk);
    }
    if (m.round < 1 || m.round > rounds) errors.push(`Ungültiger Spieltag ${m.round}`);
  }
  for (const [p, g] of games) {
    if (g !== gamesPerPlayer) errors.push(`${p} hat ${g} statt ${gamesPerPlayer} Spiele`);
  }
  return errors;
}
