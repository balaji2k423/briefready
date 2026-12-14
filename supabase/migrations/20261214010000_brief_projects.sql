YªçŠx-®éÜj×¢ëiºÚ+Š§j[h‘éÜ¢éíãNÓ¢Ö¥¢ëiºÙbë5create table if not exists public.brief_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) ßNí¢G§²ÚîÆ­yÙcated
  using ((select auth.uid()) = user_id);

create index brief_projects_user_updated_idx
  on public.brief_projects (user_id, updated_at desc);
