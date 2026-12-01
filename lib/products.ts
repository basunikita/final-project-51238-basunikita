import type { Details, Kind } from "./inventory.ts";

// Well-known products that autocomplete suggests, from
// docs/superpowers/specs/2026-11-30-starter-products.md. Only the details
// that are certain are filled in; the rest vary by colour or edition.
export type Product = { name: string; kind: Kind; details: Details };

function product(name: string, kind: Kind, details: Details = {}): Product {
  return { name, kind, details };
}

const notebooks: Product[] = [
  product("Mnemosyne A5 Spiral", "notebook", { size: "a5", ruling: "grid", binding: "spiral" }),
  product("Leuchtturm1917 A5 Dotted", "notebook", { size: "a5", ruling: "dot", binding: "sewn", paper: "medium" }),
  product("Leuchtturm1917 A5 Ruled", "notebook", { size: "a5", ruling: "lined", binding: "sewn", paper: "medium" }),
  product("Moleskine Classic Large Ruled", "notebook", { ruling: "lined", binding: "sewn", fountainPen: "no" }),
  product("Moleskine Cahier Pocket Plain", "notebook", { size: "pocket", ruling: "blank", binding: "sewn" }),
  product("Rhodia No. 16 Dot Pad", "notebook", {
    size: "a5",
    ruling: "dot",
    binding: "stapled",
    paper: "medium",
    fountainPen: "yes",
  }),
  product("Rhodia Webnotebook A5 Dotted", "notebook", {
    size: "a5",
    ruling: "dot",
    binding: "sewn",
    paper: "medium",
    fountainPen: "yes",
  }),
  product("Midori MD Notebook A5 Grid", "notebook", { size: "a5", ruling: "grid", binding: "sewn", fountainPen: "yes" }),
  product("Hobonichi Techo Original", "notebook", {
    size: "a6",
    ruling: "grid",
    binding: "sewn",
    paper: "thin",
    fountainPen: "yes",
  }),
  product("Clairefontaine Age Bag A5 Lined", "notebook", {
    size: "a5",
    ruling: "lined",
    binding: "stapled",
    paper: "medium",
    fountainPen: "yes",
  }),
  product("Kokuyo Campus B5 Lined", "notebook", { size: "b5", ruling: "lined" }),
  product("Field Notes Original Kraft", "notebook", { size: "pocket", ruling: "grid", binding: "stapled" }),
];

const pens: Product[] = [
  product("LAMY Safari", "pen", { penType: "fountain", refillable: "yes" }),
  product("Pilot Metropolitan", "pen", { penType: "fountain", refillable: "yes" }),
  product("Pilot Kakuno", "pen", { penType: "fountain", refillable: "yes" }),
  product("TWSBI Eco", "pen", { penType: "fountain", refillable: "yes" }),
  product("Pilot G2 0.7 Black", "pen", { penType: "gel", tip: "medium", ink: "black", refillable: "yes" }),
  product("Pilot G2 0.5 Blue", "pen", { penType: "gel", tip: "fine", ink: "blue", refillable: "yes" }),
  product("Uni-ball Signo 207", "pen", { penType: "gel", tip: "medium", refillable: "yes" }),
  product("Pentel EnerGel 0.7", "pen", { penType: "gel", tip: "medium", refillable: "yes" }),
  product("Zebra Sarasa Clip 0.5", "pen", { penType: "gel", tip: "fine", refillable: "yes" }),
  product("Muji Gel Ink Pen 0.5", "pen", { penType: "gel", tip: "fine", refillable: "yes" }),
  product("Pilot FriXion Ball 0.7", "pen", { penType: "gel", tip: "medium", refillable: "yes" }),
  product("Bic Cristal", "pen", { penType: "ballpoint", refillable: "no" }),
  product("Parker Jotter", "pen", { penType: "ballpoint", refillable: "yes" }),
  product("Pilot Precise V5", "pen", { penType: "rollerball", refillable: "no" }),
  product("Sakura Pigma Micron 01", "pen", { penType: "fineliner", tip: "extra-fine", ink: "black", refillable: "no" }),
  product("Staedtler Triplus Fineliner", "pen", { penType: "fineliner", tip: "extra-fine", refillable: "no" }),
  product("Pentel Pocket Brush Pen", "pen", { penType: "brush", ink: "black", refillable: "yes" }),
  product("Tombow Dual Brush Pen", "pen", { penType: "brush", refillable: "no" }),
];

const pencils: Product[] = [
  product("Blackwing 602", "pencil", { pencilType: "wooden" }),
  product("Palomino Blackwing Matte", "pencil", { pencilType: "wooden" }),
  product("Dixon Ticonderoga #2", "pencil", { pencilType: "wooden", hardness: "hb" }),
  product("Staedtler Mars Lumograph HB", "pencil", { pencilType: "wooden", hardness: "hb" }),
  product("Faber-Castell 9000 2B", "pencil", { pencilType: "wooden", hardness: "2b" }),
  product("Pentel P205", "pencil", { pencilType: "mechanical", lead: "0.5" }),
  product("Pentel GraphGear 1000 0.5", "pencil", { pencilType: "mechanical", lead: "0.5" }),
  product("Uni Kuru Toga 0.5", "pencil", { pencilType: "mechanical", lead: "0.5" }),
  product("Rotring 600 0.5", "pencil", { pencilType: "mechanical", lead: "0.5" }),
  product("Prismacolor Premier Colored Pencil", "pencil", { pencilType: "coloured" }),
  product("Faber-Castell Polychromos", "pencil", { pencilType: "coloured" }),
];

const highlighters: Product[] = [
  product("Zebra Mildliner", "highlighter", { hlTip: "dual", hlType: "liquid" }),
  product("Stabilo Boss Original Yellow", "highlighter", { colour: "yellow", hlTip: "chisel", hlType: "liquid" }),
  product("Stabilo Boss Original Pastel", "highlighter", { hlTip: "chisel", hlType: "liquid" }),
  product("Stabilo Swing Cool", "highlighter", { hlTip: "chisel", hlType: "liquid" }),
  product("Faber-Castell Textliner 48", "highlighter", { hlTip: "chisel", hlType: "liquid" }),
  product("Sharpie Clear View", "highlighter", { hlTip: "chisel", hlType: "liquid" }),
  product("Bic Brite Liner", "highlighter", { hlTip: "chisel", hlType: "liquid" }),
  product("Pilot FriXion Light", "highlighter", { hlTip: "chisel" }),
  product("Staedtler Textsurfer Gel", "highlighter", { hlType: "gel" }),
];

export const PRODUCTS: Product[] = [...notebooks, ...pens, ...pencils, ...highlighters];
