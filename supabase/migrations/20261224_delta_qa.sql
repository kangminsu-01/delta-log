-- Optional activation, run once in the DELTA LOG project's SQL editor.
-- Existing members/training_data and source results are not modified.
begin;
create table if not exists public.delta_qa_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 persona text not null unique check (persona in ('onboarding','speed','longtime','international','sync')),
 created_at timestamptz not null default now()
);
alter table public.delta_qa_accounts enable row level security;
revoke all on public.delta_qa_accounts from public, anon, authenticated;
grant select,insert,update,delete on public.delta_qa_accounts to service_role;
create table if not exists public.delta_qa_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid references auth.users(id) on delete set null,
 app text not null check (app in ('HUB','LOG')),
 page text not null check (char_length(page) between 1 and 48),
 version text not null check (char_length(version) between 1 and 20),
 category text not null check (category in ('manual','automated')),
 message text not null check (char_length(message) between 5 and 1600),
 actor text not null default 'member',
 status text not null default 'open' check (status in ('open','resolved')),
 fingerprint text not null,
 occurrences integer not null default 1 check (occurrences>0),
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
create unique index if not exists delta_qa_reports_fingerprint on public.delta_qa_reports(reporter_id,fingerprint);
alter table public.delta_qa_reports enable row level security;
revoke all on public.delta_qa_reports from public, anon, authenticated;
grant select on public.delta_qa_reports to authenticated;
grant select,insert,update,delete on public.delta_qa_reports to service_role;
drop policy if exists delta_reports_admin_read on public.delta_qa_reports;
create policy delta_reports_admin_read on public.delta_qa_reports for select to authenticated using (public.is_admin() is true);
create or replace function public.delta_qa_persona()
returns text language sql stable security definer set search_path=pg_catalog,public
as $$ select persona from public.delta_qa_accounts where user_id=auth.uid() $$;
revoke all on function public.delta_qa_persona() from public,anon,authenticated;
grant execute on function public.delta_qa_persona() to authenticated;
create or replace function public.delta_submit_error(p_app text,p_page text,p_version text,p_category text,p_message text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public
as $$
declare u uuid:=auth.uid(); persona text; report_id uuid; fp text; body text:=btrim(p_message);
begin
 if u is null or not exists(select 1 from public.members where user_id=u and status='approved') then raise exception 'Approved member required' using errcode='42501'; end if;
 select q.persona into persona from public.delta_qa_accounts q where q.user_id=u;
 if p_category='automated' and persona is null then raise exception 'QA account required' using errcode='42501'; end if;
 if p_app is null or p_app not in ('HUB','LOG') or p_category is null or p_category not in ('manual','automated')
 or p_page is null or p_page !~ '^[A-Za-z0-9_-]{1,48}$'
 or p_version is null or p_version !~ '^[0-9]+[.][0-9]+[.][0-9]+$' or char_length(p_version)>20
 or body is null or char_length(body) not between 5 and 1600 then raise exception 'Invalid report'; end if;
 -- No direct insert access. Rate limit by approved account, including repeated reports.
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select count(*) from public.delta_qa_reports where reporter_id=u and last_seen_at>now()-interval '1 day')>=30
 then raise exception 'Report limit reached'; end if;
 fp:=md5(jsonb_build_array(p_app,p_page,p_version,p_category,body)::text);
 if exists(select 1 from public.delta_qa_reports where reporter_id=u and fingerprint=fp and last_seen_at>now()-interval '1 minute') then
  select id into report_id from public.delta_qa_reports where reporter_id=u and fingerprint=fp; return report_id;
 end if;
 insert into public.delta_qa_reports(reporter_id,app,page,version,category,message,actor,fingerprint)
 values(u,p_app,p_page,p_version,p_category,body,coalesce('qa:'||persona,'member'),fp)
 on conflict(reporter_id,fingerprint) do update set occurrences=public.delta_qa_reports.occurrences+1,last_seen_at=now(),status='open'
 returning id into report_id;
 return report_id;
end $$;
revoke all on function public.delta_submit_error(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.delta_submit_error(text,text,text,text,text) to authenticated;
create or replace function public.delta_set_report_status(p_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path=pg_catalog,public
as $$
begin
 if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin required' using errcode='42501'; end if;
 if p_status not in ('open','resolved') then raise exception 'Invalid status'; end if;
 update public.delta_qa_reports set status=p_status where id=p_id;
 return found;
end $$;
revoke all on function public.delta_set_report_status(uuid,text) from public,anon,authenticated;
grant execute on function public.delta_set_report_status(uuid,text) to authenticated;
commit;
