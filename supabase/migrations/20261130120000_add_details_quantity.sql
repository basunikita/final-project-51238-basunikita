-- details holds one item's details for its type, as short slugs ({"size": "a5"}).
-- The app checks every key and value; the database only keeps it a small object.
alter table public.items
  add column details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 2048),
  add column quantity integer not null default 1
    check (quantity between 1 and 99);
