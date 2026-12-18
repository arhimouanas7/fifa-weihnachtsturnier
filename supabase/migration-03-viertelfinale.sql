-- Migration 3: Finalrunde mit 8 Teams (Viertelfinale, Halbfinale, Finale).
-- Ändert keine Spieler, Liga-Spiele oder Ergebnisse.
-- Viertelfinale: VF1 1.-8., VF2 4.-5., VF3 2.-7., VF4 3.-6.
-- Halbfinale:    HF1 = Sieger VF1 gegen Sieger VF2, HF2 = Sieger VF3 gegen Sieger VF4.

alter table public.turnier_matches drop constraint if exists turnier_matches_stage_check;
alter table public.turnier_matches
  add constraint turnier_matches_stage_check check (stage in ('league', 'qf', 'sf', 'final'));

-- Startet die Finalrunde. p_seeds: Tabellenplätze 1..4 (nur Halbfinale) oder 1..8 (mit Viertelfinale).
create or replace function public.turnier_admin_start_knockout(p_pw text, p_seeds uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n int := coalesce(array_length(p_seeds, 1), 0);
begin
  perform turnier_private.check_admin(p_pw);
  if turnier_private.phase() <> 'league' then
    raise exception 'WRONG_PHASE';
  end if;
  if exists (select 1 from turnier_matches where stage = 'league' and home_goals is null) then
    raise exception 'LEAGUE_UNFINISHED';
  end if;
  if n not in (4, 8)
     or (select count(distinct s) from unnest(p_seeds) s) <> n
     or (select count(*) from turnier_players where id = any (p_seeds)) <> n then
    raise exception 'SEEDS_INVALID';
  end if;

  if n = 8 then
    insert into turnier_matches (stage, round, slot, home_id, away_id) values
      ('qf', 1, 1, p_seeds[1], p_seeds[8]),
      ('qf', 1, 2, p_seeds[4], p_seeds[5]),
      ('qf', 1, 3, p_seeds[2], p_seeds[7]),
      ('qf', 1, 4, p_seeds[3], p_seeds[6]),
      ('sf', 1, 1, null, null),
      ('sf', 1, 2, null, null);
  else
    insert into turnier_matches (stage, round, slot, home_id, away_id) values
      ('sf', 1, 1, p_seeds[1], p_seeds[4]),
      ('sf', 1, 2, p_seeds[2], p_seeds[3]);
  end if;
  insert into turnier_matches (stage, round, slot, home_id, away_id) values ('final', 1, 1, null, null);
  perform turnier_private.set_phase('knockout');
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
  v_sf_slot int;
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
  -- Ein Spiel ist gesperrt, sobald das Folgespiel schon ein Ergebnis hat.
  if m.stage = 'qf' then
    v_sf_slot := case when m.slot <= 2 then 1 else 2 end;
    if exists (select 1 from turnier_matches where stage = 'sf' and slot = v_sf_slot and home_goals is not null) then
      raise exception 'NEXT_PLAYED';
    end if;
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

  if m.stage = 'qf' then
    -- VF1 -> HF1 Heim, VF2 -> HF1 Gast, VF3 -> HF2 Heim, VF4 -> HF2 Gast
    if m.slot % 2 = 1 then
      update turnier_matches set home_id = v_winner where stage = 'sf' and slot = v_sf_slot;
    else
      update turnier_matches set away_id = v_winner where stage = 'sf' and slot = v_sf_slot;
    end if;
  elsif m.stage = 'sf' then
    -- Halbfinal-Sieger rückt ins Finale (HF1 = Heim, HF2 = Gast).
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

-- Löscht die komplette Finalrunde (z. B. nach korrigiertem Liga-Ergebnis).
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
  delete from turnier_matches where stage in ('qf', 'sf', 'final');
  perform turnier_private.set_phase('league');
end;
$$;

notify pgrst, 'reload schema';
