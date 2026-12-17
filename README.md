# FIFA-Weihnachtsturnier

Kleine Web-App für das FIFA-Weihnachtsturnier (Ligaphase mit gemeinsamer Tabelle, danach Halbfinale und Finale).

- **Spielerseite:** `index.html`: Anmeldung (Name + Mannschaft), Spielplan, Tabelle, Finalrunde, Ablauf
- **Adminbereich:** `admin.html`: Passwortschutz, Link/QR-Code, Spieler verwalten, Anmeldung schließen, Auslosung, Ergebnisse, Finalrunde

## Regeln

- Gerade Spielerzahl: jeder 3 Spiele an 3 Spieltagen
- Ungerade Spielerzahl: jeder 4 Spiele an 5 Spieltagen, jeder pausiert genau einmal
- Keine Begegnung doppelt, Gegner werden zufällig ausgelost
- Sieg 3, Unentschieden 1, Niederlage 0
- Bei Punktgleichheit: Tordifferenz, mehr Tore, direkter Vergleich, Los
- Halbfinale 1. gegen 4. und 2. gegen 3., bei Remis Elfmeterschießen, dann Finale

## Technik

- Statische Seiten (HTML/CSS/JavaScript, keine Build-Schritte), gehostet auf GitHub Pages
- Daten in Supabase (Gratis-Tarif). Schema: `supabase/schema.sql`
- Die Website liest nur und meldet Spieler an. Alle Admin-Aktionen laufen über Datenbankfunktionen, die das Admin-Passwort prüfen
- QR-Code: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), lokal in `js/vendor/`

## Tests

```bash
npm test
```

Prüft Auslosung (4 bis 30 Spieler) und Tabellenberechnung.

## Admin-Passwort ändern

Im Supabase-Dashboard unter SQL Editor ausführen (Passwort ersetzen):

```sql
update turnier_private.admin set pw_hash = extensions.crypt('NEUES-PASSWORT', extensions.gen_salt('bf')) where id = 1;
```
