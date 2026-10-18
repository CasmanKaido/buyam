begin;
alter table public.orders drop constraint live_orders_unpaid;
alter table public.orders add constraint live_orders_unpaid check ((
  document->>'payment' = 'not_started' and document->>'sample_paid' = 'false'
  and document->>'stage' in ('awaiting_payment','awaiting_acceptance','cancelled')
  and coalesce(jsonb_array_length(document->'payment_attempts'),0)=0
  and document->'refund' is null
) is true);
alter table public.orders drop constraint order_identity;
alter table public.orders add constraint order_identity check ((
  (document->>'id')::uuid=id and (document->>'quote_id')::uuid=quote_id
  and (document->>'customer_id')::uuid=customer_id and (document->>'version')::integer=version
) is true);
commit;
