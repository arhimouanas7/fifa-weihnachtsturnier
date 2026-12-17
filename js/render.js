// Gemeinsame Darstellung für Spielerseite und Adminbereich.
import { formatFor, drawSchedule } from './schedule.js';
import { computeStandings } from './standings.js';

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

export const PHASE_LABEL = {
  registration: 'Anmeldung',
  league: 'Ligaphase',
  knockout: 'Finalrunde',
  done: 'Turnier beendet',
};

export function playerMap(players) {
  return new Map(players.map((p) => [p.id, p]));
}

function nameCell(p, fallback = 'offen') {
  if (!p) return `<span class="muted">${esc(fallback)}</span>`;
  return `<span class="pname">${esc(p.name)}</span><span class="pteam">${esc(p.team)}</span>`;
}

function score(m) {
  if (m.home_goals == null) return '<span class="score muted">– : –</span>';
  const pen = m.decided_by === 'penalties' ? '<small>i.E.</small>' : '';
  return `<span class="score">${m.home_goals} : ${m.away_goals}${pen}</span>`;
}

/** Kurze Erklärung des Turnierablaufs für eine Teilnehmerzahl. */
export function renderFormat(count) {
  const n = count >= 4 ? count : null;
  const f = n ? formatFor(n) : null;
  const numbers = f
    ? `<p>Bei <b>${n} Spielern</b>: jeder spielt <b>${f.gamesPerPlayer} Spiele</b>
       an <b>${f.rounds} Spieltagen</b>, insgesamt <b>${f.totalGames} Spiele</b> in der Ligaphase
       ${n % 2 ? ' (ungerade Zahl: an jedem Spieltag pausieren ein paar Spieler, jeder genau einmal)' : ''}.</p>`
    : '<p>Sobald mindestens 4 Spieler angemeldet sind, steht hier, wie viele Spiele es gibt.</p>';
  return `
    <ol class="steps">
      <li><b>Anmeldung:</b> Name eintragen, Mannschaft wählen. Jede Mannschaft gibt es nur einmal.</li>
      <li><b>Auslosung:</b> Jeder bekommt zufällig seine Gegner. Keine Begegnung doppelt.
        Gerade Spielerzahl: 3 Spiele pro Spieler. Ungerade Spielerzahl: 4 Spiele pro Spieler.</li>
      <li><b>Ligaphase:</b> Alle in einer gemeinsamen Tabelle. Sieg 3 Punkte, Unentschieden 1, Niederlage 0.
        Bei Punktgleichheit zählt: Tordifferenz, dann mehr Tore, dann direkter Vergleich, dann Los.</li>
      <li><b>Halbfinale:</b> Die besten 4 kommen weiter: 1. gegen 4. und 2. gegen 3.
        Bei Unentschieden entscheidet Elfmeterschießen.</li>
      <li><b>Finale:</b> Die beiden Halbfinal-Sieger spielen um den Titel.</li>
    </ol>
    ${numbers}`;
}

/** Ligaphase nach Spieltagen. `options.resultForm(match)` liefert im Admin ein Eingabeformular. */
export function renderSchedule(players, matches, options = {}) {
  const byId = playerMap(players);
  const league = matches.filter((m) => m.stage === 'league');
  if (!league.length) return '';
  const rounds = [...new Set(league.map((m) => m.round))].sort((a, b) => a - b);
  return rounds
    .map((r) => {
      const games = league.filter((m) => m.round === r);
      const playing = new Set(games.flatMap((m) => [m.home_id, m.away_id]));
      const resting = players.filter((p) => !playing.has(p.id));
      const done = games.filter((m) => m.home_goals != null).length;
      return `
      <section class="round">
        <h3>Spieltag ${r} <span class="muted small">${done}/${games.length} gespielt</span></h3>
        ${games
          .map(
            (m) => `
          <div class="match ${m.home_goals != null ? 'played' : ''}">
            <div class="side home">${nameCell(byId.get(m.home_id))}</div>
            ${options.resultForm ? options.resultForm(m) : score(m)}
            <div class="side away">${nameCell(byId.get(m.away_id))}</div>
          </div>`,
          )
          .join('')}
        ${resting.length ? `<p class="muted small">Pause: ${resting.map((p) => esc(p.name)).join(', ')}</p>` : ''}
      </section>`;
    })
    .join('');
}

/** Beispiel-Spielplan mit Platzhaltern "Spieler 1, Spieler 2, …". */
export function renderExampleSchedule(count) {
  const n = Math.max(count, 4);
  const players = Array.from({ length: n }, (_, i) => ({ id: `x${i + 1}`, name: `Spieler ${i + 1}`, team: '' }));
  const matches = drawSchedule(players.map((p) => p.id)).map((m) => ({
    stage: 'league', round: m.round, slot: m.slot, home_id: m.home, away_id: m.away,
  }));
  return renderSchedule(players, matches);
}

export function renderStandings(players, matches) {
  const rows = computeStandings(players, matches);
  if (!rows.length) return '<p class="muted">Noch keine Spieler.</p>';
  const anyLot = rows.some((r) => r.lotUsed);
  return `
    <div class="table-wrap"><table class="standings">
      <thead><tr><th>#</th><th class="left">Spieler</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Diff</th><th>Pkt</th></tr></thead>
      <tbody>
      ${rows
        .map(
          (r) => `
        <tr class="${r.rank <= 4 ? 'top4' : ''} ${r.rank === 4 ? 'cut' : ''}">
          <td>${r.rank}</td>
          <td class="left">${nameCell(r)}${r.lotUsed ? ' <span class="lot" title="Gleichstand, Los entscheidet">Los</span>' : ''}</td>
          <td>${r.played}</td><td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td>
          <td>${r.goalsFor}:${r.goalsAgainst}</td>
          <td>${r.goalDiff > 0 ? '+' : ''}${r.goalDiff}</td>
          <td><b>${r.points}</b></td>
        </tr>`,
        )
        .join('')}
      </tbody>
    </table></div>
    <p class="muted small">Grün = Platz 1 bis 4, diese Spieler kommen ins Halbfinale.
    ${anyLot ? 'Los = Gleichstand nach allen Kriterien, das Los hat entschieden.' : ''}</p>`;
}

/** Halbfinale und Finale. Ohne K.-o.-Spiele: Platzhalter "1. Platz" usw. */
export function renderBracket(players, matches, options = {}) {
  const byId = playerMap(players);
  const sf = matches.filter((m) => m.stage === 'sf').sort((a, b) => a.slot - b.slot);
  const final = matches.find((m) => m.stage === 'final');
  const placeholder = [
    ['1. Platz', '4. Platz'],
    ['2. Platz', '3. Platz'],
  ];
  const box = (title, m, ph) => `
    <div class="ko">
      <h3>${title}</h3>
      <div class="match ${m && m.home_goals != null ? 'played' : ''}">
        <div class="side home ${m && m.winner_id && m.winner_id === m.home_id ? 'winner' : ''}">${nameCell(m && byId.get(m.home_id), ph[0])}</div>
        ${m && options.resultForm && m.home_id && m.away_id ? options.resultForm(m) : m ? score(m) : '<span class="score muted">vs</span>'}
        <div class="side away ${m && m.winner_id && m.winner_id === m.away_id ? 'winner' : ''}">${nameCell(m && byId.get(m.away_id), ph[1])}</div>
      </div>
    </div>`;
  const champion = final && final.winner_id ? byId.get(final.winner_id) : null;
  return `
    ${champion ? `<div class="champion">🏆<div><small>Turniersieger</small><b>${esc(champion.name)}</b><span>${esc(champion.team)}</span></div></div>` : ''}
    <div class="bracket">
      ${box('Halbfinale 1', sf[0], placeholder[0])}
      ${box('Halbfinale 2', sf[1], placeholder[1])}
      ${box('Finale', final, ['Sieger HF 1', 'Sieger HF 2'])}
    </div>`;
}
