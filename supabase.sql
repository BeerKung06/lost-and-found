create table public.items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lost','found')),
  title text not null,
  cat text,
  place text,
  date text,
  "desc" text,
  contact text,
  photo text,
  resolved boolean not null default false,
  "authorId" text,
  "createdAt" bigint not null
);
alter table public.items enable row level security;
create policy "read"   on public.items for select to anon using (true);
create policy "post"   on public.items for insert to anon with check (true);
create policy "update" on public.items for update to anon using (true) with check (true);
create policy "delete" on public.items for delete to anon using (true);
