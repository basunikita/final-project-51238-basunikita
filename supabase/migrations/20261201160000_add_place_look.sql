-- A place's own drawing and colour on the overview, chosen with Change look.
-- Null means the app guesses the look from the place's name, as before.
-- The existing update policy covers these columns, because policies apply to
-- whole rows, and signed-in people already have UPDATE on places.
alter table public.places
  add column art text check (art in ('backpack', 'desk', 'shelf', 'pouch', 'box')),
  add column colour text check (colour in ('blush', 'butter', 'mint', 'lilac', 'sand', 'sky'));

-- So the API sees the new columns straight away.
notify pgrst, 'reload schema';
