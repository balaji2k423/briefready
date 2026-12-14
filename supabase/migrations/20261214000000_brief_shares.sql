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
