import type { Details, Kind } from "./inventory.ts";

// Pens take their ink colour and highlighters their colour, in pastels that
// sit with the rest of the palette and stay readable against the ink outline.
const INK_COLOURS: Record<string, string> = {
  black: "#4a4a55",
  blue: "#6c8fd6",
  red: "#e0645c",
  green: "#6fb38a",
  purple: "#9b7fd1",
  pink: "#f4a3bd",
  orange: "#f2a35e",
  brown: "#a5785a",
};

const HIGHLIGHTER_COLOURS: Record<string, string> = {
  yellow: "#ffe36e",
  pink: "#f9a8c9",
  orange: "#ffbf75",
  green: "#a8e6a1",
  blue: "#a8d5ee",
  purple: "#cdb4f0",
};

function lookUp(colours: Record<string, string>, value: string | undefined): string | null {
  return value !== undefined && Object.hasOwn(colours, value) ? colours[value] : null;
}

export function iconColour(kind: Kind, details: Details): string | null {
  if (kind === "pen") return lookUp(INK_COLOURS, details.ink);
  if (kind === "highlighter") return lookUp(HIGHLIGHTER_COLOURS, details.colour);
  return null;
}
