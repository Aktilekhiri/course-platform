-- Module 1 "AI as your partner": use the five-part prompt formula
-- (role, task, context, format, constraints), the same as in Video 1 and the lecture notes.
-- Updates the live text in place; does not re-run 005 (that would delete modules).
do $$
declare n int;
begin
  update public.modules m set
    theory_ru = replace(m.theory_ru,
      'Хороший запрос состоит из четырёх частей: кто вы и что делаете, что именно нужно получить, ограничения (объём, стиль, технологии), формат ответа. Чем точнее запрос, тем меньше правок.',
      'Хороший запрос удобно строить по формуле из пяти частей: роль (кем должен быть ИИ), задача (что именно сделать), контекст (для кого и для чего), формат (что вы хотите получить) и ограничения (чего делать не нужно). Чем меньше ИИ приходится угадывать, тем меньше правок.'),
    theory_en = replace(m.theory_en,
      'A good prompt has four parts: who you are and what you are doing, exactly what you need, constraints (length, style, technology), and the answer format. The more precise the prompt, the fewer edits you make.',
      'A good prompt follows a five-part formula: role (who the AI should be), task (what exactly to do), context (for whom and why), format (what you want to receive) and constraints (what it should not do). The less the AI has to guess, the fewer edits you make.'),
    practice_ru = replace(m.practice_ru,
      'уточните запрос по четырём частям из теории',
      'уточните запрос по формуле из пяти частей (см. теорию)'),
    practice_en = replace(m.practice_en,
      'refine the prompt using the four parts from the theory',
      'refine the prompt with the five-part formula from the theory')
  from public.courses c
  where c.id = m.course_id and c.slug = 'website-with-ai'
    and m.title_en = 'AI as your partner';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'expected 1 module, updated %', n; end if;
  if exists (select 1 from public.modules m join public.courses c on c.id = m.course_id
             where c.slug = 'website-with-ai' and m.title_en = 'AI as your partner'
               and (m.theory_ru ilike '%четыр%' or m.practice_ru ilike '%четыр%'
                    or m.theory_en ilike '%four parts%' or m.practice_en ilike '%four parts%')) then
    raise exception 'old four-part wording is still there';
  end if;
end $$;
