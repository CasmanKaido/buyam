begin;
-- All mutations below roll back, including temporary counter resets.
select pg_advisory_xact_lock(481237,hashtext('provider'));
select pg_advisory_xact_lock(481237,hashtext('import'));
select pg_advisory_xact_lock(481237,hashtext('quote'));
delete from public.usage_counters;
do $$ declare actor uuid:=gen_random_uuid();r jsonb;before_count integer;begin
 for i in 1..10 loop r:=public.consume_usage('import',actor);if not (r->>'allowed')::boolean then raise exception 'Early import denial';end if;end loop;
 select used into before_count from public.usage_counters where action='import' and subject='global';
 r:=public.consume_usage('import',actor);if (r->>'allowed')::boolean or (r->>'retry_after')::integer<1 then raise exception 'Import limit missing';end if;
 if (select used from public.usage_counters where action='import' and subject='global')<>before_count then raise exception 'Denial charged global allowance';end if;
 r:=public.consume_usage('import',gen_random_uuid());if not (r->>'allowed')::boolean then raise exception 'Account quota not isolated';end if;
 update public.usage_counters set started=started-86400 where action='import' and subject=actor::text;
 r:=public.consume_usage('import',actor);if not (r->>'allowed')::boolean then raise exception 'Expired window not reset';end if;
 r:=public.consume_usage('provider',actor,0);if (r->>'allowed')::boolean then raise exception 'Disabled provider spent allowance';end if;
 r:=public.consume_usage('provider',actor,1);if not (r->>'allowed')::boolean then raise exception 'Initial provider attempt denied';end if;
 r:=public.consume_usage('provider',gen_random_uuid(),1);if (r->>'allowed')::boolean then raise exception 'Global provider cap bypassed';end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform used from public.usage_counters;raise exception 'Customer read counters';exception when insufficient_privilege then null;end;
 begin perform public.consume_usage('import',gen_random_uuid());raise exception 'Customer invoked quota RPC';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform used from public.usage_counters;raise exception 'Anonymous read counters';exception when insufficient_privilege then null;end;
 begin perform public.consume_usage('provider',gen_random_uuid());raise exception 'Anonymous invoked quota RPC';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
