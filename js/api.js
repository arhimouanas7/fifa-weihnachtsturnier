import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const MESSAGES = {
  REGISTRATION_CLOSED: 'Die Anmeldung ist geschlossen.',
  FULL: 'Das Turnier ist voll.',
  NAME_INVALID: 'Bitte gib einen Namen mit 2 bis 30 Zeichen ein.',
  TEAM_INVALID: 'Bitte wähle eine Mannschaft.',
  NAME_TAKEN: 'Dieser Name ist schon angemeldet. Nimm z. B. noch den Anfangsbuchstaben deines Nachnamens dazu.',
  TEAM_TAKEN: 'Diese Mannschaft ist leider schon vergeben. Bitte wähle eine andere.',
  WRONG_PASSWORD: 'Falsches Passwort.',
  ALREADY_DRAWN: 'Geht nicht mehr: Die Auslosung ist schon passiert.',
  REGISTRATION_OPEN: 'Bitte zuerst die Anmeldung schließen.',
  TOO_FEW_PLAYERS: 'Es braucht mindestens 4 Spieler.',
  DRAW_INVALID: 'Die Auslosung war fehlerhaft. Bitte noch einmal auslosen.',
  WRONG_PHASE: 'Das geht in der aktuellen Turnierphase nicht.',
  HAS_RESULTS: 'Es sind schon Ergebnisse eingetragen. Neu auslosen geht nicht mehr.',
  RESULT_INVALID: 'Bitte beide Tore eintragen.',
  LEAGUE_LOCKED: 'Die Ligaphase ist abgeschlossen. Erst die K.-o.-Runde zurücksetzen, dann korrigieren.',
  NOT_READY: 'Die Gegner für dieses Spiel stehen noch nicht fest.',
  NEXT_PLAYED: 'Das Halbfinale dazu ist schon eingetragen. Erst dieses Ergebnis löschen.',
  FINAL_PLAYED: 'Das Finale ist schon eingetragen. Erst das Finalergebnis löschen.',
  NEED_PENALTY_WINNER: 'Unentschieden: Bitte wählen, wer das Elfmeterschießen gewonnen hat.',
  LEAGUE_UNFINISHED: 'Es fehlen noch Ergebnisse in der Ligaphase.',
  SEEDS_INVALID: 'Die Teilnehmer der Finalrunde konnten nicht ermittelt werden.',
  NOT_FOUND: 'Nicht gefunden. Bitte Seite neu laden.',
};

export class ApiError extends Error {}

function headers() {
  return {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json',
  };
}

async function handle(res) {
  if (res.ok) {
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  let code = '';
  try {
    code = (await res.json()).message || '';
  } catch {
    /* ignorieren */
  }
  throw new ApiError(MESSAGES[code] || 'Etwas ist schiefgelaufen. Bitte noch einmal versuchen.');
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers: headers(), cache: 'no-store' });
  } catch {
    throw new ApiError('Keine Verbindung. Bitte Internet prüfen und erneut versuchen.');
  }
  return handle(res);
}

export const rpc = (fn, args) => request(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });

/** Lädt den kompletten Turnierstand. */
export async function loadState() {
  const [settings, players, matches] = await Promise.all([
    request('turnier_settings?select=*&id=eq.1'),
    request('turnier_players?select=id,name,team,created_at&order=created_at.asc'),
    request('turnier_matches?select=*&order=stage.asc,round.asc,slot.asc'),
  ]);
  return { settings: settings[0], players, matches };
}
