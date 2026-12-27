begin;
alter table public.delta_qa_reports add column if not exists resolution_history jsonb not null default '[]'::jsonb;
create or replace function public.delta_review_reports(p_ids uuid[],p_seen timestamptz[],p_status text,p_note text)
returns boolean language plpgsql security definer set search_path=pg_catalog,public
as $$
declare affected integer;
begin
 if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('open','resolved') or coalesce(cardinality(p_ids),0) not between 1 and 100
 or cardinality(p_seen) is distinct from cardinality(p_ids) or char_length(coalesce(btrim(p_note),'')) not between 1 and 500 then raise exception 'Invalid review'; end if;
 update public.delta_qa_reports r set status=p_status,
 resolution_history=r.resolution_history||jsonb_build_array(jsonb_build_object('at',now(),'status',p_status,'note',btrim(p_note)))
 from unnest(p_ids,p_seen) as x(id,seen)
 where r.id=x.id and r.last_seen_at=x.seen and r.status<>p_status;
 get diagnostics affected=row_count;
 if affected<>cardinality(p_ids) then raise exception 'Reports changed'; end if;
 return true;
end $$;
revoke all on function public.delta_review_reports(uuid[],timestamptz[],text,text) from public,anon,authenticated;
grant execute on function public.delta_review_reports(uuid[],timestamptz[],text,text) to authenticated;
commit;
