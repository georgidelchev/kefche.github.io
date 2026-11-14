-- Mini Crossword, the game (Phase 13 step 24, SPEC §20.7 #68, Q5): a daily
-- 5 × 5 crossword in English and Bulgarian, with a practice bank.
--
-- - The puzzles live in the game's banks (packages/games/crossword/content),
--   so the server keeps only which one each day has: d001 to d100 in each
--   language (private.crossword_puzzles), and a schedule
--   (public.daily_crosswords), which anyone reads from its day on. This
--   schedules d001 to d090, from 2026-11-15 to 2027-02-12 (TODO #7: more
--   before then); d091 to d100 are spares for an admin to swap in
--   (staff_set_crossword).
-- - The streak is Word of the Day's (daily_streaks, daily_streak), for the
--   game "crossword": its spread counts the wins by time, under 1, 2, 3, 5
--   and 10 minutes, and longer. finish_daily_crossword records today's game
--   once: solved, or given up by revealing it.
-- - The puzzle reaches the browser at the start, as in every such game, so
--   there's no board.

create table private.crossword_puzzles (
  locale public.locale_code not null,
  puzzle text not null check (puzzle ~ '^d[0-9]{3}$'),
  primary key (locale, puzzle)
);

create table public.daily_crosswords (
  locale public.locale_code not null,
  day date not null,
  puzzle text not null,
  primary key (locale, day),
  foreign key (locale, puzzle) references private.crossword_puzzles (locale, puzzle)
);
alter table public.daily_crosswords enable row level security;
create policy "today's and past crosswords are public" on public.daily_crosswords
  for select to anon, authenticated
  using (day <= (now() at time zone 'utc')::date);
revoke all on public.daily_crosswords from anon, authenticated;
grant select on public.daily_crosswords to anon, authenticated;

insert into private.crossword_puzzles (locale, puzzle)
select l::public.locale_code, 'd' || lpad(n::text, 3, '0')
from unnest(array['en', 'bg']) l, generate_series(1, 100) n;

insert into public.daily_crosswords (locale, day, puzzle)
select l::public.locale_code, date '2026-11-15' + (n - 1), 'd' || lpad(n::text, 3, '0')
from unnest(array['en', 'bg']) l, generate_series(1, 90) n
on conflict (locale, day) do nothing;

-- Today's crossword in a language (UTC), or null.
create function public.crossword_of_the_day(p_locale text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object('day', c.day, 'puzzle', c.puzzle)
  from public.daily_crosswords c
  where c.locale::text = p_locale and c.day = (now() at time zone 'utc')::date;
$$;

-- Records the signed-in player's crossword for today (UTC) in a language:
-- the puzzle (today's), the time it took and whether it was solved. Only
-- the first game of a day counts; a second returns the streak unchanged.
-- Returns the streak. Errors: not_signed_in, no_puzzle, wrong_puzzle,
-- invalid_time.
create function public.finish_daily_crossword(
  p_locale text,
  p_puzzle text,
  p_ms integer,
  p_solved boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_puzzle text;
  v_won boolean := coalesce(p_solved, false);
  v_slot integer;
  v_carried boolean;
  v_row public.daily_streaks;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = 'insufficient_privilege';
  end if;
  select c.puzzle into v_puzzle from public.daily_crosswords c
  where c.locale::text = p_locale and c.day = v_today;
  if v_puzzle is null then
    raise exception 'no_puzzle' using errcode = 'no_data_found';
  end if;
  if p_puzzle is distinct from v_puzzle then
    raise exception 'wrong_puzzle' using errcode = 'invalid_parameter_value';
  end if;
  if p_ms is null or p_ms < 0 or p_ms > 86400000 then
    raise exception 'invalid_time' using errcode = 'invalid_parameter_value';
  end if;
  v_slot := case
    when p_ms < 60000 then 1
    when p_ms < 120000 then 2
    when p_ms < 180000 then 3
    when p_ms < 300000 then 4
    when p_ms < 600000 then 5
    else 6 end;

  insert into public.daily_streaks (user_id, game_id, locale)
  values (v_user, 'crossword', p_locale::public.locale_code)
  on conflict (user_id, game_id, locale) do nothing;
  select * into v_row from public.daily_streaks s
  where s.user_id = v_user and s.game_id = 'crossword' and s.locale::text = p_locale
  for update;
  if v_row.last_day is not distinct from v_today then
    return private.daily_streak_json(v_row);
  end if;

  v_carried := v_row.last_won = v_today - 1;
  update public.daily_streaks s set
    played = s.played + 1,
    won = s.won + case when v_won then 1 else 0 end,
    spread = case when v_won
      then s.spread[1:v_slot - 1] || (s.spread[v_slot] + 1) || s.spread[v_slot + 1:6]
      else s.spread end,
    current = case when not v_won then 0 when v_carried then s.current + 1 else 1 end,
    best = greatest(s.best, case when not v_won then 0 when v_carried then s.current + 1 else 1 end),
    last_day = v_today,
    last_won = case when v_won then v_today else s.last_won end
  where s.user_id = v_user and s.game_id = 'crossword' and s.locale::text = p_locale
  returning * into v_row;
  return private.daily_streak_json(v_row);
end;
$$;

-- The crosswords from today (UTC) for the next 30 days, in one language or
-- all, and the spare puzzles of each language (never scheduled from today
-- on). Error: admin_only.
create function public.staff_crosswords(p_locale text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
begin
  perform private.require_admin();
  return jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('locale', c.locale, 'day', c.day, 'puzzle', c.puzzle)
                       order by c.day, c.locale)
      from public.daily_crosswords c
      where c.day between v_today and v_today + 30
        and (p_locale is null or c.locale::text = p_locale)
    ), '[]'::jsonb),
    'spares', coalesce((
      select jsonb_agg(jsonb_build_object('locale', p.locale, 'puzzle', p.puzzle)
                       order by p.locale, p.puzzle)
      from private.crossword_puzzles p
      where (p_locale is null or p.locale::text = p_locale)
        and not exists (
          select 1 from public.daily_crosswords c
          where c.locale = p.locale and c.puzzle = p.puzzle and c.day >= v_today)
    ), '[]'::jsonb)
  );
end;
$$;

-- Gives a coming day (today or later, UTC) another of the language's daily
-- puzzles. Errors: admin_only, invalid_crossword.
create function public.staff_set_crossword(p_locale text, p_day date, p_puzzle text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_day is null or p_day < (now() at time zone 'utc')::date
    or not exists (
      select 1 from private.crossword_puzzles p
      where p.locale::text = p_locale and p.puzzle = p_puzzle)
  then
    raise exception 'invalid_crossword' using errcode = 'invalid_parameter_value';
  end if;
  insert into public.daily_crosswords (locale, day, puzzle)
  values (p_locale::public.locale_code, p_day, p_puzzle)
  on conflict (locale, day) do update set puzzle = excluded.puzzle;
  perform private.audit('crossword.set', 'crossword', p_locale || ':' || p_day::text,
                        jsonb_build_object('puzzle', p_puzzle));
end;
$$;

revoke execute on function public.crossword_of_the_day(text) from public;
grant execute on function public.crossword_of_the_day(text) to anon, authenticated;
revoke execute on function
  public.finish_daily_crossword(text, text, integer, boolean),
  public.staff_crosswords(text),
  public.staff_set_crossword(text, date, text)
  from public, anon;
grant execute on function
  public.finish_daily_crossword(text, text, integer, boolean),
  public.staff_crosswords(text),
  public.staff_set_crossword(text, date, text)
  to authenticated;
