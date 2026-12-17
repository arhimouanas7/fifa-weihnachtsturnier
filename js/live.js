// Beamer-/Fernseher-Ansicht: wer spielt jetzt, wer als Nächstes, Tabelle bzw. Finalrunde.
import { loadState } from './api.js';
import { PHASE_LABEL, renderNowNext, renderStandings, renderBracket, tickTimers } from './render.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 5000;

async function refresh() {
  try {
    const { settings, players, matches } = await loadState();
    $('load-error').classList.add('hidden');
    const ko = settings.phase === 'knockout' || settings.phase === 'done';
    $('status').textContent = `${PHASE_LABEL[settings.phase]} · ${players.length} Spieler`
      + (settings.stations === 2 ? ' · 2 Konsolen' : '');
    $('now').innerHTML = settings.phase === 'done'
      ? renderBracket(players, matches)
      : `<h2>Jetzt dran</h2>${renderNowNext(players, matches, settings, { big: true, nextCount: 5 })}`;
    $('side-title').textContent = ko ? 'Finalrunde' : 'Tabelle';
    $('side').innerHTML = ko && settings.phase !== 'done'
      ? renderBracket(players, matches)
      : renderStandings(players, matches);
    tickTimers();
  } catch (err) {
    $('load-error').textContent = err.message;
    $('load-error').classList.remove('hidden');
  }
}

refresh();
setInterval(refresh, POLL_MS);
setInterval(() => tickTimers(), 1000);
