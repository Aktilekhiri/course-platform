-- 013: save a new order of modules after drag-and-drop in the course editor.
-- Runs with the caller's rights, so the existing "modules write" policy still applies:
-- the course owner (while the course is not published) or an admin.
-- Positions are unique per course, so we move them to negative numbers first.
create or replace function public.reorder_modules(p_course uuid, p_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  update public.modules m set position = -x.ord
  from unnest(p_ids) with ordinality as x(id, ord)
  where m.id = x.id and m.course_id = p_course;
  get diagnostics n = row_count;
  if n <> coalesce(array_length(p_ids, 1), 0) then
    raise exception 'cannot reorder these modules';
  end if;
  -- modules not in the list (e.g. one waiting for "Undo") go after the others
  update public.modules m set position = -(n + s.rn)
  from (select id, row_number() over (order by position) as rn from public.modules where course_id = p_course and position > 0) s
  where m.id = s.id;
  update public.modules set position = -position where course_id = p_course and position < 0;
end $$;
revoke execute on function public.reorder_modules(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_modules(uuid, uuid[]) to authenticated;
