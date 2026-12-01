import {
  DETAILS,
  type Details,
  type Item,
  type ItemState,
  KIND_LABELS,
  type Kind,
  nameWords,
  normaliseName,
  type Place,
  QUANTITY_MAX,
  startsWords,
} from "./inventory.ts";
import { isTypeWord } from "./suggest.ts";

// "Do I already have this?": one rule shared by the header check and the
// line in the add form. The form compares whole names, so its line doesn't
// go off while a new name is half typed. The shop check takes the name the
// way people type it ("words"): each word only has to start a word in the
// item's name, type words like "notebook" are optional, and with no type
// picked it looks across every type.
export type CheckQuery = {
  kind: Kind | null;
  name: string;
  details: Details;
  nameMatch?: "exact" | "words";
};
export type PlaceCount = { placeId: number; name: string; count: number };
export type CheckResult = {
  matches: Item[];
  usedUp: Item[];
  count: number;
  places: PlaceCount[];
  usedUpPlaces: PlaceCount[];
  broad: boolean;
};

// Same type, and either the same name or every detail asked for. A bare name
// matches only that name; nothing at all matches the whole type.
// The shop check reads the name the way it's typed. Type words ("gel pen",
// "spiral notebook") aren't part of the name. A name of nothing but type
// words means the type itself, plus any detail one of them names ("gel" is
// a pen type, "spiral" a binding).
function readAsTyped(query: CheckQuery): CheckQuery {
  if (query.nameMatch !== "words") return query;
  const typed = nameWords(query.name);
  const naming = typed.filter((word) => !isTypeWord(word));
  if (naming.length > 0) return { ...query, name: naming.join(" ") };
  const named: Details = {};
  if (query.kind !== null) {
    for (const word of typed) {
      const spec = DETAILS[query.kind].find((candidate) =>
        candidate.options.some((option) => option.value === word),
      );
      if (spec) named[spec.key] = word;
    }
  }
  return { ...query, name: "", details: { ...named, ...query.details } };
}

function sameName(itemName: string, query: CheckQuery): boolean {
  if (query.nameMatch !== "words") return normaliseName(itemName) === normaliseName(query.name);
  return startsWords(nameWords(query.name), itemName);
}

function isLike(item: Item, query: CheckQuery): boolean {
  if (query.kind !== null && item.kind !== query.kind) return false;
  const named = normaliseName(query.name) !== "";
  const wanted = Object.entries(query.details);
  if (!named && wanted.length === 0) return query.kind !== null;
  if (named && sameName(item.name, query)) return true;
  return wanted.length > 0 && wanted.every(([key, value]) => item.details[key] === value);
}

function countByPlace(items: Item[], places: Place[]): PlaceCount[] {
  return places.flatMap((place) => {
    const count = items
      .filter((item) => item.placeId === place.id)
      .reduce((sum, item) => sum + item.quantity, 0);
    return count > 0 ? [{ placeId: place.id, name: place.name, count }] : [];
  });
}

// Rows come in tab order, then in the order each tab lists them.
function inTabOrder(items: Item[], places: Place[]): Item[] {
  return places.flatMap((place) => items.filter((item) => item.placeId === place.id));
}

export function checkStash(
  items: Item[],
  places: Place[],
  query: CheckQuery,
  exceptId?: number,
): CheckResult {
  const asked = readAsTyped(query);
  const likes = inTabOrder(
    items.filter((item) => item.id !== exceptId && isLike(item, asked)),
    places,
  );
  const matches = likes.filter((item) => item.state !== "used_up");
  const usedUp = likes.filter((item) => item.state === "used_up");
  return {
    matches,
    usedUp,
    count: matches.reduce((sum, item) => sum + item.quantity, 0),
    places: countByPlace(matches, places),
    usedUpPlaces: countByPlace(usedUp, places),
    broad: normaliseName(asked.name) === "" && Object.keys(asked.details).length === 0,
  };
}

export function placesLine(places: PlaceCount[]): string {
  return places.map((place) => `${place.count} in ${place.name}`).join(", ");
}

export function formLine(result: CheckResult): string {
  return `You have ${result.count} like this: ${placesLine(result.places)}.`;
}

export function countLine(kind: Kind | null, count: number, broad: boolean): string {
  if (!broad || kind === null) return `${count} like this`;
  const noun = KIND_LABELS[kind].toLowerCase();
  return `You have ${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function usedUpLine(places: PlaceCount[]): string {
  return `Used up: ${placesLine(places)}`;
}

export type AddToDraft = { kind: Kind; name: string; state: ItemState; details: Details };

// The item in this place that "Add N to that one" raises: the same type, name
// and state, with no detail set on both that differs.
export function addToTarget(
  items: Item[],
  placeId: number,
  draft: AddToDraft,
  by: number,
): Item | null {
  const name = normaliseName(draft.name);
  if (name === "") return null;
  const target = items.find(
    (item) =>
      item.placeId === placeId &&
      item.kind === draft.kind &&
      item.state === draft.state &&
      normaliseName(item.name) === name &&
      Object.entries(draft.details).every(
        ([key, value]) => item.details[key] === undefined || item.details[key] === value,
      ),
  );
  if (!target || target.quantity + by > QUANTITY_MAX) return null;
  return target;
}
