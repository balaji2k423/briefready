create table if not exists public.brief_shares (
  id uuid primary key,
  share_hash text not null,
  owner_hash text not null,
  payload jsonb not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists brief_shares_expiry_idx on public.brief_shares (expires_at);
create index if not exists brief_shares_revoked_idx on public.brief_shares (revoked_at);

alter table public.brief_shares enable row level security;
revoke all on public.brief_shares from anon, authenticated;
grant all on public.brief_shares to service_role;

create table if not exists public.brief_share_replies (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.brief_shares(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 10000),
  created_at timestamptz not null default now()
);

create index if not exists brief_share_replies_share_idx on public.brief_share_replies (share_id, created_at desc);

alter table public.brief_share_replies enable row level security;
revoke all on public.brief_share_replies from anon, authenticated;
grant all on public.brief_share_replies to service_role;
