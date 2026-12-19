-- 014: real certificates.
-- 1. A certificate is issued automatically when every module of a course is accepted
--    and the final module (the last one) was accepted by a teacher, not only by the AI.
-- 2. The student types the name for the certificate once. Only an admin or the course
--    owner can change it later, so a certificate cannot be moved to another person.
-- 3. The public check shows the name from the certificate (first name + first letter of surname).

alter table public.certificates add column if not exists holder_name text
  check (holder_name is null or char_length(holder_name) between 2 and 80);

-- The final project is always checked by a teacher: the AI cannot accept the last module.
create or replace function private.final_needs_teacher()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'ai_accepted' and exists (
    select 1 from public.modules m
    where m.id = new.module_id
      and m.position = (select max(m2.position) from public.modules m2 where m2.course_id = m.course_id)
  ) then
    new.status := 'needs_teacher';
  end if;
  return new;
end $$;

drop trigger if exists final_needs_teacher on public.submissions;
create trigger final_needs_teacher before update of status on public.submissions
  for each row execute function private.final_needs_teacher();

-- Issue the certificate once all modules are accepted.
create or replace function private.issue_certificate(p_user uuid, p_course uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_final uuid; v_total int; v_done int;
begin
  select id into v_final from public.modules where course_id = p_course order by position desc limit 1;
  if v_final is null then return; end if;
  if not exists (select 1 from public.submissions
                 where user_id = p_user and module_id = v_final and status = 'accepted') then return; end if;
  select count(*) into v_total from public.modules where course_id = p_course;
  select count(distinct s.module_id) into v_done
    from public.submissions s join public.modules m on m.id = s.module_id
    where s.user_id = p_user and m.course_id = p_course and s.status in ('accepted', 'ai_accepted');
  if v_done < v_total then return; end if;
  insert into public.certificates (user_id, course_id, status, issued_at)
    values (p_user, p_course, 'approved', now())
    on conflict (user_id, course_id) do nothing;
end $$;

create or replace function private.issue_certificate_on_accept()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('accepted', 'ai_accepted') and old.status is distinct from new.status then
    perform private.issue_certificate(new.user_id, (select course_id from public.modules where id = new.module_id));
  end if;
  return new;
end $$;

drop trigger if exists issue_certificate on public.submissions;
create trigger issue_certificate after update of status on public.submissions
  for each row execute function private.issue_certificate_on_accept();

revoke all on function private.final_needs_teacher(), private.issue_certificate(uuid, uuid),
  private.issue_certificate_on_accept() from public, anon, authenticated;

-- The student sets the name once (only on their own, valid certificate).
create or replace function public.set_certificate_name(p_id uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if char_length(v) < 2 or char_length(v) > 80 or v ~ '[0-9<>{}@#$%^&*=+_/\\|~"]' then
    raise exception 'bad name';
  end if;
  update public.certificates set holder_name = v
    where id = p_id and user_id = auth.uid() and holder_name is null and status = 'approved';
  if not found then raise exception 'not allowed'; end if;
end $$;

revoke all on function public.set_certificate_name(uuid, text) from public, anon;
grant execute on function public.set_certificate_name(uuid, text) to authenticated;

-- Public check: name from the certificate, shortened to first name + first letter of surname.
create or replace function public.verify_certificate(p_code text)
returns table(holder text, course text, issued_at timestamptz, status text)
language sql stable security definer set search_path = '' as $$
  with x as (
    select btrim(coalesce(nullif(ce.holder_name, ''), p.full_name, '')) as nm, c.title_ru, c.title_en,
           ce.issued_at, ce.status
    from public.certificates ce
    join public.profiles p on p.id = ce.user_id
    join public.courses c on c.id = ce.course_id
    where ce.code = lower(regexp_replace(regexp_replace(coalesce(p_code, ''), '^\s*ng', '', 'i'), '[^0-9a-z]', '', 'gi'))
      and ce.status in ('approved', 'revoked')
      and p.cert_public
  )
  select case when position(' ' in nm) > 0
              then split_part(nm, ' ', 1) || ' ' || left(split_part(nm, ' ', 2), 1) || '.'
              else nm end,
         coalesce(title_ru, title_en), issued_at, status
  from x;
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- Students who already finished everything before this change get their certificate now.
select private.issue_certificate(s.user_id, m.course_id)
from (select distinct s.user_id, s.module_id from public.submissions s where s.status = 'accepted') s
join public.modules m on m.id = s.module_id;
