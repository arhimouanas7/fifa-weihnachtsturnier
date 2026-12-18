import { loadState, rpc } from './api.js';
import { LEAGUES, ALL_TEAMS } from './teams.js';
import { KO_TEAMS } from './config.js';
import {
  esc, PHASE_LABEL, renderFormat, renderSchedule, renderExampleSchedule, renderStandings, renderBracket,
  renderNowNext,
} from './render.js';

const $ = (id) => document.getElementById(id);
const ME_KEY = 'turnier_me';
const POLL_MS = 15000;

let state = null;
let selectedTeam = '';
let teamListKey = '';
let exampleCache = { count: -1, html: '' };
let firstLoad = true;

// ---------- Tabs ----------
function showTab(name) {
  document.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== name; });
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
}
$('tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) {
    showTab(tab);
    window.scrollTo({ top: 0 });
  }
});

// ---------- Teamauswahl ----------
const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const simplify = (s) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function takenTeams() {
  return new Set((state?.players || []).map((p) => norm(p.team)));
}

function renderTeamList(force = false) {
  const query = simplify($('team-search').value);
  const taken = takenTeams();
  const key = `${query}|${[...taken].sort().join(',')}|${selectedTeam}`;
  if (!force && key === teamListKey) return;
  teamListKey = key;

  if (selectedTeam && taken.has(norm(selectedTeam))) {
    selectedTeam = '';
    showMsg('Deine gewählte Mannschaft wurde gerade vergeben. Bitte wähle eine andere.', 'error');
  }

  let html = '';
  for (const { league, teams } of LEAGUES) {
    const hits = teams.filter((t) => !query || simplify(t).includes(query) || simplify(league).includes(query));
    if (!hits.length) continue;
    html += `<div class="league">${esc(league)}</div>`;
    html += hits
      .map((t) => {
        const isTaken = taken.has(norm(t));
        return `<button type="button" data-team="${esc(t)}" ${isTaken ? 'disabled' : ''}
          class="${t === selectedTeam ? 'selected' : ''}">${esc(t)}${isTaken ? ' <small>vergeben</small>' : ''}</button>`;
      })
      .join('');
  }

  const raw = $('team-search').value.trim().replace(/\s+/g, ' ');
  const exact = ALL_TEAMS.some((t) => norm(t.team) === norm(raw));
  if (raw.length >= 2 && !exact) {
    const isTaken = taken.has(norm(raw));
    html += `<div class="league">Nicht in der Liste?</div>
      <button type="button" data-team="${esc(raw.slice(0, 40))}" ${isTaken ? 'disabled' : ''}
        class="${raw === selectedTeam ? 'selected' : ''}">„${esc(raw.slice(0, 40))}“ verwenden${isTaken ? ' <small>vergeben</small>' : ''}</button>`;
  }
  if (!html) html = '<p class="muted" style="padding:12px">Kein Team gefunden.</p>';

  const list = $('team-list');
  const scroll = list.scrollTop;
  list.innerHTML = html;
  list.scrollTop = scroll;

  $('chosen').innerHTML = selectedTeam
    ? `Gewählt: <b>${esc(selectedTeam)}</b>`
    : 'Noch keine Mannschaft gewählt.';
}

$('team-search').addEventListener('input', () => {
  $('team-list').scrollTop = 0;
  renderTeamList();
});
$('team-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-team]');
  if (!btn || btn.disabled) return;
  selectedTeam = btn.dataset.team;
  hideMsg();
  renderTeamList(true);
});

// ---------- Anmeldung ----------
function showMsg(text, kind) {
  const el = $('register-msg');
  el.textContent = text;
  el.className = `msg ${kind}`;
}
function hideMsg() {
  $('register-msg').className = 'msg hidden';
}

$('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (name.length < 2) return showMsg('Bitte gib deinen Namen ein.', 'error');
  if (!selectedTeam) return showMsg('Bitte wähle eine Mannschaft aus der Liste.', 'error');
  const btn = $('register-btn');
  btn.disabled = true;
  btn.textContent = 'Wird gespeichert …';
  try {
    const id = await rpc('turnier_register', { p_name: name, p_team: selectedTeam });
    localStorage.setItem(ME_KEY, id);
    selectedTeam = '';
    $('name').value = '';
    $('team-search').value = '';
    hideMsg();
    await refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    showMsg(err.message, 'error');
    await refresh();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Anmeldung bestätigen';
  }
});

// ---------- Darstellung ----------
function render() {
  const { settings, players, matches } = state;
  const phase = settings.phase;
  const open = settings.registration_open && phase === 'registration';

  $('status').textContent = phase === 'registration'
    ? (open ? `Anmeldung offen · ${players.length} angemeldet` : `Anmeldung geschlossen · ${players.length} Spieler`)
    : PHASE_LABEL[phase];

  // Eigene Anmeldung
  const meId = localStorage.getItem(ME_KEY);
  const me = players.find((p) => p.id === meId);
  if (meId && !me) localStorage.removeItem(ME_KEY);
  $('registered-card').hidden = !me;
  if (me) {
    $('registered-card').innerHTML = `<h2>✅ Du bist angemeldet</h2>
      <p><b>${esc(me.name)}</b> mit <b>${esc(me.team)}</b></p>
      <p class="muted small">Änderungen nur über den Turnierleiter.</p>`;
  }
  $('form-card').hidden = !open || !!me;
  $('closed-card').hidden = open;
  if (open && !me) renderTeamList();

  // Teilnehmer
  $('player-count').textContent = `(${players.length})`;
  $('player-list').innerHTML = players.length
    ? players.map((p, i) => `<li><span>${i + 1}. ${esc(p.name)}</span><span class="pteam">${esc(p.team)}</span></li>`).join('')
    : '<li class="muted">Noch niemand angemeldet. Sei der Erste!</li>';

  // Spielplan
  const league = matches.filter((m) => m.stage === 'league');
  if (league.length) {
    $('now').hidden = false;
    $('now-body').innerHTML = renderNowNext(players, matches, settings, { nextCount: 4 });
    $('schedule').innerHTML = renderSchedule(players, matches, { stations: settings.stations });
  } else {
    $('now').hidden = true;
    const n = Math.max(players.length, 4);
    if (exampleCache.count !== n) exampleCache = { count: n, html: renderExampleSchedule(n) };
    $('schedule').innerHTML = `
      <div class="msg ok">Noch nicht ausgelost. Die Auslosung startet, sobald alle angemeldet sind.</div>
      <p class="muted">So könnte der Spielplan mit ${n} Spielern aussehen (nur ein Beispiel):</p>
      ${exampleCache.html}`;
  }

  // Tabelle
  $('standings').innerHTML = (league.length ? '' : '<p class="muted">Die Tabelle startet nach der Auslosung.</p>')
    + renderStandings(players, matches);

  // Finalrunde
  $('bracket').innerHTML = (phase === 'registration' || phase === 'league'
    ? `<p class="muted">Nach der Ligaphase spielen die besten ${KO_TEAMS} um den Titel.</p>` : '')
    + renderBracket(players, matches);

  // Ablauf
  $('format').innerHTML = renderFormat(players.length);

  if (firstLoad) {
    firstLoad = false;
    const fromHash = location.hash.slice(1);
    const valid = [...document.querySelectorAll('[data-panel]')].some((el) => el.dataset.panel === fromHash);
    const byPhase = { registration: 'anmelden', league: 'spielplan', knockout: 'finale', done: 'finale' }[phase];
    showTab(valid ? fromHash : byPhase);
  }
}

async function refresh() {
  try {
    state = await loadState();
    $('load-error').classList.add('hidden');
    render();
  } catch (err) {
    $('load-error').textContent = err.message;
    $('load-error').classList.remove('hidden');
  }
}

refresh();
setInterval(() => {
  if (document.visibilityState === 'visible') refresh();
}, POLL_MS);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refresh();
});
