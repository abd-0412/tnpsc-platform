begin;
-- Admin-only summary. No individual attempts, learner IDs or small cohorts are returned.
create function public.question_difficulty_summary(ids text[])
returns table(question_id text, samples bigint, correct bigint)
language sql stable security definer set search_path = ''
as $$
  with first_answers as (
    select distinct on (t.question_id,t.user_id) t.question_id, t.is_correct
    from public.test_attempt_items t
    join public.profiles learner on learner.id=t.user_id and learner.role='learner'
    where t.question_id = any(ids) and cardinality(ids) between 1 and 25
      and t.is_answered and t.is_correct is not null
      and exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_active)
    order by t.question_id,t.user_id,t.created_at,t.id
  )
  select f.question_id, count(*), count(*) filter (where f.is_correct)
  from first_answers f group by f.question_id having count(*) >= 20
$$;
revoke all on function public.question_difficulty_summary(text[]) from public, anon;
grant execute on function public.question_difficulty_summary(text[]) to authenticated;
commit;
