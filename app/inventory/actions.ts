"use server";

import { auth } from "@clerk/nextjs/server";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import {
  CHANGED_ELSEWHERE,
  checkItemInput,
  checkPlaceName,
  deletePlaceBlockedMessage,
  duplicatePlaceMessage,
  type Fail,
  failureMessage,
  type Item,
  ITEM_COLUMNS,
  type ItemInput,
  itemFromRow,
  type Place,
  PLACE_COLUMNS,
  placeFromRow,
  QUANTITY_MAX,
  SAVE_FAILED,
  SESSION_ENDED,
} from "@/lib/inventory";
import { checkFindDrafts, type FindDraft } from "@/lib/photo";
import { checkPlaceLook } from "@/lib/places";
import { createServerSupabase } from "@/lib/supabase-server";

// Every action checks the session itself: the proxy deliberately lets
// server actions through so they can answer "Your session ended" here.
// No query filters by user_id; row-level security does that.

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
// Row-level security refuses an item filed into a place that isn't the
// person's. From the app, that means the place was deleted somewhere else.
const ROW_SECURITY_REFUSED = "42501";

const changedElsewhere: Fail = { ok: false, message: CHANGED_ELSEWHERE };

async function signedIn(): Promise<boolean> {
  const { userId } = await auth();
  return Boolean(userId);
}

function fail(where: string, error: PostgrestError | null): Fail {
  console.error(`${where} failed:`, error?.code, error?.message);
  return { ok: false, message: failureMessage(error?.code) };
}

function isId(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) > 0;
}

async function currentPlaces(supabase: SupabaseClient): Promise<Place[] | Fail> {
  const { data, error } = await supabase.from("places").select(PLACE_COLUMNS);
  if (error || !data) return fail("currentPlaces", error);
  return data.map(placeFromRow);
}

export async function addPlace(name: string): Promise<{ ok: true; place: Place } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (typeof name !== "string") return { ok: false, message: SAVE_FAILED };

  const supabase = await createServerSupabase();
  const places = await currentPlaces(supabase);
  if (!Array.isArray(places)) return places;
  const checked = checkPlaceName(name, places);
  if (!checked.ok) return checked;

  const { data, error } = await supabase
    .from("places")
    .insert({ name: checked.value })
    .select(PLACE_COLUMNS)
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: duplicatePlaceMessage(checked.value) };
  }
  if (error || !data) return fail("addPlace", error);
  return { ok: true, place: placeFromRow(data) };
}

export async function renamePlace(
  id: number,
  name: string,
): Promise<{ ok: true; place: Place } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id) || typeof name !== "string") return { ok: false, message: SAVE_FAILED };

  const supabase = await createServerSupabase();
  const places = await currentPlaces(supabase);
  if (!Array.isArray(places)) return places;
  const checked = checkPlaceName(name, places, id);
  if (!checked.ok) return checked;

  const { data, error } = await supabase
    .from("places")
    .update({ name: checked.value })
    .eq("id", id)
    .select(PLACE_COLUMNS)
    .single();
  if (error?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: duplicatePlaceMessage(checked.value) };
  }
  if (error || !data) return fail("renamePlace", error);
  return { ok: true, place: placeFromRow(data) };
}

// Change look: the place's own drawing and colour, only from the fixed lists.
export async function changePlaceLook(id: number, look: unknown): Promise<{ ok: true; place: Place } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id)) return { ok: false, message: SAVE_FAILED };
  const checked = checkPlaceLook(look);
  if (!checked.ok) return checked;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("places")
    .update({ art: checked.value.art, colour: checked.value.colour })
    .eq("id", id)
    .select(PLACE_COLUMNS)
    .single();
  if (error || !data) return fail("changePlaceLook", error);
  return { ok: true, place: placeFromRow(data) };
}

export async function deletePlace(id: number): Promise<{ ok: true } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id)) return { ok: false, message: SAVE_FAILED };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("places").delete().eq("id", id).select("id");
  if (error?.code === FOREIGN_KEY_VIOLATION) {
    // The place still has items in it (on delete restrict).
    const [place, items] = await Promise.all([
      supabase.from("places").select("name").eq("id", id).single(),
      supabase.from("items").select("id", { count: "exact", head: true }).eq("place_id", id),
    ]);
    const placeName = place.data?.name ?? "this place";
    return { ok: false, message: deletePlaceBlockedMessage(placeName, items.count ?? 1) };
  }
  if (error) return fail("deletePlace", error);
  if (data.length === 0) return changedElsewhere;
  return { ok: true };
}

function toRow(input: ItemInput) {
  return {
    place_id: input.placeId,
    name: input.name,
    kind: input.kind,
    state: input.state,
    details: input.details,
    quantity: input.quantity,
  };
}

export async function addItem(input: ItemInput): Promise<{ ok: true; item: Item } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  const checked = checkItemInput(input);
  if (!checked.ok) return checked;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("items")
    .insert(toRow(checked.value))
    .select(ITEM_COLUMNS)
    .single();
  if (error?.code === ROW_SECURITY_REFUSED) return changedElsewhere;
  if (error || !data) return fail("addItem", error);
  return { ok: true, item: itemFromRow(data) };
}

// "Add from photo" saves every ticked find in one insert, so if any row
// fails, none are saved. The rows are checked again here: the browser could
// send back anything.
export async function addItems(
  placeId: number,
  drafts: FindDraft[],
): Promise<{ ok: true; items: Item[] } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  const checked = checkFindDrafts(placeId, drafts);
  if (!checked.ok) return checked;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("items").insert(checked.value.map(toRow)).select(ITEM_COLUMNS);
  if (error?.code === ROW_SECURITY_REFUSED) return changedElsewhere;
  if (error || !data) return fail("addItems", error);
  return { ok: true, items: data.map(itemFromRow) };
}

export async function updateItem(
  id: number,
  input: ItemInput,
): Promise<{ ok: true; item: Item } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id)) return { ok: false, message: SAVE_FAILED };
  const checked = checkItemInput(input);
  if (!checked.ok) return checked;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("items")
    .update(toRow(checked.value))
    .eq("id", id)
    .select(ITEM_COLUMNS)
    .single();
  if (error?.code === ROW_SECURITY_REFUSED) return changedElsewhere;
  if (error || !data) return fail("updateItem", error);
  return { ok: true, item: itemFromRow(data) };
}

// "Add N to that one": raises an item's count from the one the form saw. If
// it changed or went away meanwhile, no row matches and nothing is saved.
export async function addToItem(
  id: number,
  expected: number,
  by: number,
): Promise<{ ok: true; item: Item } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id) || !isId(expected) || !isId(by) || expected + by > QUANTITY_MAX) {
    return { ok: false, message: SAVE_FAILED };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("items")
    .update({ quantity: expected + by })
    .eq("id", id)
    .eq("quantity", expected)
    .select(ITEM_COLUMNS)
    .single();
  if (error || !data) return fail("addToItem", error);
  return { ok: true, item: itemFromRow(data) };
}

export async function deleteItem(id: number): Promise<{ ok: true } | Fail> {
  if (!(await signedIn())) return { ok: false, message: SESSION_ENDED };
  if (!isId(id)) return { ok: false, message: SAVE_FAILED };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("items").delete().eq("id", id).select("id");
  if (error) return fail("deleteItem", error);
  if (data.length === 0) return changedElsewhere;
  return { ok: true };
}
