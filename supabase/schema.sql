-- FIFA-Weihnachtsturnier: Datenbank-Schema für Supabase (Postgres).
-- Kann mehrfach ausgeführt werden: löscht und erstellt alle Turnier-Objekte neu.
-- ACHTUNG: Ausführen löscht alle Turnierdaten (Spieler, Spiele, Ergebnisse).
-- Das Admin-Passwort wird separat gesetzt (siehe supabase/README.md).

create extension if not exists pgcrypto with schema extensions;

drop schema if exists turnier_private cascade;
drop table if exists public.turnier_matches cascade;
drop table if exists public.turnier_players cascade;
drop table if exists public.turnier_settings cascade;

-- Privater Bereich: für die Website (anon) nicht erreichbar.
create schema turnier_private;
revoke all on schema turnier_private from public, anon, authenticated;

create table turnier_private.admin (
  id int primary key default 1 check (id = 1),
  pw_hash text not null
);

-- Öffentliche Tabellen: nur lesbar. Schreiben nur über die Funktionen unten.
create table public.turnier_settings (
  id int primary key default 1 check (id = 1),
  registration_open boolean not null default true,
  phase text not null default 'registration'
    check (phase in ('registration', 'league', 'knockout', 'done')),
  updated_at timestamptz not null default now()
);
insert into public.turnier_settings default values;

create table public.turnier_players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 30),
  team text not null check (char_length(btrim(team)) between 2 and 40),
  created_at timestamptz not null default now()
);
create unique index turnier_players_team_uq on public.turnier_players (lower(btrim(team)));
create unique index turnier_players_name_uq on public.turnier_players (lower(btrim(name)));

create table public.turnier_matches (
  id uuid primary key default gen_random_uuid(),
  stage text not null check (stage in ('league', 'sf', 'final')),
  round int not null check (round >= 1),
  slot int not null check (slot >= 1),
  home_id uuid references public.turnier_players (id) on delete cascade,
  away_id uuid references public.turnier_players (id) on delete cascade,
  home_goals int check (home_goals between 0 and 99),
  away_goals int check (away_goals between 0 and 99),
  winner_id uuid references public.turnier_players (id) on delete set null,
  decided_by text check (decided_by in ('regular', 'penalties')),
  unique (stage, round, slot)
);

alter table public.turnier_settings enable row level security;
alter table public.turnier_players enable row level security;
alter table public.turnier_matches enable row level security;

create policy "lesen" on public.turnier_settings for select to anon, authenticated using (true);
create policy "lesen" on public.turnier_players for select to anon, authenticated using (true);
create policy "lesen" on public.turnier_matches for select to anon, authenticated using (true);

revoke all on public.turnier_settings, public.turnier_players, public.turnier_matches from anon, authenticated;
grant select on public.turnier_settings, public.turnier_players, public.turnier_matches to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen
-- ---------------------------------------------------------------------------

create or replace function turnier_private.check_admin(p_pw text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_pw is null or not exists (
    select 1 from turnier_private.admin where pw_hash = crypt(p_pw, pw_hash)
  ) then
    perform pg_sleep(1); -- bremst Passwort-Raten
    raise exception 'WRONG_PASSWORD';
  end if;
end;
$$;

create or replace function turnier_private.phase()
returns text
language sql
security definer
set search_path = public
as $$ select phase from public.turnier_settings where id = 1 $$;

create or replace function turnier_private.set_phase(p_phase text)
returns void
language sql
security definer
set search_path = public
as $$ update public.turnier_settings set phase = p_phase, updated_at = now() where id = 1 $$;

create or replace function turnier_private.clean(p text)
returns text
language sql
immutable
as $$ select regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g') $$;

create or replace function turnier_private.insert_player(p_name text, p_team text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := turnier_private.clean(p_name);
  v_team text := turnier_private.clean(p_team);
  v_id uuid;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 30 then
    raise exception 'NAME_INVALID';
  end if;
  if char_length(v_team) < 2 or char_length(v_team) > 40 then
    raise exception 'TEAM_INVALID';
  end if;
  if exists (select 1 from turnier_players where lower(btrim(name)) = lower(v_name)) then
    raise exception 'NAME_TAKEN';
  end if;
  if exists (select 1 from turnier_players where lower(btrim(team)) = lower(v_team)) then
    raise exception 'TEAM_TAKEN';
  end if;
  begin
    insert into turnier_players (name, team) values (v_name, v_team) returning id into v_id;
  exception when unique_violation then
    -- Zwei Anmeldungen gleichzeitig: die zweite verliert.
    raise exception 'TEAM_TAKEN';
  end;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Öffentlich: Anmeldung
-- ---------------------------------------------------------------------------

create or replace function public.turnier_register(p_name text, p_team text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (select registration_open from turnier_settings where id = 1)
     or turnier_private.phase() <> 'registration' then
    raise exception 'REGISTRATION_CLOSED';
  end if;
  if (select count(*) from turnier_players) >= 40 then
    raise exception 'FULL';
  end if;
  return turnier_private.insert_player(p_name, p_team);
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: alle Funktionen prüfen zuerst das Passwort.
-- ---------------------------------------------------------------------------

create or replace function public.turnier_admin_login(p_pw text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  return true;
end;
$$;

create or replace function public.turnier_admin_set_registration(p_pw text, p_open boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  update turnier_settings set registration_open = p_open, updated_at = now() where id = 1;
end;
$$;

create or replace function public.turnier_admin_add_player(p_pw text, p_name text, p_team text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'registration' then
    raise exception 'ALREADY_DRAWN';
  end if;
  return turnier_private.insert_player(p_name, p_team);
end;
$$;

create or replace function public.turnier_admin_update_player(p_pw text, p_id uuid, p_name text, p_team text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := turnier_private.clean(p_name);
  v_team text := turnier_private.clean(p_team);
begin
  perform turnier_private.check_admin(p_pw);
  if char_length(v_name) < 2 or char_length(v_name) > 30 then
    raise exception 'NAME_INVALID';
  end if;
  if char_length(v_team) < 2 or char_length(v_team) > 40 then
    raise exception 'TEAM_INVALID';
  end if;
  if exists (select 1 from turnier_players where id <> p_id and lower(btrim(name)) = lower(v_name)) then
    raise exception 'NAME_TAKEN';
  end if;
  if exists (select 1 from turnier_players where id <> p_id and lower(btrim(team)) = lower(v_team)) then
    raise exception 'TEAM_TAKEN';
  end if;
  update turnier_players set name = v_name, team = v_team where id = p_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;

create or replace function public.turnier_admin_delete_player(p_pw text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'registration' then
    raise exception 'ALREADY_DRAWN';
  end if;
  delete from turnier_players where id = p_id;
end;
$$;

-- Speichert den im Browser ausgelosten Spielplan und prüft ihn streng.
-- p_matches: [{"round":1,"slot":1,"home":"<uuid>","away":"<uuid>"}, ...]
create or replace function public.turnier_admin_save_draw(p_pw text, p_matches jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_players int;
  v_games int;
  v_bad int;
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'registration' then
    raise exception 'ALREADY_DRAWN';
  end if;
  if (select registration_open from turnier_settings where id = 1) then
    raise exception 'REGISTRATION_OPEN';
  end if;
  select count(*) into v_players from turnier_players;
  if v_players < 4 then
    raise exception 'TOO_FEW_PLAYERS';
  end if;
  v_games := case when v_players % 2 = 0 then 3 else 4 end;

  delete from turnier_matches where true;
  insert into turnier_matches (stage, round, slot, home_id, away_id)
  select 'league', (m ->> 'round')::int, (m ->> 'slot')::int,
         (m ->> 'home')::uuid, (m ->> 'away')::uuid
  from jsonb_array_elements(p_matches) m;

  -- Prüfung 1: kein Spiel gegen sich selbst, keine doppelte Begegnung.
  select count(*) into v_bad from (
    select least(home_id, away_id) a, greatest(home_id, away_id) b, count(*) c
    from turnier_matches group by 1, 2
  ) x where x.c > 1 or x.a = x.b or x.a is null;
  if v_bad > 0 then
    raise exception 'DRAW_INVALID';
  end if;

  -- Prüfung 2: jeder Spieler hat genau v_games Spiele.
  select count(*) into v_bad from turnier_players p
  where (select count(*) from turnier_matches m where p.id in (m.home_id, m.away_id)) <> v_games;
  if v_bad > 0 then
    raise exception 'DRAW_INVALID';
  end if;

  -- Prüfung 3: niemand spielt zweimal am selben Spieltag.
  select count(*) into v_bad from (
    select round, pid, count(*) c from (
      select round, home_id pid from turnier_matches
      union all
      select round, away_id from turnier_matches
    ) s group by 1, 2
  ) x where x.c > 1;
  if v_bad > 0 then
    raise exception 'DRAW_INVALID';
  end if;

  perform turnier_private.set_phase('league');
end;
$$;

-- Macht die Auslosung rückgängig (nur solange noch kein Ergebnis eingetragen ist).
create or replace function public.turnier_admin_reset_draw(p_pw text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'league' then
    raise exception 'WRONG_PHASE';
  end if;
  if exists (select 1 from turnier_matches where home_goals is not null) then
    raise exception 'HAS_RESULTS';
  end if;
  delete from turnier_matches where true;
  perform turnier_private.set_phase('registration');
end;
$$;

-- Ergebnis eintragen oder löschen (p_home/p_away = null löscht).
-- K.-o.-Spiele: bei Unentschieden muss p_winner (Elfmeter-Sieger) gesetzt sein.
create or replace function public.turnier_admin_set_result(
  p_pw text, p_match uuid, p_home int, p_away int, p_winner uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m turnier_matches%rowtype;
  v_winner uuid;
  v_decided text;
  v_phase text := turnier_private.phase();
begin
  perform turnier_private.check_admin(p_pw);
  select * into m from turnier_matches where id = p_match;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if (p_home is null) <> (p_away is null) then
    raise exception 'RESULT_INVALID';
  end if;

  if m.stage = 'league' then
    if v_phase <> 'league' then
      raise exception 'LEAGUE_LOCKED';
    end if;
    update turnier_matches set home_goals = p_home, away_goals = p_away where id = p_match;
    return;
  end if;

  -- K.-o.-Spiel
  if v_phase not in ('knockout', 'done') then
    raise exception 'WRONG_PHASE';
  end if;
  if m.home_id is null or m.away_id is null then
    raise exception 'NOT_READY';
  end if;
  if m.stage = 'sf' and exists (
    select 1 from turnier_matches where stage = 'final' and home_goals is not null
  ) then
    raise exception 'FINAL_PLAYED';
  end if;

  if p_home is null then
    v_winner := null; v_decided := null;
  elsif p_home > p_away then
    v_winner := m.home_id; v_decided := 'regular';
  elsif p_away > p_home then
    v_winner := m.away_id; v_decided := 'regular';
  else
    if p_winner is null or p_winner not in (m.home_id, m.away_id) then
      raise exception 'NEED_PENALTY_WINNER';
    end if;
    v_winner := p_winner; v_decided := 'penalties';
  end if;

  update turnier_matches
     set home_goals = p_home, away_goals = p_away, winner_id = v_winner, decided_by = v_decided
   where id = p_match;

  if m.stage = 'sf' then
    -- Halbfinal-Sieger rückt ins Finale (Slot 1 = Heim, Slot 2 = Gast).
    if m.slot = 1 then
      update turnier_matches set home_id = v_winner where stage = 'final';
    else
      update turnier_matches set away_id = v_winner where stage = 'final';
    end if;
  else
    perform turnier_private.set_phase(case when v_winner is null then 'knockout' else 'done' end);
  end if;
end;
$$;

-- Startet das Halbfinale: 1. gegen 4., 2. gegen 3. (Reihenfolge berechnet die Website).
create or replace function public.turnier_admin_start_knockout(p_pw text, p_seeds uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'league' then
    raise exception 'WRONG_PHASE';
  end if;
  if exists (select 1 from turnier_matches where stage = 'league' and home_goals is null) then
    raise exception 'LEAGUE_UNFINISHED';
  end if;
  if array_length(p_seeds, 1) <> 4
     or (select count(distinct s) from unnest(p_seeds) s) <> 4
     or (select count(*) from turnier_players where id = any (p_seeds)) <> 4 then
    raise exception 'SEEDS_INVALID';
  end if;
  insert into turnier_matches (stage, round, slot, home_id, away_id) values
    ('sf', 1, 1, p_seeds[1], p_seeds[4]),
    ('sf', 1, 2, p_seeds[2], p_seeds[3]),
    ('final', 1, 1, null, null);
  perform turnier_private.set_phase('knockout');
end;
$$;

-- Löscht Halbfinale und Finale (z. B. nach korrigiertem Liga-Ergebnis).
create or replace function public.turnier_admin_reset_knockout(p_pw text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() not in ('knockout', 'done') then
    raise exception 'WRONG_PHASE';
  end if;
  delete from turnier_matches where stage in ('sf', 'final');
  perform turnier_private.set_phase('league');
end;
$$;

-- Nur Website-Funktionen sind von außen aufrufbar.
revoke all on all functions in schema turnier_private from public, anon, authenticated;
revoke execute on function
  public.turnier_register(text, text),
  public.turnier_admin_login(text),
  public.turnier_admin_set_registration(text, boolean),
  public.turnier_admin_add_player(text, text, text),
  public.turnier_admin_update_player(text, uuid, text, text),
  public.turnier_admin_delete_player(text, uuid),
  public.turnier_admin_save_draw(text, jsonb),
  public.turnier_admin_reset_draw(text),
  public.turnier_admin_set_result(text, uuid, int, int, uuid),
  public.turnier_admin_start_knockout(text, uuid[]),
  public.turnier_admin_reset_knockout(text)
from public;
grant execute on function
  public.turnier_register(text, text),
  public.turnier_admin_login(text),
  public.turnier_admin_set_registration(text, boolean),
  public.turnier_admin_add_player(text, text, text),
  public.turnier_admin_update_player(text, uuid, text, text),
  public.turnier_admin_delete_player(text, uuid),
  public.turnier_admin_save_draw(text, jsonb),
  public.turnier_admin_reset_draw(text),
  public.turnier_admin_set_result(text, uuid, int, int, uuid),
  public.turnier_admin_start_knockout(text, uuid[]),
  public.turnier_admin_reset_knockout(text)
to anon, authenticated;

notify pgrst, 'reload schema';
