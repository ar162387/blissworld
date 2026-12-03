begin;

create table if not exists public.md_return_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (length(email) between 3 and 200),
  order_reference text not null check (order_reference ~ '^MD-[A-F0-9]{12}$'),
  reason text not null check (reason in ('damaged', 'incorrect', 'other')),
  message text not null default '' check (length(message) <= 2000),
  resolved boolean not null default false
);

create index if not exists md_return_requests_inbox
  on public.md_return_requests (resolved, created_at, id);
alter table public.md_return_requests enable row level security;
revoke all on public.md_return_requests from public, anon, authenticated;
grant select, insert, update on public.md_return_requests to service_role;
notify pgrst, 'reload schema';

commit;
