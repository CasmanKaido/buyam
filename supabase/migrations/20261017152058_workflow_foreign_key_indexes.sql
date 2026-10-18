begin;
create index audit_events_actor on public.audit_events(actor_id);
create index audit_events_quote on public.audit_events(quote_id);
create index email_outbox_quote on public.email_outbox(quote_id);
create index quotes_order on public.quotes(order_id);
create index quotes_approver on public.quotes(approved_by);
create index rate_history_actor on public.rate_history(actor_id);
create index staff_activity_actor on public.staff_activity(actor_id);
commit;
