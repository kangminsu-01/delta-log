-- Alternative to provision_qa.mjs, after explicitly creating the five QA Auth users.
-- Run only after 20261224_delta_qa.sql. Does not alter members, training data or auth credentials.
begin;
do $$
declare matching int;
begin
 select count(*) into matching from auth.users
 where lower(email) in ('delta-qa-01@example.com','delta-qa-02@example.com','delta-qa-03@example.com','delta-qa-04@example.com','delta-qa-05@example.com')
 and email_confirmed_at is not null;
 if matching<>5 then
  raise exception 'Create and confirm all five reserved QA accounts before enrollment';
 end if;
 insert into public.delta_qa_accounts(user_id,persona)
 select u.id,x.persona
 from (values
  ('delta-qa-01@example.com','onboarding'),
  ('delta-qa-02@example.com','speed'),
  ('delta-qa-03@example.com','longtime'),
  ('delta-qa-04@example.com','international'),
  ('delta-qa-05@example.com','sync')
 ) x(email,persona)
 join auth.users u on lower(u.email)=x.email
 on conflict do nothing;
 if (select count(*) from public.delta_qa_accounts q join auth.users u on u.id=q.user_id
     where (lower(u.email),q.persona) in (
       ('delta-qa-01@example.com','onboarding'),('delta-qa-02@example.com','speed'),
       ('delta-qa-03@example.com','longtime'),('delta-qa-04@example.com','international'),
       ('delta-qa-05@example.com','sync')
     ))<>5 then
  raise exception 'Existing QA roster does not match manual account IDs; enrollment rolled back';
 end if;
end $$;
commit;
