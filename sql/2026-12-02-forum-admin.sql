-- SmartMMA.cz: zápasy z týmu, vyhazování, fórum, admin odemykání, smazání testovacího gymu
-- 1) profi zápasy navázané na vlastního zápasníka
alter table public.pro_bouts add column if not exists fighter_id uuid references public.profiles(id) on delete set null;
create index if not exists pro_bouts_fighter_idx on public.pro_bouts(fighter_id);

-- 2) vyhození z gymu smaže přihlášky na akce a pošle upozornění
create or replace function public.on_membership_removed()
returns trigger language plpgsql security definer set search_path to '' as $$
declare gname text;
begin
  delete from public.amateur_entries x using public.amateur_events e
   where x.event_id = e.id and e.gym_id = old.gym_id and x.user_id = old.user_id;
  if old.status = 'accepted' and auth.uid() is distinct from old.user_id then
    select name into gname from public.gyms where id = old.gym_id;
    insert into public.notifications (user_id, gym_id, kind, body)
    values (old.user_id, null, 'kicked', 'Trenér tě odebral z gymu ' || coalesce(gname, ''));
  end if;
  return old;
end $$;
drop trigger if exists membership_removed on public.memberships;
create trigger membership_removed after delete on public.memberships for each row execute function public.on_membership_removed();
revoke execute on function public.on_membership_removed() from public, anon, authenticated;

-- 3) týmové fórum
create table if not exists public.forum_topics (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 4000),
  created_at timestamptz not null default now(),
  last_activity timestamptz not null default now()
);
create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.forum_topics(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists forum_topics_gym_idx on public.forum_topics(gym_id, last_activity desc);
create index if not exists forum_topics_author_idx on public.forum_topics(author_id);
create index if not exists forum_posts_topic_idx on public.forum_posts(topic_id, created_at);
create index if not exists forum_posts_author_idx on public.forum_posts(author_id);
alter table public.forum_topics enable row level security;
alter table public.forum_posts enable row level security;
drop policy if exists "see topics" on public.forum_topics;
drop policy if exists "write topic" on public.forum_topics;
drop policy if exists "delete topic" on public.forum_topics;
drop policy if exists "see posts" on public.forum_posts;
drop policy if exists "write post" on public.forum_posts;
drop policy if exists "delete post" on public.forum_posts;
create policy "see topics" on public.forum_topics for select to authenticated using (public.can_see_gym(gym_id));
create policy "write topic" on public.forum_topics for insert to authenticated
  with check (author_id = (select auth.uid()) and (public.is_gym_owner(gym_id) or public.is_gym_member(gym_id)));
create policy "delete topic" on public.forum_topics for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_gym_owner(gym_id));
create policy "see posts" on public.forum_posts for select to authenticated
  using (exists (select 1 from public.forum_topics t where t.id = topic_id and public.can_see_gym(t.gym_id)));
create policy "write post" on public.forum_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and exists (select 1 from public.forum_topics t where t.id = topic_id and (public.is_gym_owner(t.gym_id) or public.is_gym_member(t.gym_id))));
create policy "delete post" on public.forum_posts for delete to authenticated
  using (author_id = (select auth.uid()) or exists (select 1 from public.forum_topics t where t.id = topic_id and public.is_gym_owner(t.gym_id)));
grant select, insert, delete on public.forum_topics, public.forum_posts to authenticated;
create or replace function public.forum_bump()
returns trigger language plpgsql security definer set search_path to '' as $$
begin update public.forum_topics set last_activity = now() where id = new.topic_id; return new; end $$;
drop trigger if exists forum_post_bump on public.forum_posts;
create trigger forum_post_bump after insert on public.forum_posts for each row execute function public.forum_bump();
revoke execute on function public.forum_bump() from public, anon, authenticated;

-- 4) členství trenérů + admin panel
alter table public.profiles add column if not exists plan text check (plan in ('monthly','lifetime'));
alter table public.profiles add column if not exists plan_since timestamptz;
alter table public.profiles add column if not exists plan_until timestamptz;
create table if not exists public.app_admins (email text primary key);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
insert into public.app_admins(email) values ('filipmarik77@gmail.com'), ('filipmarik46@gmail.com') on conflict do nothing;

create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.app_admins a join public.profiles p on lower(p.email) = lower(a.email) where p.id = auth.uid());
$$;
grant execute on function public.is_app_admin() to authenticated;

create or replace function public.admin_set_plan(p_email text, p_plan text)
returns void language plpgsql security definer set search_path to '' as $$
declare pid uuid;
begin
  if not public.is_app_admin() then raise exception 'Nemáš oprávnění.'; end if;
  if p_plan not in ('monthly','lifetime','none') then raise exception 'Neplatné členství.'; end if;
  select id into pid from public.profiles where lower(email) = lower(trim(p_email));
  if pid is null then raise exception 'Účet s e-mailem % neexistuje. Ať se trenér nejdřív zaregistruje.', trim(p_email); end if;
  if p_plan = 'none' then
    update public.profiles set coach_approved = false, plan_until = least(coalesce(plan_until, now()), now()) where id = pid;
  elsif p_plan = 'lifetime' then
    update public.profiles set coach_approved = true, wants_coach = true, plan = 'lifetime', plan_since = coalesce(plan_since, now()), plan_until = null where id = pid;
  else
    update public.profiles set coach_approved = true, wants_coach = true, plan = 'monthly', plan_since = coalesce(plan_since, now()),
      plan_until = greatest(coalesce(plan_until, now()), now()) + interval '1 month' where id = pid;
  end if;
  insert into public.notifications (user_id, kind, body)
  values (pid, 'plan', case p_plan when 'none' then 'Tvůj trenérský přístup byl ukončen.' when 'lifetime' then 'Máš odemčenou plnou verzi napořád. Založ si svůj gym!' else 'Máš odemčenou plnou verzi na měsíc. Založ si svůj gym!' end);
end $$;
revoke execute on function public.admin_set_plan(text, text) from public, anon;
grant execute on function public.admin_set_plan(text, text) to authenticated;

create or replace function public.admin_coaches()
returns table (email text, full_name text, plan text, plan_since timestamptz, plan_until timestamptz, coach_approved boolean, gym_name text, members bigint, registered timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_app_admin() then raise exception 'Nemáš oprávnění.'; end if;
  return query
    select p.email, p.full_name, p.plan, p.plan_since, p.plan_until, p.coach_approved, g.name,
           (select count(*) from public.memberships m where m.gym_id = g.id and m.status = 'accepted'), p.created_at
      from public.profiles p left join public.gyms g on g.owner_id = p.id
     where p.wants_coach or p.coach_approved or p.plan is not null
     order by p.coach_approved desc, p.plan_since desc nulls last, p.created_at desc;
end $$;
revoke execute on function public.admin_coaches() from public, anon;
grant execute on function public.admin_coaches() to authenticated;

-- 5) měsíční členství po vypršení přestane platit (kontrola i v databázi)
create or replace function public.coach_active(u uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.profiles where id = u and coach_approved and (plan_until is null or plan_until > now()));
$$;
grant execute on function public.coach_active(uuid) to authenticated;
create or replace function public.is_gym_owner(g uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.gyms where id = g and owner_id = auth.uid()) and public.coach_active(auth.uid());
$$;

-- 6) smazat testovací gym „Rape GYM Praha“ (ponechat TEST gym)
delete from public.gyms where id = '5c69347b-8404-415b-b38a-dc5b9793b575' and name = 'Rape GYM Praha';
