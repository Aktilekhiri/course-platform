-- 012: changes after the answer of the State Personal Data Protection Agency
-- (letter No. 01-14/2637, 15.12.2026). Run once in Supabase > SQL Editor.
--
-- 1) Core processing (account, courses, reviews, certificate issue) now rests on the
--    Terms of use (contract), not on consent. Sign-in logs two rows in consent_log:
--    purpose 'terms' (terms accepted) and 'age_14_plus' (user confirmed they are 14+).
--    No schema change is needed for that: consent_log.purpose is free text.
-- 2) Public certificate check by number: only for users who switched it on themselves.
--    It shows the minimum: first name + first letter of the surname, course, date, status.

alter table public.profiles add column if not exists cert_public boolean not null default false;

-- Switch the public check on or off for all of the user's certificates and log it.
create or replace function public.set_cert_public(p_on boolean, p_version text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles set cert_public = p_on where id = auth.uid();
  if p_on then
    insert into public.consent_log (user_id, purpose, consent_version, policy_version, status)
    values (auth.uid(), 'cert_public_check', coalesce(p_version, 'v3'), coalesce(p_version, 'v3'), 'given');
  else
    update public.consent_log set status = 'withdrawn', withdrawn_at = now()
    where user_id = auth.uid() and purpose = 'cert_public_check' and status = 'given';
  end if;
end $$;
revoke execute on function public.set_cert_public(boolean, text) from public, anon;
grant execute on function public.set_cert_public(boolean, text) to authenticated;

-- Public check by number. Accepts "NG-…" or the code with dashes/spaces.
drop function if exists public.verify_certificate(text);
create function public.verify_certificate(p_code text)
returns table (holder text, course text, issued_at timestamptz, status text)
language sql stable security definer set search_path = '' as $$
  select
    case when position(' ' in trim(p.full_name)) > 0
         then split_part(trim(p.full_name), ' ', 1) || ' ' || left(split_part(trim(p.full_name), ' ', 2), 1) || '.'
         else trim(p.full_name) end,
    coalesce(c.title_ru, c.title_en),
    ce.issued_at,
    ce.status
  from public.certificates ce
  join public.profiles p on p.id = ce.user_id
  join public.courses c on c.id = ce.course_id
  where ce.code = lower(regexp_replace(regexp_replace(coalesce(p_code, ''), '^\s*ng', '', 'i'), '[^0-9a-z]', '', 'gi'))
    and ce.status in ('approved', 'revoked')
    and p.cert_public;
$$;
revoke execute on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;
