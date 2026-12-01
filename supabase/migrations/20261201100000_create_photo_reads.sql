-- One row per photo someone asks the app to read, so "Add from photo" can
-- limit each person to 50 reads in a rolling 24 hours. Each read calls a
-- paid model. user_id always comes from the Clerk session token's "sub"
-- claim, never from the app, and row-level security keys on it.
create table public.photo_reads (
  id bigint generated always as identity primary key,
  user_id text not null default (auth.jwt() ->> 'sub'),
  created_at timestamptz not null default now()
);

create index photo_reads_user_created_idx on public.photo_reads (user_id, created_at);

alter table public.photo_reads enable row level security;

create policy "People can read their own photo reads"
  on public.photo_reads for select
  to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);

create policy "People can record their own photo reads"
  on public.photo_reads for insert
  to authenticated
  with check ((select auth.jwt() ->> 'sub') = user_id);

-- No one changes or removes a read, or the limit could be reset. Signed-out
-- visitors get nothing, and signed-in people keep only select and insert.
revoke all on table public.photo_reads from anon;
revoke truncate, references, trigger, update, delete on table public.photo_reads from authenticated;
