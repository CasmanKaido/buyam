begin;
insert into auth.users(id,email,email_confirmed_at) values('f9000000-0000-4000-8000-000000000001','package-staff@example.invalid',now()),('f9000000-0000-4000-8000-000000000002','package-customer@example.invalid',now());
insert into public.staff_roles(user_id,role) values('f9000000-0000-4000-8000-000000000001','staff');
insert into public.quotes(id,customer_id,email,product,url,quantity,address,access_hash,status,revision,total_minor,expires_at,items,shipping)
values('f9000000-0000-4000-8000-000000000003','f9000000-0000-4000-8000-000000000002','package-customer@example.invalid','Synthetic package','https://www.amazon.com/dp/B0BUYAM001',2,'Synthetic address',repeat('a',64),'approved',1,10000,now()+interval '1 day',
 '[{"product":"Synthetic package","url":"https://www.amazon.com/dp/B0BUYAM001","variation":"Black","quantity":2}]',
 '{"lines":[{"weight_kg":1.2,"length_cm":30,"width_cm":20,"height_cm":10,"quantity":2}]}');
set local role service_role;
do $$ declare ident jsonb:=jsonb_build_object('key',repeat('f',64),'product_url','https://www.amazon.com/dp/B0BUYAM001','variation','Black');p public.product_packages;begin
 begin perform public.write_product_package('f9000000-0000-4000-8000-000000000002','save','f9000000-0000-4000-8000-000000000003',0,0,null,ident,'Measured standard unit');raise exception 'Customer saved package';exception when raise_exception then if sqlerrm<>'Staff required' then raise;end if;end;
 select * into p from public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,0,null,ident,'Measured standard unit');
 if p.version<>1 or p.weight_kg<>1.2 or p.source_revision<>1 or p.expires_at>p.verified_at+interval '90 days' then raise exception 'Wrong saved source';end if;
 if (select count(*) from public.product_package_events where package_key=p.key)<>1 then raise exception 'Audit missing';end if;
 begin perform public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,0,null,ident,'Measured standard unit');raise exception 'Concurrent create accepted';exception when sqlstate 'PT409' then null;end;
 begin perform public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,1,1,ident,'Measured standard unit');raise exception 'Stale quote accepted';exception when sqlstate 'PT409' then null;end;
 begin perform public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,0,1,ident||'{"variation":"White"}'::jsonb,'Measured standard unit');raise exception 'Wrong variant accepted';exception when raise_exception then if sqlerrm<>'Invalid package identity' then raise;end if;end;
 select * into p from public.write_product_package('f9000000-0000-4000-8000-000000000001','deactivate','f9000000-0000-4000-8000-000000000003',0,0,1,ident,'');
 if p.active or p.version<>2 then raise exception 'Deactivation failed';end if;
 select * into p from public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,0,2,ident,'Rechecked standard box');
 if not p.active or p.version<>3 then raise exception 'Reverification failed';end if;
 if (select count(*) from public.product_package_events where package_key=p.key)<>3 then raise exception 'Audit versions missing';end if;
 update public.quotes set status='requested' where id='f9000000-0000-4000-8000-000000000003';
 begin perform public.write_product_package('f9000000-0000-4000-8000-000000000001','save','f9000000-0000-4000-8000-000000000003',0,0,3,ident,'Measured standard unit');raise exception 'Unapproved source accepted';exception when raise_exception then if sqlerrm<>'Verified approved package required' then raise;end if;end;
end $$;
set local role authenticated;
do $$ begin begin perform * from public.product_packages;raise exception 'Customer read private profiles';exception when insufficient_privilege then null;end;begin perform public.write_product_package(null,'save',null,0,0,null,'{}','');raise exception 'Public invoked package RPC';exception when insufficient_privilege then null;end;end $$;
set local role anon;
do $$ begin begin perform * from public.product_package_events;raise exception 'Anonymous read audit';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
