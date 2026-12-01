# Places overview: design

Approved by Nikita, December 1, 2026, at 15:43, to build before the fair.

## Why

Feedback on v2:
- remove some of the container outlines, so it feels less like a box in a box
- the visuals should show the containers
- a bird's-eye view of everything, with the backpack in one quadrant and the desk in another

Nikita picked mockup B, "quadrants of colour", from three. The others were a room map from
above and containers that open.

## Decided by Nikita

- Mockup B. The main screen shows every place as a field of colour with its container drawn.
  Picking one opens that place.
- Built today, before the fair, by 5:00. If it isn't live and passing every test by then, it
  is reverted and the tabs stay.

## The design

- **Approach (my call, given the time).** The place tabs become the quadrants. They're the
  same tabs underneath, drawn two ways:
  - **The overview:** two per row, each a field of colour with its container, the name, a
    count line and the first few item icons. "Add a place" is a field of its own.
  - **Inside a place:** a compact strip above the place, so another place is one tap away.
    That's my call, from the strip question.

  The tests, keyboard use and "Add a place" keep working. A separate overview page would mean
  rewriting navigation and most tests.
- **The overview is shown** at `/inventory` with no `place` in the URL, and after
  "All places". A link or reload with `?place=` opens that place, as now.
- **A place's type is guessed from its name** (`lib/places.ts`): backpack, desk, shelf, pouch,
  or box for anything else. When more than one type word appears, the last one wins, as with
  item types. There's no database change and no new question when adding a place. Picking the
  type comes later.
- **The colour comes from the type:**
  - backpack: blush
  - desk: butter
  - shelf: mint
  - pouch: lilac
  - box: sand
- **The place screen** has a band in the place's colour along the top: its drawing, its name,
  "All places" and the existing ⋯ options. The item list and the item panel lose their ink
  outlines, and are set apart by paper, soft shadows and space.
- **On a phone,** the overview keeps two columns, each field shorter.

## Not today

- the zoom animation between the overview and a place
- choosing a place's type, which needs a new column
- restyling dialogs, which float over the page and keep their edge
- drawing the room as a map (A) or opening containers (C)

## Left to the builder

- the drawings, ported from the mockups' style
- which words count for each type
- the spacing and the count line's wording
