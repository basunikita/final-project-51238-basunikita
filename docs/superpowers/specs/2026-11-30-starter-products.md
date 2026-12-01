# Starter products for autocomplete (draft for Nikita to check)

The v2 design (`2026-11-30-stationery-inventory-v2-design.md`) says autocomplete suggests these
products, and picking one fills in its type and details. After Nikita checks this list, it becomes
`lib/products.ts`.

I filled in only the details I'm sure of. A blank means "not sure" or "it varies", for example
because a pen comes in several colours. Please:

- fix anything wrong;
- cut anything you'd never see;
- add what's in your own stash.

Values come from the design's detail lists.

## Notebooks

| Product | Size | Ruling | Binding | Paper | Fountain pen |
|---|---|---|---|---|---|
| Mnemosyne A5 Spiral | A5 | Grid | Spiral | | |
| Leuchtturm1917 A5 Dotted | A5 | Dot | Sewn | Medium | |
| Leuchtturm1917 A5 Ruled | A5 | Lined | Sewn | Medium | |
| Moleskine Classic Large Ruled | | Lined | Sewn | | No |
| Moleskine Cahier Pocket Plain | Pocket | Blank | Sewn | | |
| Rhodia No. 16 Dot Pad | A5 | Dot | Stapled | Medium | Yes |
| Rhodia Webnotebook A5 Dotted | A5 | Dot | Sewn | Medium | Yes |
| Midori MD Notebook A5 Grid | A5 | Grid | Sewn | | Yes |
| Hobonichi Techo Original | A6 | Grid | Sewn | Thin | Yes |
| Clairefontaine Age Bag A5 Lined | A5 | Lined | Stapled | Medium | Yes |
| Kokuyo Campus B5 Lined | B5 | Lined | | | |
| Field Notes Original Kraft | Pocket | Grid | Stapled | | |

## Pens

| Product | Type | Tip | Ink colour | Refillable |
|---|---|---|---|---|
| LAMY Safari | Fountain | | | Yes |
| Pilot Metropolitan | Fountain | | | Yes |
| Pilot Kakuno | Fountain | | | Yes |
| TWSBI Eco | Fountain | | | Yes |
| Pilot G2 0.7 Black | Gel | Medium | Black | Yes |
| Pilot G2 0.5 Blue | Gel | Fine | Blue | Yes |
| Uni-ball Signo 207 | Gel | Medium | | Yes |
| Pentel EnerGel 0.7 | Gel | Medium | | Yes |
| Zebra Sarasa Clip 0.5 | Gel | Fine | | Yes |
| Muji Gel Ink Pen 0.5 | Gel | Fine | | Yes |
| Pilot FriXion Ball 0.7 | Gel | Medium | | Yes |
| Bic Cristal | Ballpoint | | | No |
| Parker Jotter | Ballpoint | | | Yes |
| Pilot Precise V5 | Rollerball | | | No |
| Sakura Pigma Micron 01 | Fineliner | Extra fine | Black | No |
| Staedtler Triplus Fineliner | Fineliner | Extra fine | | No |
| Pentel Pocket Brush Pen | Brush | | Black | Yes |
| Tombow Dual Brush Pen | Brush | | | No |

## Pencils

| Product | Type | Lead size | Hardness |
|---|---|---|---|
| Blackwing 602 | Wooden | | |
| Palomino Blackwing Matte | Wooden | | |
| Dixon Ticonderoga #2 | Wooden | | HB |
| Staedtler Mars Lumograph HB | Wooden | | HB |
| Faber-Castell 9000 2B | Wooden | | 2B |
| Pentel P205 | Mechanical | 0.5 mm | |
| Pentel GraphGear 1000 0.5 | Mechanical | 0.5 mm | |
| Uni Kuru Toga 0.5 | Mechanical | 0.5 mm | |
| Rotring 600 0.5 | Mechanical | 0.5 mm | |
| Prismacolor Premier Colored Pencil | Coloured | | |
| Faber-Castell Polychromos | Coloured | | |

## Highlighters

| Product | Colour | Tip | Type | Smears ink |
|---|---|---|---|---|
| Zebra Mildliner | | Dual | Liquid | |
| Stabilo Boss Original Yellow | Yellow | Chisel | Liquid | |
| Stabilo Boss Original Pastel | | Chisel | Liquid | |
| Stabilo Swing Cool | | Chisel | Liquid | |
| Faber-Castell Textliner 48 | | Chisel | Liquid | |
| Sharpie Clear View | | Chisel | Liquid | |
| Bic Brite Liner | | Chisel | Liquid | |
| Pilot FriXion Light | | Chisel | | |
| Staedtler Textsurfer Gel | | | Gel | |

That's 50 products.

## Open points for you

- **Moleskine Classic Large is 13 × 21 cm**, between A5 and B6, so I left its size blank. Should
  it count as A5?
- **Tip sizes:** I used millimetres to choose Extra fine, Fine, Medium or Broad, so a 0.7 gel pen
  is Medium. Pens sold as "fine" at 0.5, like the Precise V5, I left blank.
