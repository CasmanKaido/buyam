begin;
insert into auth.users(id,email,email_confirmed_at) values('f7000000-0000-4000-8000-000000000001','pagination-owner@example.invalid',now()),('f7000000-0000-4000-8000-000000000002','pagination-other@example.invalid',now());
insert into public.quotes(id,customer_id,email,product,url,quantity,variation,address,access_hash,created_at,status,delivery)
select gen_random_uuid(),'f7000000-0000-4000-8000-000000000001','pagination-owner@example.invalid',case when n=127 then 'Oldest special item' else 'Ordinary item' end,'https://www.amazon.com/dp/BUYAMTEST',1,'New','Synthetic test address',repeat('a',64),now()-n*interval '1 second',case when n=127 then 'requested' else 'rejected' end,'{"recipient_name":"Test Recipient","phone":"+2348012345678","state":"Lagos","city":"Ikeja","address_line":"14 Synthetic Example Street","country":"NG"}' from generate_series(1,127)n;
insert into public.quotes(id,customer_id,email,product,url,quantity,variation,address,access_hash,created_at,status) values(gen_random_uuid(),'f7000000-0000-4000-8000-000000000002','pagination-other@example.invalid','Private other item','https://www.amazon.com/dp/BUYAMTEST',1,'New','Synthetic address',repeat('b',64),now(),'requested');
set local role service_role;
do $$ declare actor uuid:='f7000000-0000-4000-8000-000000000001';r jsonb;a jsonb;b jsonb;begin
 a:=public.browse_records('quotes',actor,false);b:=public.browse_records('quotes',actor,false,2);
 if (a->>'total')::integer<>127 or jsonb_array_length(a->'rows')<>25 or (a->>'pages')::integer<>6 then raise exception 'Page bounds wrong';end if;
 if exists(select 1 from jsonb_array_elements(a->'rows')x join jsonb_array_elements(b->'rows')y on x->>'id'=y->>'id') then raise exception 'Page overlap';end if;
 r:=public.browse_records('quotes',actor,false,6);if jsonb_array_length(r->'rows')<>2 or r#>>'{rows,1,product}'<>'Oldest special item' then raise exception 'Oldest request missing';end if;
 r:=public.browse_records('quotes',actor,false,1,'','requested');if (r->>'total')::integer<>1 then raise exception 'Status filtered after limit';end if;
 r:=public.browse_records('quotes',actor,false,1,'oldest item');if (r->>'total')::integer<>1 then raise exception 'Search filtered after limit';end if;
 r:=public.browse_records('quotes',actor,false,1,'Private other');if (r->>'total')::integer<>0 then raise exception 'Cross-account search leak';end if;
 r:=public.browse_records('quotes',actor,false,1,'pagination-owner@example.invalid');if (r->>'total')::integer<>0 then raise exception 'Customer email search leak';end if;
 r:=public.browse_records('quotes',actor,false,1,'%');if (r->>'total')::integer<>0 then raise exception 'Wildcard search expanded';end if;
 begin perform public.browse_records('quotes',actor,true);raise exception 'Customer got staff scope';exception when raise_exception then if sqlerrm<>'Staff required' then raise;end if;end;
 insert into public.staff_roles(user_id,role) values(actor,'staff');
 r:=public.browse_records('quotes',actor,true);if (r->>'total')::integer<>128 or (r#>>'{counts,requested}')::integer<>2 then raise exception 'Staff all-record counts wrong';end if;
end $$;
set local role authenticated;
do $$ begin begin perform public.browse_records('quotes',null,true);raise exception 'Customer invoked internal browse RPC';exception when insufficient_privilege then null;end;end $$;
set local role anon;
do $$ begin begin perform public.browse_records('orders',null,true);raise exception 'Anonymous invoked internal browse RPC';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
