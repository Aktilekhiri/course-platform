-- 011: при первом входе пользователь выбирает роль: преподаватель, студент или гость.
-- Запустить один раз в Supabase SQL Editor. Безопасно запускать повторно.

-- 1. Новая роль «гость» (смотрит курсы, но не записывается и не сдаёт работы).
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%';
  if c is not null then execute format('alter table public.profiles drop constraint %I', c); end if;
  alter table public.profiles add constraint profiles_role_check check (role in ('guest','student','instructor','admin'));
end $$;

-- 2. Флаг «роль уже выбрана». У существующих пользователей true, чтобы их не спрашивать.
alter table public.profiles add column if not exists role_chosen boolean not null default true;

-- 3. Новые пользователи создаются с role_chosen = false (кроме тех, кому роль дала одобренная заявка партнёра).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare approved boolean;
begin
  select exists (select 1 from public.partner_applications
                 where status = 'approved' and lower(email) = lower(new.email)) into approved;
  insert into public.profiles (id, email, full_name, tg_username, role, role_chosen)
  values (new.id, new.email, 'user' || nextval('public.user_number_seq'),
          case when new.raw_app_meta_data->>'provider' = 'custom:telegram'
               then nullif(new.raw_user_meta_data->>'preferred_username','') end,
          case when approved then 'instructor' else 'student' end,
          approved);
  return new;
end $$;

-- 4. Выбор роли. Только эти три роли; администратора так получить нельзя, и админ свою роль не теряет.
create or replace function public.choose_role(r text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if r not in ('guest','student','instructor') then raise exception 'bad role'; end if;
  update public.profiles set role = r, role_chosen = true
   where id = auth.uid() and role in ('guest','student','instructor');
  if not found then raise exception 'role not changed'; end if;
end $$;
revoke all on function public.choose_role(text) from public, anon;
grant execute on function public.choose_role(text) to authenticated;

-- 5. Гость не записывается на курсы и не сдаёт работы (ограничивающие политики складываются с остальными).
create or replace function public.is_learner() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where id = auth.uid() and role = 'guest')
$$;
grant execute on function public.is_learner() to authenticated;

drop policy if exists "guests cannot enroll" on public.enrollments;
create policy "guests cannot enroll" on public.enrollments as restrictive for insert to authenticated
  with check (public.is_learner());
drop policy if exists "guests cannot submit" on public.submissions;
create policy "guests cannot submit" on public.submissions as restrictive for insert to authenticated
  with check (public.is_learner());
