// Öffentliche Supabase-Zugangsdaten. Der "publishable key" darf öffentlich sein:
// Die Datenbank erlaubt damit nur Lesen und die Anmeldung. Alles andere braucht das Admin-Passwort.
export const SUPABASE_URL = 'https://ppvuhnmryxigpsluylcm.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w8Yg3Ve9__aGF0a_lHrN7g_TvvNsM8C';

export const TOURNAMENT_NAME = 'FIFA-Weihnachtsturnier';

// Namen der Spielorte bei 2 Konsolen (bei 1 Konsole steht dort einfach "Konsole").
export const STATION_NAMES = ['Beamer', 'Fernseher'];

// Wie viele Spieler aus der Ligaphase in die Finalrunde kommen: 4 (Halbfinale) oder 8 (Viertelfinale).
export const KO_TEAMS = 8;

// 5-Minuten-Timer auf Beamer und Anpfiff-Knopf im Admin anzeigen.
export const SHOW_TIMER = false;
