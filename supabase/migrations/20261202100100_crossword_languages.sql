-- Mini Crossword in German, Spanish, French, Portuguese, Russian and Arabic
-- (Phase 15 step 25). Each language's bank (packages/games/crossword/content)
-- has daily puzzles d001 to d080: d001 to d073 are scheduled from 2026-12-02
-- to 2027-02-12, where English's and Bulgarian's schedule ends too (TODO #7:
-- more before then for all eight), and d074 to d080 are spares for an admin
-- to swap in (staff_set_crossword).

insert into private.crossword_puzzles (locale, puzzle)
select l::public.locale_code, 'd' || lpad(n::text, 3, '0')
from unnest(array['de', 'es', 'fr', 'pt', 'ru', 'ar']) l, generate_series(1, 80) n
on conflict do nothing;

insert into public.daily_crosswords (locale, day, puzzle)
select l::public.locale_code, date '2026-12-02' + (n - 1), 'd' || lpad(n::text, 3, '0')
from unnest(array['de', 'es', 'fr', 'pt', 'ru', 'ar']) l, generate_series(1, 73) n
on conflict (locale, day) do nothing;
