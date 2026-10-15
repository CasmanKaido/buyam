create table public.quotes (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 email text not null, product text not null, url text not null,
 quantity integer not null check(quantity between 1 and 100), variation text not null default '', address text not null,
 access_hash text not null, continuation_hash text,
 status text not null default 'requested' check(status in ('requested','approved','accepted','paid','purchased','us_warehouse','shipped','arrived','delivered','cancelled')),
 breakdown jsonb, fx numeric check(fx>0), total_minor bigint check(total_minor>0),
 approved_at timestamptz, expires_at timestamptz, tracking text, note text,
 constraint approved_quote_has_price check(status not in ('approved','accepted') or (total_minor is not null and expires_at is not null))
);
alter table public.quotes enable row level security;
-- All access goes through authenticated server endpoints. No anonymous table policies.
revoke all on public.quotes from anon, authenticated;
create table public.email_outbox (
 id uuid primary key default gen_random_uuid(), quote_id uuid references public.quotes(id),
 recipient text not null, subject text not null, body text not null,
 created_at timestamptz not null default now(), sent_at timestamptz
);
alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;
create index quotes_queue on public.quotes(status,created_at);
