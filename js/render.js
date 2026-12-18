// Gemeinsame Darstellung für Spielerseite und Adminbereich.
import { formatFor, drawSchedule, playOrder, nowAndNext } from './schedule.js';
import { computeStandings } from './standings.js';
import { STATION_NAMES, KO_TEAMS, SHOW_TIMER } from './config.js';

export const stationName = (station, stations) => (stations === 2 ? STATION_NAMES[station - 1] : 'Konsole');
const orderKey = (m) => `${m.stage}|${m.round}|${m.slot}`;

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
      ${KO_TEAMS === 8
        ? `<li><b>Viertelfinale:</b> Die besten 8 kommen weiter: 1. gegen 8., 4. gegen 5., 2. gegen 7., 3. gegen 6.
        Bei Unentschieden entscheidet Elfmeterschießen.</li>
      <li><b>Halbfinale:</b> Sieger VF 1 gegen Sieger VF 2, Sieger VF 3 gegen Sieger VF 4.</li>`
        : `<li><b>Halbfinale:</b> Die besten 4 kommen weiter: 1. gegen 4. und 2. gegen 3.
        Bei Unentschieden entscheidet Elfmeterschießen.</li>`}
      <li><b>Finale:</b> Die beiden Halbfinal-Sieger spielen um den Titel.</li>
    </ol>
    ${numbers}`;
}

/** Ligaphase nach Spieltagen. `options.resultForm(match)` liefert im Admin ein Eingabeformular. */
export function renderSchedule(players, matches, options = {}) {
  const byId = playerMap(players);
  const league = matches.filter((m) => m.stage === 'league');
  if (!league.length) return '';
  const stations = options.stations || 1;
  const numbers = new Map(playOrder(matches, stations).map((m) => [orderKey(m), m]));
  const label = (m) => {
    const o = numbers.get(orderKey(m));
    return `<div class="match-no">Spiel ${o.no}${stations === 2 ? ` · ${esc(stationName(o.station, 2))}` : ''}</div>`;
  };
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
          ${label(m)}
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
        <tr class="${r.rank <= KO_TEAMS ? 'top4' : ''} ${r.rank === KO_TEAMS ? 'cut' : ''}">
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
    <p class="muted small">Grün = Platz 1 bis ${KO_TEAMS}, diese Spieler kommen ins ${KO_TEAMS === 8 ? 'Viertelfinale' : 'Halbfinale'}.
    ${anyLot ? 'Los = Gleichstand nach allen Kriterien, das Los hat entschieden.' : ''}</p>`;
}

/** Finalrunde (Viertelfinale), Halbfinale, Finale. Ohne K.-o.-Spiele: Platzhalter "1. Platz" usw. */
export function renderBracket(players, matches, options = {}) {
  const byId = playerMap(players);
  const get = (stage) => matches.filter((m) => m.stage === stage).sort((a, b) => a.slot - b.slot);
  const qf = get('qf');
  const sf = get('sf');
  const final = matches.find((m) => m.stage === 'final');
  const started = sf.length > 0;
  const withQf = qf.length > 0 || (!started && KO_TEAMS === 8);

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
  const qfPh = [['1. Platz', '8. Platz'], ['4. Platz', '5. Platz'], ['2. Platz', '7. Platz'], ['3. Platz', '6. Platz']];
  const sfPh = withQf
    ? [['Sieger VF 1', 'Sieger VF 2'], ['Sieger VF 3', 'Sieger VF 4']]
    : [['1. Platz', '4. Platz'], ['2. Platz', '3. Platz']];
  return `
    ${champion ? `<div class="champion">🏆<div><small>Turniersieger</small><b>${esc(champion.name)}</b><span>${esc(champion.team)}</span></div></div>` : ''}
    <div class="bracket">
      ${withQf ? qfPh.map((ph, i) => box(`Viertelfinale ${i + 1}`, qf[i], ph)).join('') : ''}
      ${box('Halbfinale 1', sf[0], sfPh[0])}
      ${box('Halbfinale 2', sf[1], sfPh[1])}
      ${box('Finale', final, ['Sieger HF 1', 'Sieger HF 2'])}
    </div>`;
}

/** Platzhalter für noch offene Gegner in K.-o.-Spielen. */
function koPlaceholder(m, side) {
  if (m.stage === 'sf') {
    const base = m.slot === 1 ? 1 : 3;
    return `Sieger VF ${base + (side === 'home' ? 0 : 1)}`;
  }
  return side === 'home' ? 'Sieger HF 1' : 'Sieger HF 2';
}

const STAGE_LABEL = { qf: (m) => `Viertelfinale ${m.slot}`, sf: (m) => `Halbfinale ${m.slot}`, final: () => 'Finale' };

/**
 * "Jetzt dran" und "Als Nächstes".
 * options.big: große Beamer-Darstellung mit Timer
 * options.controls(match): Admin-Knöpfe/Formular unter dem aktuellen Spiel
 */
export function renderNowNext(players, matches, settings, options = {}) {
  const byId = playerMap(players);
  const stations = settings.stations || 1;
  const { current, next } = nowAndNext(matches, stations, options.nextCount ?? 4);
  const phase = settings.phase;

  if (!matches.length) {
    return '<p class="muted">Noch nicht ausgelost.</p>';
  }
  if (!current.length) {
    if (phase === 'league') {
      return '<div class="now-empty">Ligaphase beendet!<br><small>Gleich geht es mit der Finalrunde weiter.</small></div>';
    }
    return '<div class="now-empty">Alle Spiele gespielt 🏆</div>';
  }

  const title = (m) => (m.stage === 'league' ? `Spiel ${m.no}` : `${STAGE_LABEL[m.stage](m)} · Spiel ${m.no}`);
  const person = (id, fallback) => {
    const p = byId.get(id);
    return p
      ? `<div class="np-name">${esc(p.name)}</div><div class="np-team">${esc(p.team)}</div>`
      : `<div class="np-name muted">${esc(fallback)}</div>`;
  };

  // Warnung, falls bei 2 Konsolen derselbe Spieler gleichzeitig dran wäre.
  let clash = '';
  if (current.length === 2) {
    const a = [current[0].home_id, current[0].away_id];
    const both = [current[1].home_id, current[1].away_id].filter((p) => p && a.includes(p));
    if (both.length) {
      clash = `<div class="msg error">⚠ ${both.map((p) => esc(byId.get(p)?.name)).join(', ')} ist auf beiden Konsolen dran. Erst ein Spiel beenden.</div>`;
    }
  }

  const nowCards = current
    .map(
      (m) => `
      <div class="now-card">
        <div class="now-head">
          <span>${stations === 2 ? `📺 ${esc(stationName(m.station, 2))} · ` : ''}${title(m)}</span>
          ${options.big && SHOW_TIMER ? `<span class="timer" data-started="${m.started_at || ''}" data-minutes="${settings.match_minutes || 5}"></span>` : ''}
        </div>
        <div class="now-match">
          <div class="np home">${person(m.home_id, koPlaceholder(m, 'home'))}</div>
          <div class="vs">VS</div>
          <div class="np away">${person(m.away_id, koPlaceholder(m, 'away'))}</div>
        </div>
        ${options.controls ? options.controls(m) : ''}
      </div>`,
    )
    .join('');

  const nextList = next.length
    ? `<h3 class="next-title">Als Nächstes – macht euch bereit</h3>
       <div class="next-list">
       ${next
         .map((m) => {
           const h = byId.get(m.home_id);
           const a = byId.get(m.away_id);
           return `<div class="next-item">
             <span class="next-no">${m.stage === 'league' ? m.no : esc(STAGE_LABEL[m.stage](m))}</span>
             <span class="next-names">${h ? esc(h.name) : 'offen'} <small>${h ? esc(h.team) : ''}</small>
               <b>vs</b> ${a ? esc(a.name) : 'offen'} <small>${a ? esc(a.team) : ''}</small></span>
             ${stations === 2 ? `<span class="next-st">${esc(stationName(m.station, 2))}</span>` : ''}
           </div>`;
         })
         .join('')}
       </div>`
    : '';

  return `${clash}<div class="now-grid s${current.length}">${nowCards}</div>${nextList}`;
}

/** Aktualisiert alle Timer im Dokument (jede Sekunde aufrufen). */
export function tickTimers(root = document) {
  root.querySelectorAll('.timer').forEach((el) => {
    const started = el.dataset.started;
    const total = Number(el.dataset.minutes || 5) * 60;
    if (!started) {
      el.textContent = `⏱ ${Math.floor(total / 60)}:00`;
      el.className = 'timer idle';
      return;
    }
    const left = Math.round(total - (Date.now() - Date.parse(started)) / 1000);
    if (left <= 0) {
      el.textContent = '⏱ Zeit um!';
      el.className = 'timer over';
    } else {
      el.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      el.className = left <= 60 ? 'timer last' : 'timer running';
    }
  });
}
