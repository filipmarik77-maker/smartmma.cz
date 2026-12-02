-- SmartMMA.cz: zpřísnění bezpečnosti (2. 12. 2026)
-- 1) nepřihlášený (anon) nesmí do žádné tabulky nic; přihlášený nesmí TRUNCATE apod.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from anon;

-- 2) profil: uživatel mění jen svoje sportovní údaje a jméno, nikdy odemčení/členství/e-mail
revoke insert, update on public.profiles from authenticated;
grant update (full_name, birth_date, weight_class, age_category, record) on public.profiles to authenticated;

-- 3) členství: vznikají jen přes request_join; trenér mění jen stav žádosti
revoke insert, update on public.memberships from authenticated;
grant update (status, decided_at) on public.memberships to authenticated;
drop policy if exists "request to join" on public.memberships;
drop policy if exists "owner decides" on public.memberships;
create policy "owner decides" on public.memberships for update to authenticated
  using (public.is_gym_owner(gym_id)) with check (public.is_gym_owner(gym_id) and status in ('pending','accepted','rejected'));

-- 4) upozornění: uživatel smí jen označit jako přečtené
revoke insert, update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- 5) přihláška na amatérskou akci nejde přesunout na akci cizího gymu
drop policy if exists "member edits own entry" on public.amateur_entries;
create policy "member edits own entry" on public.amateur_entries for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.amateur_events e where e.id = event_id and public.is_gym_member(e.gym_id)));

-- 6) gym smí založit jen trenér s platným (nevypršelým) členstvím
drop policy if exists "approved coach creates own gym" on public.gyms;
create policy "approved coach creates own gym" on public.gyms for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.coach_active((select auth.uid())));

-- 7) správce se ověřuje podle e-mailu přihlášení (auth), ne podle profilu
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.app_admins a join auth.users u on lower(u.email) = lower(a.email) where u.id = auth.uid());
$$;

-- 8) pomocné funkce nevolá nepřihlášený
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_gym_owner(uuid), public.is_gym_member(uuid), public.can_see_gym(uuid), public.shares_gym_with(uuid),
  public.coach_active(uuid), public.request_join(uuid), public.is_app_admin(), public.admin_set_plan(text, text), public.admin_coaches() to authenticated;
revoke execute on function public.handle_new_user(), public.notify_membership(), public.on_membership_removed(), public.forum_bump() from authenticated;

select 'hotovo' as vysledek;
