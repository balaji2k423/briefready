create table if not exists public.brief_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.brief_projects enable row level security;
revoke all on public.brief_projects from anon;
grant select, insert, update, delete on public.brief_projects to authenticated;

create policy "Users can read own projects"
  on public.brief_projects for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create own projects"
  on public.brief_projects for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own projects"
  on public.brief_projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own projects"
  on public.brief_projects for delete to authenticated
  using ((select auth.uid()) = user_id);

create index brief_projects_user_updated_idx
  on public.brief_projects (user_id, updated_at desc);
