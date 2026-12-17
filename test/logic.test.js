import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawSchedule, validateSchedule, formatFor } from '../js/schedule.js';
import { computeStandings, leagueFinished } from '../js/standings.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

test('Format: gerade 3 Spiele / 3 Spieltage, ungerade 4 Spiele / 5 Spieltage', () => {
  assert.deepEqual(formatFor(16), { gamesPerPlayer: 3, rounds: 3, totalGames: 24 });
  assert.deepEqual(formatFor(15), { gamesPerPlayer: 4, rounds: 5, totalGames: 30 });
  assert.deepEqual(formatFor(17), { gamesPerPlayer: 4, rounds: 5, totalGames: 34 });
});

test('Auslosung ist gültig für 4 bis 30 Spieler (je 200 Durchläufe)', () => {
  for (let n = 4; n <= 30; n++) {
    for (let run = 0; run < 200; run++) {
      const players = ids(n);
      const matches = drawSchedule(players);
      assert.deepEqual(validateSchedule(players, matches), [], `n=${n}`);
      assert.equal(matches.length, formatFor(n).totalGames);
    }
  }
});

test('Ungerade Zahl: jeder pausiert genau einmal', () => {
  for (const n of [5, 7, 15, 17]) {
    const players = ids(n);
    const matches = drawSchedule(players);
    for (const p of players) {
      const rounds = new Set(matches.filter((m) => m.home === p || m.away === p).map((m) => m.round));
      assert.equal(rounds.size, 4, `${p} bei n=${n}`);
    }
  }
});

test('Auslosung ist zufällig (zwei Auslosungen unterscheiden sich)', () => {
  const players = ids(16);
  const key = (ms) => ms.map((m) => [m.home, m.away].sort().join('-')).sort().join(',');
  const seen = new Set();
  for (let i = 0; i < 10; i++) seen.add(key(drawSchedule(players)));
  assert.ok(seen.size > 5);
});

test('Validierung erkennt doppelte Begegnungen', () => {
  const players = ids(4);
  const bad = [
    { round: 1, home: 'p1', away: 'p2' },
    { round: 1, home: 'p3', away: 'p4' },
    { round: 2, home: 'p2', away: 'p1' },
    { round: 2, home: 'p3', away: 'p4' },
    { round: 3, home: 'p1', away: 'p3' },
    { round: 3, home: 'p2', away: 'p4' },
  ];
  assert.ok(validateSchedule(players, bad).length > 0);
});

const P = (id) => ({ id, name: id.toUpperCase(), team: `Team ${id}` });
const M = (home_id, away_id, home_goals, away_goals) => ({
  stage: 'league', home_id, away_id, home_goals, away_goals,
});

test('Tabelle: Punkte 3/1/0 und Sortierung', () => {
  const players = ['a', 'b', 'c', 'd'].map(P);
  const t = computeStandings(players, [M('a', 'b', 2, 0), M('c', 'd', 1, 1), M('a', 'c', 0, 0)]);
  assert.deepEqual(t.map((r) => [r.id, r.points]), [['a', 4], ['c', 2], ['d', 1], ['b', 0]]);
  assert.equal(t[0].goalDiff, 2);
  assert.equal(t[0].rank, 1);
});

test('Tabelle: Tordifferenz vor erzielten Toren', () => {
  const players = ['a', 'b', 'c', 'd'].map(P);
  const t = computeStandings(players, [M('a', 'c', 1, 0), M('b', 'd', 4, 3)]);
  // beide 3 Punkte, beide +1, b mehr Tore
  assert.deepEqual(t.slice(0, 2).map((r) => r.id), ['b', 'a']);
});

test('Tabelle: direkter Vergleich bei Gleichstand', () => {
  const players = ['a', 'b', 'c', 'd'].map(P);
  // a und b: je 3 Punkte, je 0 Tordifferenz, je 2 Tore. b hat a direkt geschlagen.
  const t = computeStandings(players, [
    M('b', 'a', 1, 0),
    M('a', 'c', 2, 1),
    M('b', 'd', 1, 2),
    M('c', 'd', 0, 0),
  ]);
  const ia = t.findIndex((r) => r.id === 'a');
  const ib = t.findIndex((r) => r.id === 'b');
  assert.ok(ib < ia);
  assert.equal(t[ib].lotUsed, false);
});

test('Tabelle: ungespielte Spiele zählen nicht, K.-o.-Spiele zählen nicht', () => {
  const players = ['a', 'b'].map(P);
  const t = computeStandings(players, [
    M('a', 'b', null, null),
    { stage: 'sf', home_id: 'a', away_id: 'b', home_goals: 5, away_goals: 0 },
  ]);
  assert.equal(t[0].played, 0);
  assert.equal(t[0].points, 0);
});

test('leagueFinished', () => {
  assert.equal(leagueFinished([M('a', 'b', 1, 0)]), true);
  assert.equal(leagueFinished([M('a', 'b', 1, 0), M('c', 'd', null, null)]), false);
  assert.equal(leagueFinished([]), false);
});

import { playOrder, nowAndNext } from '../js/schedule.js';

const toRows = (ms) => ms.map((m, i) => ({
  id: `m${i}`, stage: 'league', round: m.round, slot: m.slot, home_id: m.home, away_id: m.away, home_goals: null,
}));

test('Reihenfolge: niemand spielt zwei Spiele direkt hintereinander (8 bis 24 Spieler)', () => {
  for (let n = 8; n <= 24; n++) {
    for (let run = 0; run < 100; run++) {
      const order = playOrder(toRows(drawSchedule(ids(n))));
      for (let i = 1; i < order.length; i++) {
        const a = [order[i - 1].home_id, order[i - 1].away_id];
        const b = [order[i].home_id, order[i].away_id];
        assert.ok(!a.some((p) => b.includes(p)), `n=${n} Spiel ${i} und ${i + 1}`);
      }
    }
  }
});

test('Reihenfolge: bei 2 Konsolen nie derselbe Spieler gleichzeitig (8 bis 24 Spieler)', () => {
  for (let n = 8; n <= 24; n++) {
    for (let run = 0; run < 100; run++) {
      const order = playOrder(toRows(drawSchedule(ids(n))), 2);
      for (let i = 0; i + 1 < order.length; i += 2) {
        const a = [order[i].home_id, order[i].away_id];
        const b = [order[i + 1].home_id, order[i + 1].away_id];
        assert.ok(!a.some((p) => b.includes(p)), `n=${n} Spiele ${i + 1}/${i + 2}`);
        assert.equal(order[i].station, 1);
        assert.equal(order[i + 1].station, 2);
      }
    }
  }
});

test('nowAndNext: 1 Konsole', () => {
  const rows = toRows(drawSchedule(ids(20)));
  const order = playOrder(rows);
  rows.find((r) => r.id === order[0].id).home_goals = 1;
  const { current, next } = nowAndNext(rows, 1, 3);
  assert.equal(current.length, 1);
  assert.equal(current[0].no, 2);
  assert.deepEqual(next.map((m) => m.no), [3, 4, 5]);
});

test('nowAndNext: 2 Konsolen, eine Konsole schneller', () => {
  const rows = toRows(drawSchedule(ids(20)));
  const order = playOrder(rows, 2);
  for (const no of [1, 3]) rows.find((r) => r.id === order[no - 1].id).home_goals = 0;
  const { current, next } = nowAndNext(rows, 2, 3);
  assert.deepEqual(current.map((m) => [m.no, m.station]), [[5, 1], [2, 2]]);
  assert.deepEqual(next.map((m) => m.no), [4, 6, 7]);
});

test('playOrder: K.-o.-Spiele nach der Liga', () => {
  const rows = [
    { id: 'f', stage: 'final', round: 1, slot: 1 },
    { id: 's2', stage: 'sf', round: 1, slot: 2 },
    { id: 'l', stage: 'league', round: 3, slot: 10 },
    { id: 's1', stage: 'sf', round: 1, slot: 1 },
  ];
  assert.deepEqual(playOrder(rows).map((m) => m.id), ['l', 's1', 's2', 'f']);
});
