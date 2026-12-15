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

-- ---------------------------------------------------------------------------------------------
-- December 2026 update: comments, polls, reader sources and times, consultation bookings.
-- Safe to run again.

-- Comments: visitors write, nothing shows until she approves it. Visitors only ever read approved ones.
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  post text not null check (post ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  name text not null check (length(name) between 1 and 80),
  body text not null check (length(body) between 3 and 2000),
  approved boolean not null default false,
  reply text check (length(reply) <= 3000),
  created_at timestamptz not null default now()
);
alter table public.comments enable row level security;
drop policy if exists "visitors comment" on public.comments;
create policy "visitors comment" on public.comments for insert to anon with check (approved = false and reply is null);
drop policy if exists "visitors read approved" on public.comments;
create policy "visitors read approved" on public.comments for select to anon using (approved);
drop policy if exists "admin manages comments" on public.comments;
create policy "admin manages comments" on public.comments for all to authenticated using (true) with check (true);
revoke all on public.comments from anon;
grant insert (post, name, body) on public.comments to anon;
grant select (id, post, name, body, reply, created_at, approved) on public.comments to anon;
grant select, update, delete on public.comments to authenticated;

-- Polls and quizzes: a count per option, no personal data.
create table if not exists public.poll_votes (
  post text not null, option int not null, n bigint not null default 0, primary key (post, option)
);
alter table public.poll_votes enable row level security;
revoke all on public.poll_votes from anon;
grant select on public.poll_votes to authenticated;
drop policy if exists "admin reads votes" on public.poll_votes;
create policy "admin reads votes" on public.poll_votes for select to authenticated using (true);
create or replace function public.vote(p text, o int) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if p !~ '^[a-z0-9][a-z0-9-]{0,79}$' or o not between 0 and 5 then return; end if;
  insert into poll_votes (post, option, n) values (p, o, 1) on conflict (post, option) do update set n = poll_votes.n + 1;
end $$;
create or replace function public.poll_counts(p text) returns table (option int, n bigint)
  language sql security definer set search_path = public stable as $$ select option, n from poll_votes where post = p $$;
revoke all on function public.vote(text, int), public.poll_counts(text) from public;
grant execute on function public.vote(text, int), public.poll_counts(text) to anon, authenticated;

-- Where readers come from and when (India time). Just counts.
create table if not exists public.visits (
  post text not null, source text not null, n bigint not null default 0, primary key (post, source)
);
create table if not exists public.visit_times (
  dow int not null check (dow between 0 and 6), hour int not null check (hour between 0 and 23), n bigint not null default 0, primary key (dow, hour)
);
alter table public.visits enable row level security;
alter table public.visit_times enable row level security;
revoke all on public.visits, public.visit_times from anon;
grant select on public.visits, public.visit_times to authenticated;
drop policy if exists "admin reads visits" on public.visits;
create policy "admin reads visits" on public.visits for select to authenticated using (true);
drop policy if exists "admin reads times" on public.visit_times;
create policy "admin reads times" on public.visit_times for select to authenticated using (true);
-- shortcut: like bump(), anyone could inflate these by calling it in a loop; add rate limiting if the numbers ever matter.
create or replace function public.track(p text, src text) returns void
  language plpgsql security definer set search_path = public as $$
declare t timestamp := now() at time zone 'Asia/Kolkata';
begin
  if p !~ '^[a-z0-9][a-z0-9-]{0,79}$' then return; end if;
  if src not in ('instagram', 'google', 'whatsapp', 'facebook', 'youtube', 'email', 'other', 'direct') then src := 'other'; end if;
  insert into visits (post, source, n) values (p, src, 1) on conflict (post, source) do update set n = visits.n + 1;
  insert into visit_times (dow, hour, n) values (extract(dow from t)::int, extract(hour from t)::int, 1)
    on conflict (dow, hour) do update set n = visit_times.n + 1;
end $$;
revoke all on function public.track(text, text) from public;
grant execute on function public.track(text, text) to anon, authenticated;

-- Which story (or the pop-up) a subscriber signed up from.
alter table public.subscribers add column if not exists source text check (length(source) <= 80);
grant insert (email, source) on public.subscribers to anon;

-- Consultation requests from the Book page.
create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  name text not null check (length(name) between 1 and 80),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  phone text check (length(phone) <= 30),
  service text check (length(service) <= 120),
  preferred text check (length(preferred) <= 200),
  message text check (length(message) <= 2000),
  status text not null default 'new' check (status in ('new', 'confirmed', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);
alter table public.bookings enable row level security;
drop policy if exists "visitors book" on public.bookings;
create policy "visitors book" on public.bookings for insert to anon with check (status = 'new');
drop policy if exists "admin manages bookings" on public.bookings;
create policy "admin manages bookings" on public.bookings for all to authenticated using (true) with check (true);
revoke all on public.bookings from anon;
grant insert (name, email, phone, service, preferred, message) on public.bookings to anon;
grant select, update, delete on public.bookings to authenticated;
