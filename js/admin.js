import { loadState, rpc } from './api.js';
import { ALL_TEAMS } from './teams.js';
import { KO_TEAMS, SHOW_TIMER } from './config.js';
import { drawSchedule, formatFor } from './schedule.js';
import { computeStandings, leagueFinished } from './standings.js';
import {
  esc, PHASE_LABEL, renderSchedule, renderStandings, renderBracket, playerMap, renderNowNext, tickTimers,
} from './render.js';

const $ = (id) => document.getElementById(id);
const PW_KEY = 'turnier_admin_pw';
const publicUrl = new URL('./', location.href).href;

let pw = sessionStorage.getItem(PW_KEY) || '';
let state = null;
let draft = null; // ausgeloster, noch nicht gespeicherter Plan

// ---------- Meldungen ----------
let msgTimer;
function flash(text, kind = 'ok') {
  const el = $('global-msg');
  el.textContent = text;
  el.className = `msg ${kind}`;
  clearTimeout(msgTimer);
  if (kind === 'ok') msgTimer = setTimeout(() => el.classList.add('hidden'), 3500);
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- Login ----------
async function login(password) {
  await rpc('turnier_admin_login', { p_pw: password });
  pw = password;
  sessionStorage.setItem(PW_KEY, password);
  $('login-card').hidden = true;
  $('admin').hidden = false;
  showTab(location.hash.slice(1) || 'start');
  await refresh();
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.submitter;
  btn.disabled = true;
  try {
    await login($('pw').value);
    $('global-msg').classList.add('hidden');
  } catch (err) {
    flash(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

$('logout-btn').addEventListener('click', () => {
  sessionStorage.removeItem(PW_KEY);
  location.reload();
});

// ---------- Tabs ----------
function showTab(name) {
  if (!document.querySelector(`[data-panel="${name}"]`)) name = 'start';
  document.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== name; });
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  history.replaceState(null, '', `#${name}`);
}
$('tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) showTab(tab);
});

// ---------- Aktionen ----------
async function act(fn, args, okText) {
  try {
    await rpc(fn, { p_pw: pw, ...args });
    if (okText) flash(okText);
  } catch (err) {
    flash(err.message, 'error');
    if (err.message === 'Falsches Passwort.') {
      sessionStorage.removeItem(PW_KEY);
      setTimeout(() => location.reload(), 1500);
    }
    return false;
  } finally {
    await refresh();
  }
  return true;
}

async function refresh() {
  try {
    state = await loadState();
    render();
  } catch (err) {
    flash(err.message, 'error');
  }
}

// ---------- Start ----------
function renderStart() {
  const { settings, players } = state;
  const open = settings.registration_open;
  const phaseOk = settings.phase === 'registration';
  $('reg-state').textContent = open ? 'offen' : 'geschlossen';
  $('reg-state').className = `switch-state ${open ? 'on' : 'off'}`;
  $('reg-count').textContent = `${players.length} Spieler angemeldet`;
  const btn = $('reg-toggle');
  btn.textContent = open ? 'Anmeldung schließen' : 'Anmeldung wieder öffnen';
  btn.className = `btn ${open ? 'danger' : ''}`;
  btn.disabled = !phaseOk;
  if (!phaseOk) btn.textContent = 'Turnier läuft (Anmeldung geschlossen)';
  document.querySelectorAll('#stations button').forEach((b) => {
    b.className = `btn ${Number(b.dataset.stations) === settings.stations ? '' : 'secondary'}`;
  });
}

$('stations').addEventListener('click', async (e) => {
  const n = Number(e.target.dataset.stations);
  if (!n || n === state.settings.stations) return;
  await act('turnier_admin_set_stations', { p_stations: n }, n === 2 ? '2 Konsolen: Es laufen immer 2 Spiele gleichzeitig.' : '1 Konsole: Spiel für Spiel.');
});
$('live-btn').addEventListener('click', () => window.open('live.html', '_blank'));

$('reg-toggle').addEventListener('click', async () => {
  const open = state.settings.registration_open;
  if (open && !confirm(`Anmeldung schließen? Danach kann sich niemand mehr anmelden. (${state.players.length} Spieler)`)) return;
  await act('turnier_admin_set_registration', { p_open: !open }, open ? 'Anmeldung geschlossen.' : 'Anmeldung geöffnet.');
});

function setupLink() {
  $('public-link').textContent = publicUrl;
  try {
    // eslint-disable-next-line no-undef
    const qr = qrcode(0, 'M');
    qr.addData(publicUrl);
    qr.make();
    $('qr').src = qr.createDataURL(8, 2);
  } catch {
    $('qr').alt = 'QR-Code konnte nicht erzeugt werden';
  }
}

const shareText = `⚽🎄 FIFA-Weihnachtsturnier: Hier anmelden, Name eintragen und Mannschaft wählen: ${publicUrl}`;
$('share-btn').addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'FIFA-Weihnachtsturnier', text: shareText });
    } catch {
      /* abgebrochen */
    }
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
  }
});
$('copy-btn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(publicUrl);
    flash('Link kopiert.');
  } catch {
    prompt('Link kopieren:', publicUrl);
  }
});

// ---------- Spieler ----------
function renderPlayers() {
  const { players, settings } = state;
  const canDelete = settings.phase === 'registration';
  $('player-count').textContent = `(${players.length})`;
  $('player-list').innerHTML = players.length
    ? players
      .map(
        (p, i) => `<li>
          <span><span class="pname">${i + 1}. ${esc(p.name)}</span><span class="pteam">${esc(p.team)}</span></span>
          <span class="row" style="flex-wrap:nowrap">
            <button class="btn secondary small" data-edit="${p.id}">Ändern</button>
            ${canDelete ? `<button class="btn danger small" data-del="${p.id}">Löschen</button>` : ''}
          </span>
        </li>`,
      )
      .join('')
    : '<li class="muted">Noch niemand angemeldet.</li>';
  $('add-card').hidden = !canDelete;
}

$('player-list').addEventListener('click', async (e) => {
  const editId = e.target.dataset.edit;
  const delId = e.target.dataset.del;
  if (editId) {
    const p = state.players.find((x) => x.id === editId);
    const name = prompt('Name:', p.name);
    if (name === null) return;
    const team = prompt('Mannschaft:', p.team);
    if (team === null) return;
    await act('turnier_admin_update_player', { p_id: p.id, p_name: name, p_team: team }, 'Gespeichert.');
  }
  if (delId) {
    const p = state.players.find((x) => x.id === delId);
    if (!confirm(`${p.name} (${p.team}) wirklich löschen?`)) return;
    await act('turnier_admin_delete_player', { p_id: p.id }, `${p.name} gelöscht.`);
  }
});

$('team-options').innerHTML = ALL_TEAMS.map((t) => `<option value="${esc(t.team)}">`).join('');
$('add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ok = await act(
    'turnier_admin_add_player',
    { p_name: $('add-name').value, p_team: $('add-team').value },
    'Spieler hinzugefügt.',
  );
  if (ok) {
    $('add-name').value = '';
    $('add-team').value = '';
  }
});

// ---------- Auslosung ----------
function renderDraw() {
  const { settings, players, matches } = state;
  const card = $('draw-card');
  const n = players.length;

  if (settings.phase !== 'registration') {
    const hasResults = matches.some((m) => m.stage === 'league' && m.home_goals != null);
    card.innerHTML = `<h2>Auslosung ✅</h2>
      <p>Der Spielplan ist ausgelost und für alle sichtbar. ${n} Spieler,
      je ${formatFor(n).gamesPerPlayer} Spiele.</p>
      ${hasResults
        ? '<p class="muted small">Es sind schon Ergebnisse eingetragen, deshalb kann nicht mehr neu ausgelost werden.</p>'
        : settings.phase === 'league'
          ? '<button class="btn danger" id="undo-draw">Auslosung rückgängig machen</button>'
          : ''}`;
    $('undo-draw')?.addEventListener('click', async () => {
      if (!confirm('Spielplan löschen? Danach kannst du neu auslosen oder Spieler ändern.')) return;
      draft = null;
      await act('turnier_admin_reset_draw', {}, 'Auslosung zurückgesetzt.');
    });
    return;
  }

  if (n < 4) {
    card.innerHTML = `<h2>Auslosung</h2><p>Es braucht mindestens 4 Spieler (aktuell ${n}).</p>`;
    return;
  }
  if (settings.registration_open) {
    card.innerHTML = `<h2>Auslosung</h2>
      <p>${n} Spieler angemeldet. Vor der Auslosung muss die Anmeldung geschlossen werden.</p>
      <button class="btn danger" id="close-reg">Anmeldung schließen</button>`;
    $('close-reg').addEventListener('click', async () => {
      if (!confirm(`Anmeldung mit ${n} Spielern schließen?`)) return;
      await act('turnier_admin_set_registration', { p_open: false }, 'Anmeldung geschlossen.');
    });
    return;
  }

  // Entwurf verwerfen, wenn sich die Spieler geändert haben.
  const ids = players.map((p) => p.id);
  if (draft && (draft.ids.length !== ids.length || draft.ids.some((id) => !ids.includes(id)))) draft = null;

  const f = formatFor(n);
  card.innerHTML = `<h2>Auslosung</h2>
    <p>${n} Spieler: je <b>${f.gamesPerPlayer} Spiele</b> an <b>${f.rounds} Spieltagen</b>, ${f.totalGames} Spiele insgesamt.</p>
    ${draft
      ? `<div class="msg ok">Vorschau: Noch nicht gespeichert. Erst nach „Speichern“ sehen ihn alle.</div>
         <div class="row">
           <button class="btn" id="save-draw">Speichern &amp; veröffentlichen</button>
           <button class="btn secondary" id="redraw">Neu auslosen</button>
         </div>
         <div style="margin-top:14px">${renderSchedule(players, draft.matches)}</div>`
      : '<button class="btn" id="do-draw">🎲 Jetzt auslosen</button>'}`;

  const doDraw = () => {
    const ms = drawSchedule(ids);
    draft = {
      ids,
      raw: ms,
      matches: ms.map((m) => ({ stage: 'league', round: m.round, slot: m.slot, home_id: m.home, away_id: m.away })),
    };
    renderDraw();
  };
  $('do-draw')?.addEventListener('click', doDraw);
  $('redraw')?.addEventListener('click', doDraw);
  $('save-draw')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    const ok = await act('turnier_admin_save_draw', { p_matches: draft.raw }, 'Spielplan gespeichert und veröffentlicht!');
    if (ok) draft = null;
    render();
  });
}

// ---------- Ergebnisse ----------
function resultForm(m, { ko = false, locked = false } = {}) {
  if (locked) {
    if (m.home_goals == null) return '<span class="score muted">– : –</span>';
    return `<span class="score">${m.home_goals} : ${m.away_goals}${m.decided_by === 'penalties' ? '<small>i.E.</small>' : ''}</span>`;
  }
  const byId = playerMap(state.players);
  const h = m.home_goals ?? '';
  const a = m.away_goals ?? '';
  const penalty = ko
    ? `<select name="winner" aria-label="Sieger im Elfmeterschießen">
        <option value="">Bei Remis: Sieger i.E.</option>
        ${[m.home_id, m.away_id]
          .map((id) => `<option value="${id}" ${m.decided_by === 'penalties' && m.winner_id === id ? 'selected' : ''}>${esc(byId.get(id)?.name)}</option>`)
          .join('')}
      </select>`
    : '';
  return `<form class="result-form" data-match="${m.id}">
    <div class="goals">
      <input type="number" name="h" inputmode="numeric" min="0" max="99" value="${h}" aria-label="Tore Heim">
      :
      <input type="number" name="a" inputmode="numeric" min="0" max="99" value="${a}" aria-label="Tore Gast">
    </div>
    ${penalty}
    <button type="submit">${m.home_goals == null ? 'Speichern' : 'Ändern'}</button>
    ${m.home_goals != null ? '<button type="button" class="clear" data-clear="1">Ergebnis löschen</button>' : ''}
  </form>`;
}

async function onResultSubmit(e) {
  const form = e.target.closest('form.result-form');
  if (!form) return;
  e.preventDefault();
  const h = form.elements.h.value;
  const a = form.elements.a.value;
  if (h === '' || a === '') return flash('Bitte beide Tore eintragen.', 'error');
  const winner = form.elements.winner?.value || null;
  if (form.elements.winner && Number(h) === Number(a) && !winner) {
    return flash('Unentschieden: Bitte wählen, wer das Elfmeterschießen gewonnen hat.', 'error');
  }
  await act(
    'turnier_admin_set_result',
    { p_match: form.dataset.match, p_home: Number(h), p_away: Number(a), p_winner: winner },
    'Ergebnis gespeichert.',
  );
}
async function onResultClear(e) {
  if (!e.target.dataset.clear) return;
  const form = e.target.closest('form.result-form');
  if (!confirm('Ergebnis löschen?')) return;
  await act('turnier_admin_set_result', { p_match: form.dataset.match, p_home: null, p_away: null, p_winner: null }, 'Ergebnis gelöscht.');
}
for (const id of ['results', 'ko-card']) {
  $(id).addEventListener('submit', onResultSubmit);
  $(id).addEventListener('click', onResultClear);
}

function renderResults() {
  const { players, matches, settings } = state;
  const league = matches.filter((m) => m.stage === 'league');
  if (!league.length) {
    $('results').innerHTML = '<p class="muted">Noch nicht ausgelost.</p>';
    return;
  }
  const locked = settings.phase !== 'league';
  const open = league.filter((m) => m.home_goals == null).length;
  $('results').innerHTML = `
    ${locked
      ? '<div class="msg ok">Ligaphase abgeschlossen. Zum Korrigieren unter „Finalrunde“ die Finalrunde zurücksetzen.</div>'
      : `<p class="muted">${open ? `Noch ${open} von ${league.length} Spielen offen.` : 'Alle Spiele eingetragen! Weiter unter „Finalrunde“.'}</p>`}
    ${renderSchedule(players, matches, { stations: settings.stations, resultForm: (m) => resultForm(m, { locked }) })}`;
}

function renderNow() {
  const { players, matches, settings } = state;
  $('now-card').hidden = settings.phase === 'registration';
  if (settings.phase === 'registration') return;
  $('now').innerHTML = renderNowNext(players, matches, settings, {
    big: true,
    nextCount: 3,
    controls: (m) => {
      if (!m.home_id || !m.away_id) return '<p class="muted small" style="text-align:center">Wartet auf die Halbfinal-Sieger.</p>';
      const timerBtn = SHOW_TIMER
        ? `<div class="now-controls">
          <button class="btn small ${m.started_at ? 'secondary' : ''}" data-start="${m.id}" data-on="${m.started_at ? '0' : '1'}">
            ${m.started_at ? '⏱ Timer zurücksetzen' : '▶ Anpfiff (Timer starten)'}</button>
        </div>`
        : '';
      return `${timerBtn}${resultForm(m, { ko: m.stage !== 'league' })}`;
    },
  });
  tickTimers($('now'));
}
$('now').addEventListener('submit', onResultSubmit);
$('now').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-start]');
  if (!btn) return;
  await act('turnier_admin_start_match', { p_match: btn.dataset.start, p_start: btn.dataset.on === '1' });
});
setInterval(() => tickTimers($('now')), 1000);

// ---------- Finalrunde ----------
function renderKo() {
  const { players, matches, settings } = state;
  const card = $('ko-card');
  const phase = settings.phase;

  if (phase === 'registration') {
    card.innerHTML = '<h2>Finalrunde</h2><p class="muted">Startet nach der Ligaphase.</p>' + renderBracket(players, matches);
    return;
  }
  if (phase === 'league') {
    const finished = leagueFinished(matches);
    const size = Math.min(KO_TEAMS, players.length >= 8 ? 8 : 4);
    const top = computeStandings(players, matches).slice(0, size);
    const pairs = size === 8 ? [[1, 8], [4, 5], [2, 7], [3, 6]] : [[1, 4], [2, 3]];
    const koName = size === 8 ? 'Viertelfinale' : 'Halbfinale';
    card.innerHTML = `<h2>Finalrunde</h2>
      ${finished
        ? `<p>Ligaphase fertig. ${koName}:</p>
           <p>${pairs.map(([a, b], i) => `<b>${size === 8 ? 'VF' : 'HF'} ${i + 1}:</b> ${esc(top[a - 1].name)} (${a}.) gegen ${esc(top[b - 1].name)} (${b}.)`).join('<br>')}</p>
           <button class="btn" id="start-ko">${koName} starten</button>`
        : `<p class="muted">Erst alle Ligaspiele eintragen (${matches.filter((m) => m.stage === 'league' && m.home_goals == null).length} offen).</p>`}
      ${renderBracket(players, matches)}`;
    $('start-ko')?.addEventListener('click', async () => {
      if (!confirm(`${koName} starten? Danach sind die Liga-Ergebnisse gesperrt.`)) return;
      await act('turnier_admin_start_knockout', { p_seeds: top.map((r) => r.id) }, `${koName} gestartet!`);
    });
    return;
  }

  // Gesperrt, sobald das Folgespiel ein Ergebnis hat.
  const played = (stage, slot) => matches.some((x) => x.stage === stage && (slot == null || x.slot === slot) && x.home_goals != null);
  const isKoLocked = (m) => (m.stage === 'qf' && played('sf', m.slot <= 2 ? 1 : 2)) || (m.stage === 'sf' && played('final'));
  card.innerHTML = `<h2>Finalrunde</h2>
    <p class="muted small">Bei Unentschieden zusätzlich den Sieger im Elfmeterschießen auswählen.</p>
    ${renderBracket(players, matches, {
      resultForm: (m) => resultForm(m, { ko: true, locked: isKoLocked(m) }),
    })}
    <button class="btn danger" id="reset-ko" style="margin-top:20px">Finalrunde zurücksetzen</button>`;
  $('reset-ko').addEventListener('click', async () => {
    if (!confirm('Komplette Finalrunde inkl. Ergebnissen löschen und zurück zur Ligaphase?')) return;
    await act('turnier_admin_reset_knockout', {}, 'Finalrunde zurückgesetzt.');
  });
}

// ---------- Gesamt ----------
function render() {
  const { settings, players } = state;
  $('status').textContent = `${PHASE_LABEL[settings.phase]} · ${players.length} Spieler`;
  renderStart();
  renderPlayers();
  renderDraw();
  renderResults();
  renderNow();
  $('standings').innerHTML = renderStandings(players, state.matches);
  renderKo();
}

setupLink();
if (pw) {
  login(pw).catch(() => {
    sessionStorage.removeItem(PW_KEY);
    pw = '';
  });
}
