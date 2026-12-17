-- Migration 2: Spielreihenfolge für den Turniertag.
-- Konsolen-Anzahl (1 oder 2), Spieldauer, Anpfiff-Zeit pro Spiel.
-- Ändert keine bestehenden Spieler oder Spiele.

alter table public.turnier_settings
  add column if not exists stations int not null default 1 check (stations between 1 and 2),
  add column if not exists match_minutes int not null default 5 check (match_minutes between 1 and 30);

alter table public.turnier_matches
  add column if not exists started_at timestamptz;

create or replace function public.turnier_admin_set_stations(p_pw text, p_stations int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  if p_stations not in (1, 2) then
    raise exception 'STATIONS_INVALID';
  end if;
  update turnier_settings set stations = p_stations, updated_at = now() where id = 1;
end;
$$;

-- Anpfiff (Timer starten) oder Timer zurücksetzen.
create or replace function public.turnier_admin_start_match(p_pw text, p_match uuid, p_start boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform turnier_private.check_admin(p_pw);
  update turnier_matches
     set started_at = case when p_start then now() else null end
   where id = p_match;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;

revoke execute on function
  public.turnier_admin_set_stations(text, int),
  public.turnier_admin_start_match(text, uuid, boolean)
from public;
grant execute on function
  public.turnier_admin_set_stations(text, int),
  public.turnier_admin_start_match(text, uuid, boolean)
to anon, authenticated;

notify pgrst, 'reload schema';
