begin;
insert into auth.users(id,email,email_confirmed_at) values('f6000000-0000-4000-8000-000000000001','submission-owner@example.invalid',now()),('f6000000-0000-4000-8000-000000000002','submission-other@example.invalid',now());
do $$ declare owner uuid:='f6000000-0000-4000-8000-000000000001';other_id uuid:='f6000000-0000-4000-8000-000000000002';key uuid:='f6000000-0000-4000-8000-000000000010';doc jsonb;q public.quotes;changed jsonb;begin
 doc:=jsonb_build_object('id','f6000000-0000-4000-8000-000000000011','customer_id',owner,'email','submission-owner@example.invalid','product','Link lifecycle fixture','url','https://www.amazon.com/dp/BUYAMTEST','quantity',1,'variation','New','address','Synthetic test address','access_hash',repeat('a',64),'created_at',now(),'status','requested','state_version',0,'revision',0,'revisions','[]'::jsonb,'conversation','[]'::jsonb,'delivery','{"recipient_name":"Test Recipient","phone":"+2348012345678","state":"Lagos","city":"Ikeja","address_line":"14 Synthetic Example Street","country":"NG"}'::jsonb);
 perform public.submit_quotation(owner,key,repeat('b',64),doc);
 select * into q from public.quotes where id=(doc->>'id')::uuid;
 if q.access_expires_at<>q.created_at+interval '7 days' then raise exception 'Original link expiry missing';end if;
 begin perform public.revoke_quote_links(q.id,other_id,0);raise exception 'Non-owner revoked links';exception when raise_exception then if sqlerrm<>'Quotation not found' then raise;end if;end;
 begin perform public.revoke_quote_links(q.id,owner,1);raise exception 'Stale version revoked links';exception when sqlstate 'PT409' then null;end;
 -- A capability must be checked at the final commit even if it passed an earlier read.
 update public.quotes set access_expires_at=clock_timestamp()-interval '1 second' where id=q.id;
 select * into q from public.quotes where id=q.id;
 changed:=jsonb_build_array(jsonb_build_object('expected',q.state_version,'record',to_jsonb(q)||jsonb_build_object('state_version',q.state_version+1),'link_hash',q.access_hash));
 begin perform public.commit_workflow((select version from public.workflow_settings where id=true),changed,'[]',null,'[]','[]',null);raise exception 'Expired capability committed';exception when raise_exception then if sqlerrm<>'Quotation link unavailable' then raise;end if;end;
 perform public.revoke_quote_links(q.id,owner,0);
 perform public.revoke_quote_links(q.id,owner,0);
 select * into q from public.quotes where id=q.id;
 if q.links_revoked_at is null or q.state_version<>1 then raise exception 'Revocation is missing or non-idempotent';end if;
 if (select count(*) from public.audit_events where quote_id=q.id and action='quote.links_revoked')<>1 then raise exception 'Revocation audit mismatch';end if;
 changed:=jsonb_build_array(jsonb_build_object('expected',q.state_version,'record',to_jsonb(q)||jsonb_build_object('state_version',q.state_version+1),'link_hash',q.access_hash));
 begin perform public.commit_workflow((select version from public.workflow_settings where id=true),changed,'[]',null,'[]','[]',null);raise exception 'Revoked capability committed';exception when raise_exception then if sqlerrm<>'Quotation link unavailable' then raise;end if;end;
end $$;
set local role authenticated;
do $$ begin
 begin perform public.revoke_quote_links(null,null,null);raise exception 'Browser invoked internal RPC';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 begin perform public.revoke_quote_links(null,null,null);raise exception 'Anonymous invoked internal RPC';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
