-- Only public competition team labels belong here. No account or training data.
begin;
create table public.hub_team_directory (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 0 check(revision >= 0),
  aliases jsonb not null default '[]'::jsonb check(jsonb_typeof(aliases)='array')
);
alter table public.hub_team_directory enable row level security;
revoke all on public.hub_team_directory from public, anon, authenticated;
insert into public.hub_team_directory(singleton) values(true);

create function public.read_hub_teams() returns jsonb
language sql stable security definer set search_path = ''
as $fn$
 select jsonb_build_object('version',2,'revision',revision,'aliases',aliases)
 from public.hub_team_directory where singleton;
$fn$;

create function public.save_hub_teams(expected_revision integer, changes jsonb) returns integer
language plpgsql security definer set search_path = ''
as $fn$
declare
 new_revision integer;
 allowed constant text[] := string_to_array('서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주 미확인',' ');
begin
 if auth.uid() is null or public.is_admin() is not true then
  raise exception 'ADMIN_REQUIRED' using errcode='42501';
 end if;
 if jsonb_typeof(changes) is distinct from 'array' or octet_length(changes::text)>1000000 then
  raise exception 'INVALID_DIRECTORY';
 end if;
 if exists (
  select 1 from jsonb_array_elements(changes) as a(v)
  where jsonb_typeof(v) is distinct from 'object'
     or jsonb_typeof(v->'original') is distinct from 'string'
     or jsonb_typeof(v->'display') is distinct from 'string'
     or coalesce(v->>'region','') <> all(allowed)
     or coalesce(v->>'targetRegion','') <> all(allowed)
     or length(btrim(v->>'original')) not between 1 and 250
     or length(v->>'display') not between 1 and 70 or btrim(v->>'display')=''
     or (v->>'display') ~ '[[:cntrl:]<>]'
     or (v - array['original','display','region','targetRegion']) <> '{}'::jsonb
 ) or exists (
  select 1 from jsonb_array_elements(changes) as a(v)
  group by v->>'region',v->>'original' having count(*)>1
 ) then raise exception 'INVALID_DIRECTORY'; end if;
 update public.hub_team_directory set aliases=changes,revision=revision+1
 where singleton and revision=expected_revision returning revision into new_revision;
 if not found then raise exception 'DIRECTORY_CONFLICT'; end if;
 return new_revision;
end;
$fn$;
revoke all on function public.read_hub_teams() from public,anon,authenticated;
revoke all on function public.save_hub_teams(integer,jsonb) from public,anon,authenticated;
grant execute on function public.read_hub_teams() to anon,authenticated;
grant execute on function public.save_hub_teams(integer,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
