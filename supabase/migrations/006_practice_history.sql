begin;

create table public.practice_seen (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.practice_seen enable row level security;
revoke all on public.practice_seen from anon, authenticated;
grant select, insert on public.practice_seen to authenticated;
create policy read_own_practice on public.practice_seen for select to authenticated
  using (user_id = (select auth.uid()));
create policy record_own_practice on public.practice_seen for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active and p.role = 'learner'
  ) and exists (
    select 1 from public.questions q where q.id = practice_seen.question_id
      and not q.is_archived and q.workflow->>'status' = 'published'
  ));

create index if not exists answered_by_learner on public.test_attempt_items(user_id, question_id)
  where is_answered;

-- Apply history filters before ordering and limiting, respecting existing RLS policies.
create view public.practice_pool with (security_invoker = true) as
select q.id, q.kind, q.level, q.difficulty, q.syllabus, q.texts, q.answer,
       q.question_data, q.source, q.previous_year, q.tags, random() as shuffle_key,
       v.question_id is not null as is_in_vault,
       v.is_resolved is false as unresolved,
       not exists (select 1 from public.practice_seen p
                   where p.user_id = (select auth.uid()) and p.question_id = q.id)
       and not exists (select 1 from public.test_attempt_items t
                       where t.user_id = (select auth.uid()) and t.question_id = q.id and t.is_answered)
       as unseen
from public.questions q
left join public.mistake_vault v on v.user_id = (select auth.uid()) and v.question_id = q.id
where not q.is_archived and q.workflow->>'status' = 'published';
revoke all on public.practice_pool from anon;
grant select on public.practice_pool to authenticated;
commit;
