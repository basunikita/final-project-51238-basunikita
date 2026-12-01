# Stationery Inventory

For stationery lovers who keep buying notebooks they already own: see everything you have, where it lives, and what's still waiting to be used, and check before you buy another.

- **Live app:** https://final-project-51238-basunikita.vercel.app
- **Project proposal:** https://final-project-51238-basunikita.vercel.app/proposal
- **What changed since v1, and why:** [docs/what-changed.md](docs/what-changed.md)
- **Security pass:** [docs/security-pass.md](docs/security-pass.md)
- **Design pass at 390 and 1440 px:** [docs/design-pass.md](docs/design-pass.md)
- **v2 plan, from Isha's test of v1:** [docs/v2-plan.md](docs/v2-plan.md)

This is my final project for MPCS 51238, Design, Build, Ship. Its focus is Design.

## What it does

The core task: create the places your stationery lives, log which items are where and what state they're in, and, before buying something, check whether you already have one.

1. **Set up places.** A new account starts on "Where does your stash live?", with Work backpack, Home desk and Bookshelf as one-tap suggestions and a field for your own, such as "My room".
2. **Log items.**
   - Each item has a name, a type (notebook, pen, pencil or highlighter), a state (unused, in use or used up) and how many you have.
   - As you type the name, known products and your own items are suggested. Picking one fills in the type and details.
   - **Details** (size and ruling for a notebook, tip and ink colour for a pen, and so on) are optional, tucked behind Edit.
   - Adding an item files it into the tab you're on.
   - **Add from photo:** take or pick a photo, and Claude lists the stationery in it. You untick wrong guesses, correct any name, set How many and pick the place, then add them all at once. Nothing is saved until you press Add.
3. **Browse.**
   - The main screen shows every place at once, as a field of colour with its container drawn (a backpack, a desk, a shelf, a pouch or a box, guessed from the place's name), its count and the first few items in it.
   - Picking a place opens it. Inside, the other places sit in a strip along the top, one tap away, and "All places" goes back.
   - **Change look**, in a place's ⋯ menu, picks its drawing and colour yourself, and it's saved for every device.
   - Each place lists its items, and hovering over or picking one shows it large in the inspect panel, like a video-game inventory, with its details.
   - Unused items wear a NEW badge and say how long they've been waiting.
4. **Check before you buy.**
   - **Do I have this?**, in the header, takes a name, type or details, and tells you how many you have and where, such as "2 like this, 2 in Bookshelf".
   - While you add an item, the form says the same ("You have 2 like this: …").
   - If one is already in that place, the form offers to add to its count instead of making a new row.

You can also add places from the "+" tab, rename or delete an empty place, edit an item (including moving it to another place), and delete an item.

## Privacy

Every person's places and items are private.

- **Accounts** are Clerk's.
- **Data** lives in Supabase tables with row-level security: `places`, `items`, and `photo_reads`, which counts photo reads for the daily limit.
- **Photos** go to Anthropic's API for that one read and aren't kept. Each person can read 50 a day.
- **What you can touch:** a signed-in person can read and change only rows whose `user_id` matches their Clerk session token, and an item can only be filed into one of their own places. Signed-out visitors get nothing.
- **No `user_id` in the code:** the app never sends one and never filters by one; the database does it.
- **Tested:** `e2e/privacy.spec.ts` signs in two test users and checks that neither can see the other's places or items, even by putting the other's IDs in the URL.

The full security pass is in [docs/security-pass.md](docs/security-pass.md), and the data model is in [AGENTS.md](AGENTS.md).

## Running it

You need a Clerk app and a Supabase project connected to each other (Clerk as a third-party auth provider in Supabase).

1. Write `.env.local` with `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, plus `ANTHROPIC_API_KEY` for Add from photo. For the e2e tests, also add `E2E_USER_A_EMAIL` and `E2E_USER_B_EMAIL`, two Clerk test users. `E2E_USER_C_EMAIL` is a third, with a tidy stash, used for screenshots and for Add from photo's daily-limit tests, which add nothing to it.
2. Run the files in `supabase/migrations/` in order, in the Supabase SQL editor.
3. `npm install`, then `npm run build` and `npm start`.

**Checks:**
- `npm test`: details, matching, suggestions and the other inventory logic.
- `npm run lint`
- `npm run e2e`: Playwright. It covers privacy, details and How many, autocomplete, the check and "Add 1 to that one", the small fixes, phone width, and Add from photo. For Add from photo, a fixed answer stands in for Claude, so the tests cost nothing.
- `E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npm run e2e` runs the same tests against the live site, except Add from photo's, which would call the real model.

## Built with

Next.js 16, React 19, Tailwind CSS 4, Clerk, Supabase and Vercel, all on free tiers.

## How it was made

- v1 design: [docs/superpowers/specs/2026-11-16-stationery-inventory-v1-design.md](docs/superpowers/specs/2026-11-16-stationery-inventory-v1-design.md)
- v1 build plan: [docs/superpowers/plans/2026-11-16-stationery-inventory-v1.md](docs/superpowers/plans/2026-11-16-stationery-inventory-v1.md)
- v2 design: [docs/superpowers/specs/2026-11-30-stationery-inventory-v2-design.md](docs/superpowers/specs/2026-11-30-stationery-inventory-v2-design.md)
- v2 build plan: [docs/superpowers/plans/2026-11-30-stationery-inventory-v2.md](docs/superpowers/plans/2026-11-30-stationery-inventory-v2.md)
