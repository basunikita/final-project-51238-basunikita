# Design pass, v2

Every screen at 390 px (a phone) and 1440 px (a laptop). The pictures are in
`docs/screenshots/before/` (v1, taken from the live site on 2026-11-30 before v2 went
up) and `docs/screenshots/after/` (v2). `e2e/screenshots.spec.ts` takes both sets with
a test account that holds a small, tidy stash.

For each screen I checked the visual hierarchy, spacing, type, touch targets, colour
contrast, and how loading, empty and error states look.

## What was wrong, and what changed

1. **The header wrapped on a phone.** With "Do I have this?" added next to the account
   button, the "Stationery Inventory" name broke onto two lines, and so did the button.
   Below 640 px the name is now read only by screen readers, the notebook logo stays,
   and the button keeps to one line. See `list-details-390.png`.
2. **The How many field stretched across the whole form.** The general `.field` rule
   (full width) came later in the stylesheet than the stepper's own width. The stepper
   rule is now more specific, so the field is four characters wide and State and How
   many share a row on a laptop. See `add-form-details-390.png` and `-1440.png`.
3. **"Do I already have this?" opened in the top-left corner on a laptop.** Tailwind's
   reset sets every margin to 0, which undoes the browser's centring of a modal
   dialog. It now sits in the middle over a dimmed stash. See `check-result-1440.png`.
   On a phone it fills the screen, as designed (`check-result-390.png`).
4. **The loading screen was a single line of text.** It now shows the same pedestal
   and bobbing notebook as the inspect panel, with "Opening your stash…".
5. **The "Your stash didn't open" page** has the notebook icon too, so it reads as the
   same app.

## Checked and left as is

- **Sideways scrolling on a phone:** `e2e/phone.spec.ts` fills an 80-character name,
  picks a chip in every detail row, and opens the check full of results, at 390 px.
  Nothing scrolls sideways. It passed the first time it ran, so it stays as a guard.
- **Contrast** (WCAG AA asks for 4.5:1 for text): muted text on cream is 5.6:1, on
  paper 5.9:1 and on butter 5.3:1. Ink on mint (the "like this" line) is 9.9:1, on
  butter (picked chips) 11.4:1 and on blush (buttons) 8.9:1.
- **Touch targets:** detail chips are 34 px tall and the stepper buttons 32 px, above
  WCAG 2.2's 24 px minimum. The type tiles and main buttons are 40 px or more.
- **The check's result on a short phone** sits below the detail chips, so on a phone
  shorter than 844 px you scroll to see it once a type is picked. I kept the order of
  the question (what it is, then the details, then the answer).
- **Home, sign-in and sign-up** didn't change from v1.
- **States not pictured:** the loading screen and the error page can't be forced from a
  browser against the live site, and the check's "Your stash is empty. Add a place
  first." needs an account with no places. I checked those three in the code.

## Walkthrough

A fresh agent that hadn't seen the project played a newcomer on the live site, with
one sentence of instructions: "You own a Mnemosyne A5 spiral notebook. Log it in your
Bookshelf, then pretend you're in a shop about to buy another and find out whether you
have one."
