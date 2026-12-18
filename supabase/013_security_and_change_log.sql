-- 013: Security Advisor fixes and a change log. Run once in Supabase > SQL Editor.
-- The whole file runs in one transaction: if any line fails, nothing changes.
begin;

-- 1) Policy helpers leave the API schema.
--    is_admin, is_instructor, is_learner, owns_course and owns_module are used inside
--    Row Level Security policies. In schema public anyone could also call them as
--    /rest/v1/rpc/<name>. Moved to schema private (not exposed by the API), they stay
--    usable by policies: a policy points to the function itself, not to its name.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

alter function public.is_admin()          set schema private;
alter function public.is_instructor()     set schema private;
alter function public.is_learner()        set schema private;
alter function public.owns_course(uuid)   set schema private;
alter function public.owns_module(uuid)   set schema private;

revoke all on function private.is_admin(), private.is_instructor(), private.is_learner(),
  private.owns_course(uuid), private.owns_module(uuid) from public, anon, authenticated;
-- Guests read published courses and modules; those policies call is_admin and owns_course.
grant execute on function private.is_admin(), private.owns_course(uuid) to anon, authenticated;
grant execute on function private.is_instructor(), private.is_learner(), private.owns_module(uuid)
  to authenticated;

-- set_role called public.is_admin() by name, so it is recreated with the new name.
create or replace function public.set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot change own role'; end if;
  if p_role not in ('student','instructor','admin') then raise exception 'bad role'; end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

-- 2) Trigger functions are not for calling from the browser.
--    A trigger does not need EXECUTE on its function when it fires, so they keep working.
revoke all on function public.handle_new_user(), public.promote_on_approval(), public.rls_auto_enable()
  from public, anon, authenticated;

-- 3) Functions the site calls on purpose. They stay; only who may call them is stated
--    explicitly. Security Advisor will still list them, and that is expected:
--    verify_certificate  public certificate check page (guests too)
--    choose_role         role choice at sign-up, checks auth.uid()
--    set_cert_public     user switches the public certificate check on or off
--    set_role            admin only, checks private.is_admin()
--    withdraw_consent    user withdraws own consents
revoke all on function public.choose_role(text), public.set_cert_public(boolean, text),
  public.set_role(uuid, text), public.withdraw_consent(), public.reorder_modules(uuid, uuid[])
  from public, anon;
grant execute on function public.choose_role(text), public.set_cert_public(boolean, text),
  public.set_role(uuid, text), public.withdraw_consent(), public.reorder_modules(uuid, uuid[])
  to authenticated;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- 4) Change log (who changed which table and which columns, and when).
--    It keeps column names only, never the values, so it holds no copy of personal data.
--    Readable only in the SQL Editor: schema private is not in the API and RLS has no policy.
create table if not exists private.change_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        uuid,           -- auth.uid() of the signed-in user, empty for system work
  db_role      text not null,  -- anon / authenticated / service_role / postgres
  tbl          text not null,
  op           text not null,  -- INSERT / UPDATE / DELETE
  row_id       text,
  changed_cols text[]          -- for UPDATE: names of the columns that changed
);
alter table private.change_log enable row level security;
revoke all on private.change_log from public, anon, authenticated;
create index if not exists change_log_at on private.change_log (at);
create index if not exists change_log_actor on private.change_log (actor);

create or replace function private.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb;
  n jsonb;
  cols text[];
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then
    select array_agg(k.key order by k.key) into cols
    from jsonb_object_keys(n) as k(key)
    where n -> k.key is distinct from o -> k.key;
    if cols is null then return null; end if;  -- nothing actually changed
  end if;
  insert into private.change_log (actor, db_role, tbl, op, row_id, changed_cols)
  values (auth.uid(),
          coalesce(nullif(current_setting('role', true), 'none'), session_user),
          tg_table_name, tg_op,
          coalesce(coalesce(n, o) ->> 'id', coalesce(n, o) ->> 'user_id'),
          cols);
  return null;
end $$;
revoke all on function private.log_change() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','courses','modules','enrollments','submissions',
                           'certificates','consent_log','guardian_consents',
                           'data_requests','partner_applications']
  loop
    execute format('drop trigger if exists log_change on public.%I', t);
    execute format('create trigger log_change after insert or update or delete on public.%I
                    for each row execute function private.log_change()', t);
  end loop;
end $$;

commit;

-- Read the log (SQL Editor), for example the last 50 changes:
--   select * from private.change_log order by at desc limit 50;
