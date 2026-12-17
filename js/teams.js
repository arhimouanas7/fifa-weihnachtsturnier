// Teamauswahl (EA SPORTS FC). Nur Namen, keine Logos.
// Fehlt ein Team, kann es im Anmeldeformular frei eingetippt werden.

export const LEAGUES = [
  {
    league: 'Bundesliga',
    teams: [
      'FC Bayern München', 'Borussia Dortmund', 'Bayer 04 Leverkusen', 'RB Leipzig',
      'Eintracht Frankfurt', 'VfB Stuttgart', 'SC Freiburg', 'VfL Wolfsburg',
      'Borussia Mönchengladbach', '1. FSV Mainz 05', 'TSG Hoffenheim', 'SV Werder Bremen',
      'FC Augsburg', '1. FC Union Berlin', '1. FC Heidenheim', 'FC St. Pauli',
      'Hamburger SV', '1. FC Köln',
    ],
  },
  {
    league: '2. Bundesliga',
    teams: [
      'FC Schalke 04', 'Hertha BSC', 'Hannover 96', '1. FC Kaiserslautern',
      'Fortuna Düsseldorf', '1. FC Nürnberg', 'Karlsruher SC', 'SC Paderborn 07',
      'SV Darmstadt 98', 'VfL Bochum', 'Holstein Kiel', 'Eintracht Braunschweig',
      'SV Elversberg', 'SpVgg Greuther Fürth', '1. FC Magdeburg', 'Arminia Bielefeld',
      'Dynamo Dresden', 'Preußen Münster',
    ],
  },
  {
    league: '3. Liga',
    teams: [
      'TSV 1860 München', '1. FC Saarbrücken', 'Hansa Rostock', 'MSV Duisburg',
      'Alemannia Aachen', 'Energie Cottbus', 'Rot-Weiss Essen', 'VfL Osnabrück',
      'SV Waldhof Mannheim', 'Erzgebirge Aue', 'Viktoria Köln', 'SSV Ulm 1846',
      'Jahn Regensburg', 'SV Wehen Wiesbaden', 'FC Ingolstadt 04', 'SC Verl',
      'TSV Havelse', '1. FC Schweinfurt 05',
    ],
  },
  {
    league: 'Premier League',
    teams: [
      'Arsenal', 'Aston Villa', 'AFC Bournemouth', 'Brentford', 'Brighton & Hove Albion',
      'Burnley', 'Chelsea', 'Crystal Palace', 'Everton', 'Fulham', 'Leeds United',
      'Liverpool', 'Manchester City', 'Manchester United', 'Newcastle United',
      'Nottingham Forest', 'Sunderland', 'Tottenham Hotspur', 'West Ham United',
      'Wolverhampton Wanderers',
    ],
  },
  {
    league: 'EFL Championship',
    teams: [
      'Leicester City', 'Ipswich Town', 'Southampton', 'Birmingham City', 'Blackburn Rovers',
      'Bristol City', 'Charlton Athletic', 'Coventry City', 'Derby County', 'Hull City',
      'Middlesbrough', 'Millwall', 'Norwich City', 'Oxford United', 'Portsmouth',
      'Preston North End', 'Queens Park Rangers', 'Sheffield United', 'Sheffield Wednesday',
      'Stoke City', 'Swansea City', 'Watford', 'West Bromwich Albion', 'Wrexham',
    ],
  },
  {
    league: 'LALIGA',
    teams: [
      'Real Madrid', 'FC Barcelona', 'Atlético de Madrid', 'Athletic Club', 'Real Sociedad',
      'Villarreal CF', 'Real Betis', 'Sevilla FC', 'Valencia CF', 'Girona FC', 'RC Celta',
      'CA Osasuna', 'RCD Mallorca', 'Rayo Vallecano', 'Getafe CF', 'Deportivo Alavés',
      'RCD Espanyol', 'Elche CF', 'Levante UD', 'Real Oviedo', 'UD Las Palmas',
      'CD Leganés', 'Real Valladolid',
    ],
  },
  {
    league: 'Serie A',
    teams: [
      'Inter', 'AC Milan', 'Juventus', 'SSC Napoli', 'AS Roma', 'Lazio', 'Atalanta',
      'Fiorentina', 'Bologna', 'Torino', 'Udinese', 'Genoa', 'Como', 'Cagliari', 'Lecce',
      'Parma', 'Hellas Verona', 'Sassuolo', 'Cremonese', 'Pisa', 'Empoli', 'Venezia',
      'Monza',
    ],
  },
  {
    league: 'Ligue 1',
    teams: [
      'Paris Saint-Germain', 'Olympique de Marseille', 'AS Monaco', 'LOSC Lille', 'OGC Nice',
      'Olympique Lyonnais', 'RC Lens', 'Stade Rennais', 'RC Strasbourg', 'Stade Brestois',
      'FC Nantes', 'Toulouse FC', 'AJ Auxerre', 'Angers SCO', 'Le Havre AC', 'FC Lorient',
      'Paris FC', 'FC Metz', 'AS Saint-Étienne', 'Stade de Reims', 'Montpellier HSC',
    ],
  },
  {
    league: 'Eredivisie',
    teams: [
      'Ajax', 'PSV', 'Feyenoord', 'AZ Alkmaar', 'FC Twente', 'FC Utrecht', 'Sparta Rotterdam',
      'NEC Nijmegen', 'Go Ahead Eagles', 'sc Heerenveen', 'FC Groningen', 'Fortuna Sittard',
      'PEC Zwolle', 'Heracles Almelo', 'NAC Breda', 'Telstar', 'FC Volendam', 'Excelsior',
    ],
  },
  {
    league: 'Liga Portugal',
    teams: [
      'SL Benfica', 'FC Porto', 'Sporting CP', 'SC Braga', 'Vitória SC', 'Gil Vicente',
      'Moreirense', 'FC Famalicão', 'Rio Ave', 'Casa Pia', 'Estoril Praia', 'FC Arouca',
    ],
  },
  {
    league: 'Weitere Europa',
    teams: [
      'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'İstanbul Başakşehir',
      'Club Brugge', 'RSC Anderlecht', 'KRC Genk', 'Union Saint-Gilloise', 'Royal Antwerp FC',
      'KAA Gent', 'Standard Liège', 'Celtic', 'Rangers', 'Aberdeen', 'Heart of Midlothian',
      'Hibernian', 'FC Red Bull Salzburg', 'SK Rapid Wien', 'SK Sturm Graz', 'LASK',
      'FK Austria Wien', 'BSC Young Boys', 'FC Basel 1893', 'FC Zürich', 'Servette FC',
      'FC Lugano', 'Olympiacos', 'Panathinaikos', 'PAOK', 'AEK Athen', 'FC Kopenhagen',
      'FC Midtjylland', 'Brøndby IF', 'Bodø/Glimt', 'Rosenborg BK', 'Malmö FF', 'AIK',
      'Shakhtar Donetsk', 'Dynamo Kyiv', 'Legia Warschau', 'Lech Posen', 'Sparta Prag',
      'Slavia Prag', 'Dinamo Zagreb', 'Ferencváros',
    ],
  },
  {
    league: 'Saudi Pro League',
    teams: [
      'Al Hilal', 'Al Nassr', 'Al Ittihad', 'Al Ahli', 'Al Qadsiah', 'Al Ettifaq', 'Al Shabab',
      'Al Taawoun',
    ],
  },
  {
    league: 'MLS',
    teams: [
      'Inter Miami CF', 'LA Galaxy', 'Los Angeles FC', 'Seattle Sounders FC', 'Atlanta United',
      'New York City FC', 'New York Red Bulls', 'Columbus Crew', 'FC Cincinnati',
      'Orlando City', 'Philadelphia Union', 'Toronto FC', 'Vancouver Whitecaps', 'San Diego FC',
    ],
  },
  {
    league: 'Südamerika',
    teams: [
      'Boca Juniors', 'River Plate', 'Racing Club', 'Independiente', 'San Lorenzo',
      'Estudiantes', 'Vélez Sarsfield', 'Flamengo', 'Palmeiras', 'Corinthians',
      'São Paulo FC', 'Santos FC',
    ],
  },
  {
    league: 'Nationalmannschaften',
    teams: [
      'Deutschland', 'England', 'Frankreich', 'Spanien', 'Italien', 'Portugal', 'Niederlande',
      'Belgien', 'Kroatien', 'Dänemark', 'Schweiz', 'Österreich', 'Polen', 'Schweden',
      'Norwegen', 'Schottland', 'Wales', 'Irland', 'Nordirland', 'Tschechien', 'Ungarn',
      'Rumänien', 'Ukraine', 'Türkei', 'Serbien', 'Griechenland', 'Island', 'Finnland',
      'Argentinien', 'Brasilien', 'Uruguay', 'Kolumbien', 'Chile', 'Mexiko', 'USA', 'Kanada',
      'Marokko', 'Senegal', 'Nigeria', 'Ghana', 'Elfenbeinküste', 'Ägypten', 'Japan',
      'Südkorea', 'Australien', 'Neuseeland', 'Saudi-Arabien',
    ],
  },
];

export const ALL_TEAMS = LEAGUES.flatMap((l) => l.teams.map((team) => ({ team, league: l.league })));
