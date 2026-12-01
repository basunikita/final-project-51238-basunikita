# Stationery Inventory v2: design

Due Tuesday, December 1, 2026, at 5:30 PM, with a live demo at the project fair in class that day
(handout: `Design, Build, Ship - Project v2.pdf`). Extension days can't be used. v1 is live at
https://final-project-51238-basunikita.vercel.app, and its design is
`docs/superpowers/specs/2026-11-16-stationery-inventory-v1-design.md`.

## Intent

v2 starts from Isha's test of v1 (`docs/v2-plan.md`). Nikita chose to lead the fair demo with
Isha's asks, not with the game feel:

- Typing every name by hand was the most tedious part, so v2 suggests known products as you type
  and fills in what it can.
- Isha asked for details (colour and size for pens, ruling and size for notebooks) and a quantity.
- The design was good and adding took few clicks, so v2 must keep the add path that short.

Those asks also finish the proposal's main promise, "Do I already have this?". It's the origin
story told as a demo: you're in a shop about to buy another A5 spiral notebook, you check, and the
app says you already have one on your bookshelf. The check needs details to match on, which is why
v1 left it out.

The focus is Design, so the graders hold the interface to a higher standard: visual design, flows,
states and accessibility.

## Goals

1. **Details per type**, from the proposal's table, all optional:
   - **Notebook:** size, ruling, binding, paper thickness, fountain-pen friendly
   - **Pen:** type, tip size, ink colour, refillable
   - **Pencil:** type, lead size, hardness
   - **Highlighter:** colour, tip shape, type, smears ink
2. **Quantity:** one item with a count. Three of the same pen are one row showing ×3.
3. **Autocomplete on the item name**, from a starter list of known products plus the person's own
   logged items. Picking a suggestion fills in the name, type and details. A name with a type word
   in it ("gel pen", "A5 notebook") sets the type even without a match.
4. **"Do I already have this?"** in two places (Nikita picked 2C in the mockups):
   - a header button that opens the check: pick a type and any details, and see how many you
     already have and where;
   - the same count line inside the add form, so duplicates show up while logging at home too.
   No warning in either, because stocking up is sometimes the point (Isha, in the proposal
   interview).
5. **A design pass on every page** at 390 and 1440 px, with loading, empty and error states
   designed, as the handout asks.
6. **The handout's write-ups:** a security pass (what was checked, found and fixed, including a
   review by a fresh session) and "What changed since v1, and why".
7. **Three small fixes from v1's review** (they're in `docs/v2-plan.md`):
   - clicking another item while a form has unsaved changes asks first;
   - "Sign in again" opens in a new tab, so typed values survive;
   - saving something that was deleted on another device says so, instead of "Couldn't save. Try
     again." forever.

## Non-goals

- **Recognising products from a photo.** The proposal leaves out photo scanning, and
  `docs/v2-plan.md` puts it after v2.
- **Feel ratings, illustrated places and the bag-opening animation.**
- **"Move to…" with its animation.** It's in only if everything above is done and deployed with
  time left. Moving still works through the edit form.
- **GitHub issues for the plan.** The handout suggests them but doesn't require them, and the `gh`
  tool isn't available here. Nikita can make them by hand if wanted.

## Anti-goals

- Adding an item turns into a long form. Isha praised the few clicks.
- The check feels like a warning or a scolding.
- Anyone can see or change someone else's items. The v1 privacy tests keep passing.
- The proposal page or v1's flows break.

## Approaches

Nikita approved these picks after seeing the alternatives.

**Where the details live.**
- **Picked: one `details` field (Postgres `jsonb`) on each item**, holding only that type's
  details, plus a `quantity` column. One small migration, and a new detail later is a code change.
  The server action checks every key and value; the database checks it's a small object.
- *Not picked:* a column per detail (about 16 mostly empty columns; every new detail needs a
  migration), or a table per type (four more tables, each needing grants and row-level security,
  and joins on every load).

**Where the known products live.**
- **Picked: a file in the repo, `lib/products.ts`.** Nikita checks it as a plain list,
  suggestions appear instantly, and there's nothing new to secure.
- *Not picked:* a shared Supabase table (editable without a deploy, but it needs its own read
  policy and a round trip for suggestions).

**The autocomplete control.**
- **Picked: a custom combobox** following the WAI-ARIA combobox pattern, with each suggestion
  showing its icon and details.
- *Not picked:* the browser's `<datalist>` (free and accessible, but it can't show icons or
  details, and it looks different in every browser).

**Where the check runs.** In the browser, over the stash that's already loaded. No new query, and
row-level security already limits the stash to the person's own items.

## Data model

One new migration, `supabase/migrations/<version>_add_details_quantity.sql`. Nikita runs it in the
Supabase SQL editor, as in v1.

```sql
alter table public.items
  add column details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 2048),
  add column quantity integer not null default 1
    check (quantity between 1 and 99);
```

Existing rows get empty details and a quantity of 1. Row-level security, grants and policies don't
change. The insert and update policies already cover every column.

**The detail values** live in `lib/inventory.ts`, next to `KINDS`. Each detail is a short list to
pick from, so the check can match on it. All the value lists are *my call*. Approving this doc
approves them, because slice 1 starts writing them to the database:

| Type | Detail (key) | Values |
|---|---|---|
| Notebook | Size (`size`) | Pocket, A6, B6, A5, B5, A4 |
| | Ruling (`ruling`) | Lined, Grid, Dot, Blank |
| | Binding (`binding`) | Spiral, Sewn, Stapled, Glued, Ring |
| | Paper (`paper`) | Thin (under 70 gsm), Medium (70–100 gsm), Thick (over 100 gsm) |
| | Fountain-pen friendly (`fountainPen`) | Yes, No |
| Pen | Type (`penType`) | Ballpoint, Gel, Rollerball, Fountain, Fineliner, Brush |
| | Tip (`tip`) | Extra fine (0.38 or less), Fine (0.5), Medium (0.7), Broad (1.0 or more) |
| | Ink colour (`ink`) | Black, Blue, Red, Green, Purple, Pink, Orange, Brown |
| | Refillable (`refillable`) | Yes, No |
| Pencil | Type (`pencilType`) | Wooden, Mechanical, Coloured |
| | Lead size (`lead`) | 0.3, 0.5, 0.7, 0.9, 2.0 mm |
| | Hardness (`hardness`) | 4H, 2H, H, HB, B, 2B, 4B, 6B |
| Highlighter | Colour (`colour`) | Yellow, Pink, Orange, Green, Blue, Purple |
| | Tip (`hlTip`) | Chisel, Bullet, Dual |
| | Type (`hlType`) | Liquid, Gel, Dry |
| | Smears ink (`smears`) | Yes, No |

Stored values are short stable slugs (`a5`, `grid`); labels come from the lists. A detail that
isn't set is absent from the object. Changing an item's type drops the details that don't belong
to the new type.

## Screens and flows

The mockups Nikita picked are in `.superpowers/brainstorm/89629-1796078204/content/v2-add-and-check.html`
(git-ignored): option 1B for the form and 2C for the check.

### The add and edit form (1B: details tucked away)

The order, top to bottom: Name (with autocomplete), Type, Details, then State and How many on
one row, then Save and Cancel. Editing adds Place, as in v1.

- **Details** is one line summarising what's set ("A5 · Grid · Spiral", or "None yet") with an
  **Edit** button that opens the chip rows for the current type. Each row is one detail. Tapping
  a chip picks it, and tapping the picked chip again clears it. It's operable by keyboard, and
  each row is a labelled group a screen reader announces.
- **How many** is a stepper (− 1 +) from 1 to 99, also typeable.
- **The duplicate line** (from 2C) appears above Save once the name matches an existing item or
  at least one detail is set: "You have 2 like this: 1 in Bookshelf, 1 in Work backpack." It's
  mint and calm, not a warning, and it's announced politely to screen readers. When editing, the
  item itself doesn't count.
- **Adding to one you already have** (Nikita's pick): when the place you're adding to already has
  an item like this one, the duplicate line gets a button, "Add 1 to that one". It reads "Add 3"
  when How many is 3. Pressing it raises that item's count by How many instead of saving a new row,
  closes the form, and selects that item. Save still makes a new row, for when a separate one is
  meant.
  - *My calls:* "like this one" means the same type, the same name (ignoring case and extra
    spaces), the same state, and no detail set on both with different values. When several items
    qualify, it's the one listed first. Adding doesn't change that item's details. The button
    doesn't show when the count would go past 99, and it's only in the add form, not in Edit.
  - If that item was changed or deleted somewhere else in the meantime, the "changed somewhere
    else" message from the small fixes shows, and nothing is saved.
- The form keeps v1's rules: Notebook is the default type, Save disables while saving, and errors
  keep what was typed.

### Autocomplete

- **Sources:** the starter list in `lib/products.ts`, plus the distinct names (with their type and
  details) of the person's own items. If one of the person's items has the same name as a starter
  product, the two merge into one suggestion: the person's details win wherever they're set, and the
  starter product fills in the rest. Items logged in v1 have no details, so they don't hide the
  starter product's details. *(My call.)*
- **Matching:** case-insensitive. Every typed word must be the start of a word in the suggestion
  ("mnemo", "a5 spi"). Show up to 6 suggestions, the person's own items first. Each shows its
  icon, its name, and a meta line with its type and details.
- **Picking** fills in the name, type and details. It doesn't change state, place or quantity.
- **Keys:** Down and Up move through the suggestions, Enter picks the highlighted one (Enter with
  the list closed submits the form, as before), Escape closes the list, and a click picks.
- **Guessing the type:** in the add form, until the person picks a type themselves, a type word in
  the name sets the type. For example "pen", "gel", "ballpoint", "fountain", "rollerball" and
  "fineliner" mean a pen; "notebook", "journal" and "spiral" mean a notebook; "pencil" and
  "mechanical" mean a pencil; "highlighter" and "mildliner" mean a highlighter. The full word list
  is the builder's.
- **The starter list** is drafted in `docs/superpowers/specs/2026-11-30-starter-products.md`: 50
  well-known products across the four types, with only the details I'm sure of. Nikita checks it
  while the first slices are built, and slice 3 copies the checked list into `lib/products.ts`.

### "Do I already have this?" (2C: in the header, and in the form)

- **The button:** "Do I have this?" in the inventory header, next to the account menu, on every
  inventory screen.
- **The check:** a modal dialog (a native `<dialog>`), full-screen on a phone. Escape or Close
  goes back, and focus returns to the button.
  - The heading: "Do I already have this?"
  - A **Name** field with the same autocomplete. Picking a product fills the type and details
    below. In a shop, this is the fast path.
  - The four **type** tiles, then the **detail chips** for that type, all optional.
  - The **result**, which updates live: a big count line ("2 like this") and the places
    ("1 in Bookshelf, 1 in Work backpack"), then the matching items as rows with icon, name,
    place, state and ×quantity. Clicking a row closes the dialog and selects that item in its
    tab.
- **The matching rule** is one function shared by the dialog and the form, *my call*. An item is
  like the query when it has the same type and either of these holds:
  - it has the same name (ignoring case and extra spaces);
  - every detail set in the query has the same value on the item. With no details and no name,
    every item of the type matches, so the result is "You have 5 notebooks: …".

  Items with a detail left blank don't match a query that sets that detail. Counts add up
  quantities, not rows.

  **Used-up items don't count**, because the question is whether you still have one to use. The
  dialog lists them separately under the matches ("Used up: 1 in Bookshelf"), and the form's line
  leaves them out. *(My call.)*
- **Items logged in v1** have no details, so only a name match finds them. Picking a product in
  the check's Name field sets the name too, so the shop path still finds a v1 "Mnemosyne A5 Spiral".
  Nikita can add details to the v1 items through Edit before the fair. There's no back-fill
  script, because one would touch other people's rows too. *(My call.)*
- **States:**
  - before a type is picked: "Pick what you're about to buy."
  - no match: "Nothing like this yet."
  - no places at all: "Your stash is empty. Add a place first." with a button that closes the
    dialog.
- **Copy, *my call*:** the proposal's "1 on your bookshelf, 1 in your bag" needs the right
  preposition for each place, and place names are the person's own. So v2 says
  "1 in Bookshelf, 1 in Work backpack".

### Everywhere items show

- **List rows** show ×N when the quantity is more than 1.
- **The inspect panel** shows the quantity and each detail that's set as label-value rows, which
  a screen reader reads in order.
- **Icons:** pen icons take their ink colour, and highlighter icons their colour, as the
  proposal's "item icons coloured like the real thing" asks. Everything else keeps v1's icons.
  *My call, and it's cheap.*

### The three small fixes

- **Unsaved changes:** clicking another item, switching tabs, or pressing Add while a form has
  unsaved changes shows an inline prompt in the form: "Discard your changes?" with Discard and
  Keep editing. An untouched form closes as in v1.
- **"Sign in again"** in the session-ended message opens in a new tab.
- **Changed elsewhere:** when a save or delete hits a row or place that no longer exists, the
  message is "This changed somewhere else. Reload to see the latest." with a Reload button.

## Visual design

v1's system carries over unchanged: the colour tokens, Fredoka and Nunito, windows with 3 px ink
borders and drop shadows, 2 px control borders, the graph-paper background, and the NEW badge.
New pieces reuse it:

- **Detail chips** use v1's `.chip`, with butter for the picked state.
- **The duplicate line** is a mint panel with an ink border.
- **The suggestion list** uses paper rows with a butter highlight, like the item list.
- **The header button** is a small blush button.

**The design pass** covers every page at 390 and 1440 px:

- home, sign-in and sign-up;
- the welcome panel, an empty place, the list and inspect panel, and the add and edit form with
  details open and closed;
- the check dialog in each of its states;
- loading and error screens.

For each, check the visual hierarchy, spacing and type, fix what's off, and keep screenshots for
"What changed".

## Constraints

Everything in v1's Constraints still holds:

- the stack and versions;
- keys only in `.env.local`, and no agent reads `.env*`;
- no service-role key;
- no `user_id` filters in code;
- installs only through IMC's mirror;
- commit and push only when Nikita says so;
- free tiers, and no model calls.

On top of that:

- **Testing locally:** run `next start -H localhost`, never on `127.0.0.1` (Clerk's middleware
  proxies to localhost).
- **Live tests:** run `E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npm run e2e`.
- **Time:** about 24 hours, and the fair is the deadline. Each slice is deployed when it works, so
  something demo-able is live at every point.
- **New dependencies:** none are expected. The combobox, chips, stepper and dialog are built
  in-house. If an install turns out to be needed, it goes through IMC's mirror.

## Order of work

Each slice is committed, pushed (when Nikita says so), and checked live.

1. **Details and quantity in the data:** the migration (Nikita runs it), the types and checks in
   `lib/inventory.ts` with unit tests, and the server actions accepting and validating `details`
   and `quantity`.
2. **The form and the display:** the Details disclosure with chips, the How many stepper, the
   inspect panel rows, ×N in the list, and the icon colours.
3. **Autocomplete:** `lib/products.ts` drafted and checked by Nikita, the combobox, and type
   guessing.
4. **"Do I already have this?":** the matching function with unit tests, the header dialog, and
   the line in the form with its "Add 1 to that one" button.
5. **The three small fixes.**
6. **The design pass** at 390 and 1440 px, then **the security pass** (the handout's checklist,
   `/security-review`, and a fresh-session review), then the **"What changed" write-up**. Then an
   agent walkthrough as a new person.
7. **If there's time:** "Move to…" with its animation.

If time runs short, cut from the bottom: "Move to…", then the type guessing, then the three small
fixes. Details, quantity, autocomplete, the check, the design pass, the security pass and the
write-ups are never cut, because the handout requires the last three and the first four are the
demo. *(My call.)*

**Tests:**
- unit tests for detail checking, type guessing, suggestion matching and the matching rule;
- e2e tests for adding an item with a suggestion and details, the check finding it, "Add 1 to that
  one" raising the count instead of adding a row, and quantity surviving a reload;
- v1's six e2e tests keep passing, locally and live.

## Write-ups

- `docs/what-changed.md`: what changed since v1, and why, tied to Isha's notes and the review
  findings, with before and after screenshots from the design pass.
- `docs/security-pass.md`: the handout's checklist item by item (signed-in checks on every data
  path, grants and row-level security on both tables, keys and the deny rule, and no model calls,
  so no rate limit or token cap is needed), plus the fresh-session review's findings and what was
  fixed.
- The README links both.

## Left to the builder

Component structure, the exact chip and stepper markup, the type-guess word list, the copy wording
not fixed above, test layout, and the starter list's products (Nikita checks them).

## After the build (Nikita)

- Show v2 to people again before the fair, and write down where they got stuck. Then add it to
  "What changed".
- Practise the demo. One possible story: log a notebook with autocomplete, then use "Do I have
  this?" as if in a shop.
- Submit the live URL, the GitHub link and the security pass in Google Classroom.
