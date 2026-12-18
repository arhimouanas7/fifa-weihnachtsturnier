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
    if (ok) return orderForPlay(matches, rounds, rand);
  }
  throw new Error('Auslosung fehlgeschlagen, bitte erneut versuchen');
}

// Sortiert die Spiele innerhalb jedes Spieltags so, dass am Übergang zwischen zwei Spieltagen
// niemand zwei Spiele direkt hintereinander (oder bei 2 Konsolen gleichzeitig) hat.
function orderForPlay(matches, rounds, rand) {
  const byRound = [];
  for (let r = 1; r <= rounds; r++) byRound.push(matches.filter((m) => m.round === r));
  const players = (ms) => ms.flatMap((m) => [m.home, m.away]);

  for (let r = 1; r < byRound.length; r++) {
    const prev = byRound[r - 1];
    const tail = [players(prev.slice(-1)), players(prev.slice(-2))];
    let best = byRound[r];
    let bestCost = Infinity;
    for (let attempt = 0; attempt < 300 && bestCost > 0; attempt++) {
      const cand = attempt === 0 ? byRound[r] : shuffle(byRound[r], rand);
      const head1 = players(cand.slice(0, 1));
      const head2 = players(cand.slice(0, 2));
      // Direkt hintereinander zählt doppelt, Abstand 2 einfach.
      const cost = 2 * head1.filter((p) => tail[0].includes(p)).length
        + head2.filter((p) => tail[1].includes(p)).length;
      if (cost < bestCost) {
        bestCost = cost;
        best = cand;
      }
    }
    byRound[r] = best;
  }
  return byRound.flatMap((ms) => ms.map((m, i) => ({ ...m, slot: i + 1 })));
}

/**
 * Feste Spielreihenfolge für den Turniertag: Liga (Spieltag, Spiel), dann Viertelfinale 1-4, Halbfinale 1, 2, Finale.
 * Bei 2 Konsolen: ungerade Spielnummern auf Konsole 1, gerade auf Konsole 2.
 * @returns Spiele mit `no` (Spielnummer) und `station` (1 oder 2)
 */
export function playOrder(matches, stations = 1) {
  const rank = { league: 0, qf: 1, sf: 2, final: 3 };
  return matches
    .slice()
    .sort((a, b) => rank[a.stage] - rank[b.stage] || a.round - b.round || a.slot - b.slot)
    .map((m, i) => ({ ...m, no: i + 1, station: stations === 2 ? (i % 2) + 1 : 1 }));
}

const isPlayed = (m) => m.home_goals != null;

/**
 * Was läuft jetzt, was kommt als Nächstes.
 * @returns {{current: object[], next: object[]}}  current: je Konsole das erste offene Spiel
 */
export function nowAndNext(matches, stations = 1, nextCount = 4) {
  const order = playOrder(matches, stations);
  const open = order.filter((m) => !isPlayed(m));
  const current = [];
  for (let s = 1; s <= stations; s++) {
    const m = open.find((x) => x.station === s);
    if (m) current.push(m);
  }
  const currentIds = new Set(current.map((m) => m.id ?? m.no));
  const next = open.filter((m) => !currentIds.has(m.id ?? m.no)).slice(0, nextCount);
  return { current, next };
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
