-- Her Supabase database: newsletter subscribers, questions, story counts (see SETUP.md, "Newsletter").
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Visitors can only ADD their own email. Only her signed-in admin account can read or remove the list.

create table if not exists public.subscribers (
  id bigint generated always as identity primary key,
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  created_at timestamptz not null default now()
);

alter table public.subscribers enable row level security;

drop policy if exists "visitors can subscribe" on public.subscribers;
create policy "visitors can subscribe" on public.subscribers
  for insert to anon with check (true);

drop policy if exists "admin can read" on public.subscribers;
create policy "admin can read" on public.subscribers
  for select to authenticated using (true);

drop policy if exists "admin can remove" on public.subscribers;
create policy "admin can remove" on public.subscribers
  for delete to authenticated using (true);

-- Visitors get insert only: they can't read, change or delete anyone's email.
revoke all on public.subscribers from anon;
grant insert (email) on public.subscribers to anon;
grant select, delete on public.subscribers to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Unsubscribe links: every subscriber gets a secret token; the link in each email removes them.
alter table public.subscribers add column if not exists token uuid not null default gen_random_uuid();
create or replace function public.unsubscribe(t uuid) returns boolean
  language sql security definer set search_path = public as $$
  with gone as (delete from subscribers where token = t returning 1) select exists (select 1 from gone)
$$;
revoke all on function public.unsubscribe(uuid) from public;
grant execute on function public.unsubscribe(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- "Ask a question": visitors can send; only she can read, mark answered or delete.
create table if not exists public.questions (
  id bigint generated always as identity primary key,
  name text check (length(name) <= 80),
  email text check (email is null or (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254)),
  question text not null check (length(question) between 5 and 2000),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.questions enable row level security;
drop policy if exists "visitors can ask" on public.questions;
create policy "visitors can ask" on public.questions for insert to anon with check (true);
drop policy if exists "admin manages questions" on public.questions;
create policy "admin manages questions" on public.questions for all to authenticated using (true) with check (true);
revoke all on public.questions from anon;
grant insert (name, email, question) on public.questions to anon;
grant select, update, delete on public.questions to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Story views and "This helped me" counts. No personal data: just a number per story.
create table if not exists public.post_stats (
  post text not null,
  kind text not null check (kind in ('view', 'helped')),
  n bigint not null default 0,
  primary key (post, kind)
);
alter table public.post_stats enable row level security;
drop policy if exists "admin reads stats" on public.post_stats;
create policy "admin reads stats" on public.post_stats for select to authenticated using (true);
revoke all on public.post_stats from anon;
grant select on public.post_stats to authenticated;

-- shortcut: anyone could inflate a count by calling this in a loop; fine for a blog, add rate limiting if numbers ever matter.
create or replace function public.bump(p text, k text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if p !~ '^[a-z0-9][a-z0-9-]{0,79}$' or k not in ('view', 'helped') then return; end if;
  insert into post_stats (post, kind, n) values (p, k, 1)
    on conflict (post, kind) do update set n = post_stats.n + 1;
end $$;
create or replace function public.helped_count(p text) returns bigint
  language sql security definer set search_path = public stable as $$
  select coalesce((select n from post_stats where post = p and kind = 'helped'), 0)
$$;
revoke all on function public.bump(text, text), public.helped_count(text) from public;
grant execute on function public.bump(text, text), public.helped_count(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Replies to questions (sent from the console) and welcome emails for new subscribers.
alter table public.questions add column if not exists reply text check (length(reply) <= 5000);
alter table public.questions add column if not exists replied_at timestamptz;
alter table public.subscribers add column if not exists welcomed boolean not null default false;

-- The email workflow (service key) reads subscribers and questions and marks them sent.
grant select, update on public.subscribers, public.questions to service_role;
