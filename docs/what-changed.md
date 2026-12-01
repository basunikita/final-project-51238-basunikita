# What changed since v1, and why

v1 went live on November 17, 2026. You could create places, log items with a name, type,
place and state, and browse them as tabs. Isha tried it on my laptop that day. v2 is what
I'm showing at the fair on December 1. The plan I wrote from Isha's test is in
[v2-plan.md](v2-plan.md), and the full design is in
[superpowers/specs/2026-11-30-stationery-inventory-v2-design.md](superpowers/specs/2026-11-30-stationery-inventory-v2-design.md).

The pictures are from the live site, with a test account holding a small stash. "Before"
is v1, taken just before v2 went up, and "after" is v2. Each set has a phone (390 px)
and a laptop (1440 px) version of every screen.

## From Isha's test

My notes from Isha's test, as I wrote them, and what v2 does about each.

> typing in all the names was quite manual, it would be nice to add a list of
> recognized/known products and have autocomplete for the product she is typing or
> somehow smartly recognize what it is

**Autocomplete.**
- As you type a name, v2 suggests known products from a starter list of 50 well-known
  notebooks, pens, pencils and highlighters, plus everything you've already logged.
  Your own items come first.
- Picking a suggestion fills in the name, the type and the details. Typing "mnemo" and
  tapping "Mnemosyne A5 Spiral" logs a notebook that's A5, grid and spiral.
- Without a suggestion, a type word in the name ("gel pen", "A5 notebook") still sets
  the type.

| v1 | v2 |
|---|---|
| ![v1 add form on a phone](screenshots/before/add-form-390.png) | ![v2 suggestions on a phone](screenshots/after/add-suggestions-390.png) |

> it would also be nice to add a feature where we take pictures of products and then can
> recognize what products are in the picture and put them all in an environment

**Add from photo, added on the morning of the fair.** It needed the known-product list
first, to match what the camera sees, so it came after the rest of v2.
- **Add from photo** sits next to Add item in each place. Take or pick a photo, and Claude
  reads it, with the four types, their details and the 50 known products to choose from.
- **What it found is a checklist, not saved yet.** You untick wrong guesses, correct a
  name ("Purple pen" to "Clear glitter pen"), set How many and pick the place. Then
  **Add 4 to Bookshelf** saves them all at once.
- **Guesses it isn't sure of start unticked,** marked "Not sure which". So do finds that
  look like something already in that place ("Like one here: Mnemosyne A5 Spiral"),
  because a photo of a shelf mostly shows things you've logged.
- **It's the app's first model call,** so it has a limit of 50 photos a day per person, a
  token cap and a spending limit (see [security-pass.md](security-pass.md)).

I didn't let it save straight into the list, because I couldn't measure how accurate it
is before the fair. The checklist works however accurate it turns out to be.

| Found in a photo (phone) | The same on a laptop |
|---|---|
| ![Add from photo on a phone](screenshots/after/photo-found-390.png) | ![Add from photo on a laptop](screenshots/after/photo-found-1440.png) |

The pictures use a drawn desk and the fixed answer the tests use. The live site sends the
real photo to Claude.

> adding attributes like color/size for pen or ruling/size for notebook would be good

**Details for each type.**
- **Notebooks:** size, ruling, binding, paper weight, fountain-pen friendly.
- **Pens:** type, tip, ink colour, refillable.
- **Pencils:** type, lead size, hardness.
- **Highlighters:** colour, tip, type, smears ink.

All of them are optional, picked from short lists of chips. They're tucked behind
**Edit** as one summary line ("Gel · Medium tip · Black ink · Refillable"), so the form
stays as short as v1's. A pen's icon takes its ink colour, and a highlighter's its
colour.

| Details open (phone) | The item afterwards (laptop) |
|---|---|
| ![v2 add form with details open](screenshots/after/add-form-details-390.png) | ![v2 inspect panel with details](screenshots/after/list-details-1440.png) |

> also adding a quantity field would be good

**How many.**
- Three of the same pen are one item marked ×3, not three rows. There's a − 1 + stepper
  next to State.
- Isha buys duplicates on purpose to stock up, so logging another of something you
  already have in that place offers **Add 1 to that one**, which raises its count.
  **Save** still makes a separate item.

> the design was good, relatively straightforward, minimal buttons to click through to
> add a product

**Kept.** The look, the tabs and the list-and-inspect screen are v1's. Every new field
is optional or filled in for you, and the details stay folded away until you want them.

## The proposal's promise: "Do I already have this?"

The proposal started from buying another A5 spiral notebook while a Mnemosyne one waited
on the bookshelf. v1 couldn't answer that, because it had no details to match on. v2 can:

- **Do I have this?** sits in the header next to your account. Type a name or pick a type
  and any details, and it tells you how many you have and where ("2 like this, 2 in
  Bookshelf"). Each match opens that item when you tap it.
- **While you add,** the same answer shows in the form: "You have 2 like this: 1 in
  Bookshelf, 1 in Work backpack."
- **Neither is a warning,** because stocking up is sometimes the point. Used-up items
  don't count, but they're listed separately.

| Laptop | Phone |
|---|---|
| ![the check on a laptop](screenshots/after/check-result-1440.png) | ![the check on a phone](screenshots/after/check-result-390.png) |

## Fixes from v1's review

- **Unsaved changes:** clicking another item, switching tabs or pressing Add while a form
  has changes now asks "Discard your changes?" instead of throwing them away.
- **"Sign in again"**, when a session runs out, opens in a new tab, so what you typed
  survives.
- **Changed elsewhere:** saving or deleting something that's gone, for example deleted on
  another device, now says "This changed somewhere else. Reload to see the latest.",
  with a Reload button, instead of "Couldn't save. Try again." forever.

## Every place at once, added on the day of the fair

Feedback on v2 asked for three things: fewer outlines, so it feels less like a box in a
box; visuals that show the containers; and a bird's-eye view of everything, with the
backpack in one quadrant and the desk in another. I tried three directions as mockups
(a map of the room, quadrants of colour, and containers that open) and chose quadrants of
colour.

- **The main screen shows every place as a field of colour,** two per row. Each has its
  container drawn, how many items it holds, and the first few of them. The container is
  guessed from the place's name: "Work backpack" is a backpack and "Pencil case" a pouch.
- **Picking one opens it.** A band in the place's colour carries its drawing, its name
  and "All places". The other places sit in a strip along the top, so switching is still
  one tap.
- **The list and the item panel lost their ink outlines.** Paper, a soft shadow and the
  colour band now do that work.

| Every place (laptop) | Every place (phone) |
|---|---|
| ![the overview on a laptop](screenshots/after/overview-1440.png) | ![the overview on a phone](screenshots/after/overview-390.png) |

- **Change look,** in a place's ⋯ menu, picks its drawing (backpack, desk, shelf, pouch
  or box) and its colour (six to choose from). The band shows each choice as you make it,
  and Save keeps it for every device.

The zoom between the two screens comes later.

## The design pass

The full notes are in [design-pass.md](design-pass.md). The handout asked for every page
at 390 and 1440 px, with loading, empty and error states designed.
- **On a phone,** the header now fits on one row.
- **How many** is compact.
- **The check** sits in the middle of a laptop screen and fills a phone screen.
- **The loading screen** matches the rest of the app.

A fresh agent then played a newcomer with one sentence of instructions. It found a real
problem: typing "mnemosyne spiral notebook" in the shop check said "Nothing like this
yet." while two were on the shelf. The check now matches a name the way people type it.
Its details are tucked away so the answer stays in view on a phone, and the "like this"
line explains what Add and Save each do.

Last, a fresh code review of all of v2 found four more things a person could hit, all
fixed with a test that failed first:
- "Add 1 to that one" ignored an invalid How many.
- Typing only "gel pen" or "notebook" in the check said "Nothing like this yet."
- A type guessed from part of a word stuck. "Pen" inside "Pentel" hid a Pentel pencil.
- Adding a place while editing threw away the edit.

## Security

[security-pass.md](security-pass.md) covers:
- the signed-in checks on every data path
- grants and row-level security on both tables, as they are in the live database
- keys and the deny rule
- Add from photo's model call: its daily limit, token cap, spending limit and key
- the checks on v2's new inputs, including the model's answer
- a fresh-session review, which found no high-confidence vulnerabilities

## What I left out, and why

- **Measuring how accurate Add from photo is,** with a set of my own photos to test it
  on. That's what would decide whether it could ever skip the checklist.
- **Feel ratings, illustrated places and the bag-opening animation:** these were in my v2
  plan. With one day to build, I put Isha's asks and "Do I already have this?" first,
  because those are what the fair demo shows.
- **"Move to…" with its animation:** moving still works through Edit. It was the first
  thing to cut if time ran short.

## Second round of testing

*To fill in after showing v2 to people before the fair: who tried it, what they tried,
and where they got stuck.*
