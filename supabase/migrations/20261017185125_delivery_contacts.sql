begin;
alter table public.quotes add column delivery jsonb;
-- NULL preserves historical requests. New application requests require validated contacts.
alter table public.quotes add constraint quote_delivery_shape check (delivery is null or (
 jsonb_typeof(delivery)='object' and delivery->>'country'='NG'
 and jsonb_typeof(delivery->'recipient_name')='string' and length(delivery->>'recipient_name') between 2 and 100
 and jsonb_typeof(delivery->'phone')='string' and delivery->>'phone' ~ '^\+234[789][0-9]{9}$'
 and jsonb_typeof(delivery->'state')='string' and delivery->>'state' in ('Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara')
 and jsonb_typeof(delivery->'city')='string' and length(delivery->>'city') between 2 and 100
 and jsonb_typeof(delivery->'address_line')='string' and length(delivery->>'address_line') between 5 and 400
 and delivery-array['recipient_name','phone','state','city','address_line','country']='{}'::jsonb
) is true);
comment on column public.quotes.delivery is 'Private validated Nigerian delivery contact. Exposed only through authorized server projections; NULL for legacy requests.';
revoke select(delivery),insert(delivery),update(delivery) on public.quotes from anon,authenticated;
commit;
