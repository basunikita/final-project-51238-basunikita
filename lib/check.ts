import {
  type Details,
  type Item,
  type ItemState,
  KIND_LABELS,
  type Kind,
  normaliseName,
  type Place,
  QUANTITY_MAX,
} from "./inventory.ts";

// "Do I already have this?": one rule shared by the header check and the
// line in the add form.
export type CheckQuery = { kind: Kind; name: string; details: Details };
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
function isLike(item: Item, query: CheckQuery): boolean {
  if (item.kind !== query.kind) return false;
  const name = normaliseName(query.name);
  const wanted = Object.entries(query.details);
  if (name === "" && wanted.length === 0) return true;
  if (name !== "" && normaliseName(item.name) === name) return true;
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
  const likes = inTabOrder(
    items.filter((item) => item.id !== exceptId && isLike(item, query)),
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
    broad: normaliseName(query.name) === "" && Object.keys(query.details).length === 0,
  };
}

export function placesLine(places: PlaceCount[]): string {
  return places.map((place) => `${place.count} in ${place.name}`).join(", ");
}

export function formLine(result: CheckResult): string {
  return `You have ${result.count} like this: ${placesLine(result.places)}.`;
}

export function countLine(kind: Kind, count: number, broad: boolean): string {
  if (!broad) return `${count} like this`;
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
