-- Run in Supabase SQL Editor after organizer-access.sql. Safe to rerun.
begin;

do $$
begin
  if to_regprocedure('festival_private.is_organizer()') is null then
    raise exception 'Enable the existing organizer account first (organizer-access.sql).';
  end if;
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'festival_charla'
      and policyname not in ('Visitors may submit charla', 'Organizer may read charla')
  ) then
    raise exception 'Unexpected festival_charla policies found. Review them before continuing.';
  end if;
end;
$$;

create table if not exists public.festival_charla (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  topics text[] not null,
  question text not null default '' check (char_length(question) <= 1000)
);

-- Upgrade an earlier preview table without relabeling or deleting saved votes.
alter table public.festival_charla drop constraint if exists festival_charla_topics_check;
alter table public.festival_charla add constraint festival_charla_topics_check check (
    cardinality(topics) between 1 and 2
    and array_ndims(topics) = 1
    and array_lower(topics, 1) = 1
    and array_position(topics, null) is null
    and topics <@ array['first-aid', 'common-problems', 'other', 'maintenance', 'reeds-bocals', 'comfort', 'choosing-instrument']::text[]
    and (cardinality(topics) = 1 or topics[1] <> topics[2])
);
create index if not exists festival_charla_date_id_idx on public.festival_charla (created_at desc, id desc);
alter table public.festival_charla enable row level security;
revoke all on public.festival_charla from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant insert (topics, question) on public.festival_charla to anon;
grant select on public.festival_charla to authenticated;

drop policy if exists "Visitors may submit charla" on public.festival_charla;
create policy "Visitors may submit charla" on public.festival_charla
  for insert to anon with check (topics <@ array['first-aid', 'common-problems', 'other']::text[]);
drop policy if exists "Organizer may read charla" on public.festival_charla;
create policy "Organizer may read charla" on public.festival_charla
  for select to authenticated using ((select festival_private.is_organizer()));

commit;
