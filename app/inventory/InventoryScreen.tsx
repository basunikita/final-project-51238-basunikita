"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Fail, type Item, type ItemInput, itemCounts, type Place } from "@/lib/inventory";
import type { PlaceLook } from "@/lib/places";
import {
  addItem,
  addPlace,
  addToItem,
  changePlaceLook,
  deleteItem,
  deletePlace,
  renamePlace,
  updateItem,
} from "./actions";
import { CheckButton } from "./CheckDialog";
import { DETAIL_HEADING_ID, InspectPanel } from "./InspectPanel";
import { ItemForm } from "./ItemForm";
import { ADD_ITEM_BUTTON_ID, ItemList, type PickHow } from "./ItemList";
import { PhotoButton } from "./PhotoDialog";
import { PlaceHeader, PlaceTabs, tabId } from "./PlaceTabs";
import { WelcomePanel } from "./WelcomePanel";

type Editor = null | { mode: "add" } | { mode: "edit"; itemId: number };
type FocusTarget = { to: "detail" } | { to: "row"; itemId: number } | { to: "tab"; placeId: number };

const PHONE_WIDTH = "(max-width: 639px)";

// After an item leaves a list, select the one that took its spot, or the
// one before it when it was last.
function neighbourOf(list: Item[], itemId: number): number | null {
  const index = list.findIndex((item) => item.id === itemId);
  const rest = list.filter((item) => item.id !== itemId);
  if (rest.length === 0) return null;
  return rest[Math.min(Math.max(index, 0), rest.length - 1)].id;
}

function firstItemIn(items: Item[], placeId: number): number | null {
  return items.find((item) => item.placeId === placeId)?.id ?? null;
}

export default function InventoryScreen({
  places: initialPlaces,
  items: initialItems,
  initialPlaceId,
  initialItemId,
  initialOverview,
  now,
}: {
  places: Place[];
  items: Item[];
  initialPlaceId: number | null;
  initialItemId: number | null;
  initialOverview: boolean;
  now: string;
}) {
  const [places, setPlaces] = useState(initialPlaces);
  const [items, setItems] = useState(initialItems);
  const [placeId, setPlaceId] = useState(initialPlaceId);
  // The overview shows every place as a field; picking one opens it.
  const [overview, setOverview] = useState(initialOverview);
  const [itemId, setItemId] = useState(initialItemId);
  const [welcoming, setWelcoming] = useState(initialPlaces.length === 0);
  const [editor, setEditor] = useState<Editor>(null);
  const [announcement, setAnnouncement] = useState("");
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const pinnedByClick = useRef(false);
  // Unsaved changes: the open form reports whether it has any, and leaving
  // waits here until the person says Discard.
  const formDirty = useRef(false);
  const [waitingToLeave, setWaitingToLeave] = useState<(() => void) | null>(null);
  // Bumped on Discard so a fresh form replaces the one with the changes.
  const [formNonce, setFormNonce] = useState(0);
  const noteDirty = useCallback((dirty: boolean) => {
    formDirty.current = dirty;
  }, []);

  const showWelcome = welcoming || places.length === 0;
  const place = places.find((candidate) => candidate.id === placeId) ?? null;
  const placeItems = place ? items.filter((item) => item.placeId === place.id) : [];
  const item = placeItems.find((candidate) => candidate.id === itemId) ?? null;
  const counts = itemCounts(items);

  // Keep the selection in the URL so a refresh or a shared link opens the
  // same tab and item. replaceState doesn't ask the server for a new page.
  useEffect(() => {
    const query =
      showWelcome || placeId === null || overview
        ? ""
        : `?place=${placeId}${itemId === null ? "" : `&item=${itemId}`}`;
    if (window.location.search !== query) {
      window.history.replaceState(null, "", `/inventory${query}`);
    }
  }, [showWelcome, placeId, itemId, overview]);

  // Focus moves only after React has drawn the element it moves to.
  useEffect(() => {
    if (!focusTarget) return;
    const element =
      focusTarget.to === "detail"
        ? document.getElementById(DETAIL_HEADING_ID)
        : focusTarget.to === "row"
          ? document.querySelector<HTMLElement>(`[data-item-id="${focusTarget.itemId}"]`)
          : document.getElementById(tabId(focusTarget.placeId));
    (element ?? document.getElementById(ADD_ITEM_BUTTON_ID))?.focus();
  }, [focusTarget]);

  function announce(message: string) {
    setAnnouncement(message);
  }

  // Runs `leave` now, or once the person agrees to discard unsaved changes.
  function guard(leave: () => void) {
    if (editor !== null && formDirty.current) {
      setWaitingToLeave(() => leave);
      return;
    }
    leave();
  }

  function openEditor(next: Exclude<Editor, null>) {
    setWaitingToLeave(null);
    setEditor(next);
  }

  function selectPlace(id: number) {
    guard(() => {
      setOverview(false);
      setPlaceId(id);
      setItemId(firstItemIn(items, id));
      setEditor(null);
    });
  }

  async function onChangePlaceLook(look: PlaceLook): Promise<{ ok: true } | Fail> {
    if (!place) return { ok: true };
    const result = await changePlaceLook(place.id, look);
    if (!result.ok) return result;
    setPlaces((current) => current.map((candidate) => (candidate.id === result.place.id ? result.place : candidate)));
    announce(`Changed how ${result.place.name} looks.`);
    return { ok: true };
  }

  // Back to every place, with the one just left keeping the keyboard's focus.
  function showAllPlaces() {
    guard(() => {
      setEditor(null);
      setOverview(true);
      if (placeId !== null) setFocusTarget({ to: "tab", placeId });
    });
  }

  function pickItem(id: number, how: PickHow) {
    const chosen = how === "click" || how === "key";
    if (!chosen && editor !== null) return;
    // After a click, the pointer crosses other rows on its way to Edit or
    // Delete, so hovering selects again only once it has left the rows.
    if (how === "hover" && pinnedByClick.current) return;
    if (chosen) pinnedByClick.current = true;
    guard(() => {
      setEditor(null);
      setItemId(id);
      // Enter moves on to the item's details, so the next Tab reaches its Edit
      // button instead of selecting each row below it.
      if (how === "key" || (how === "click" && window.matchMedia(PHONE_WIDTH).matches)) {
        setFocusTarget({ to: "detail" });
      }
    });
  }

  async function onAddPlace(name: string): Promise<{ ok: true } | Fail> {
    const result = await addPlace(name);
    if (!result.ok) return result;
    setPlaces((current) => [...current, result.place]);
    // With a form open, stay with it: the new place shows up in its Place
    // list, and nothing typed is thrown away.
    if (editor !== null) {
      announce(`Added ${result.place.name}.`);
      return { ok: true };
    }
    setPlaceId(result.place.id);
    setItemId(null);
    setEditor(null);
    setOverview(false);
    announce(`Added ${result.place.name}.`);
    if (!showWelcome) setFocusTarget({ to: "tab", placeId: result.place.id });
    return { ok: true };
  }

  async function onRenamePlace(name: string): Promise<{ ok: true } | Fail> {
    if (!place) return { ok: true };
    const result = await renamePlace(place.id, name);
    if (!result.ok) return result;
    setPlaces((current) =>
      current.map((candidate) => (candidate.id === result.place.id ? result.place : candidate)),
    );
    announce(`Renamed ${place.name} to ${result.place.name}.`);
    return { ok: true };
  }

  async function onDeletePlace(): Promise<{ ok: true } | Fail> {
    if (!place) return { ok: true };
    const result = await deletePlace(place.id);
    if (!result.ok) return result;
    const index = places.findIndex((candidate) => candidate.id === place.id);
    const rest = places.filter((candidate) => candidate.id !== place.id);
    const next = rest[Math.min(index, rest.length - 1)] ?? null;
    setPlaces(rest);
    setPlaceId(next?.id ?? null);
    setItemId(next ? firstItemIn(items, next.id) : null);
    announce(`Deleted ${place.name}.`);
    if (next) setFocusTarget({ to: "tab", placeId: next.id });
    // With no places left, setting up starts over, and the welcome panel
    // stays until "Start logging" again.
    else setWelcoming(true);
    return { ok: true };
  }

  async function onSaveItem(input: ItemInput): Promise<{ ok: true } | Fail> {
    if (!place || !editor) return { ok: true };
    if (editor.mode === "add") {
      const result = await addItem(input);
      if (!result.ok) return result;
      setItems((current) => [...current, result.item]);
      setItemId(result.item.id);
      announce(`Added ${result.item.name} to ${place.name}.`);
    } else {
      const result = await updateItem(editor.itemId, input);
      if (!result.ok) return result;
      setItems((current) =>
        current.map((candidate) => (candidate.id === result.item.id ? result.item : candidate)),
      );
      if (result.item.placeId !== place.id) {
        const destination = places.find((candidate) => candidate.id === result.item.placeId);
        setItemId(neighbourOf(placeItems, result.item.id));
        announce(`Moved ${result.item.name} to ${destination?.name ?? "another place"}.`);
      } else {
        announce(`Saved ${result.item.name}.`);
      }
    }
    setEditor(null);
    setFocusTarget({ to: "detail" });
    return { ok: true };
  }

  // "Add N to that one" raises the existing item's count instead of saving a
  // new row, then shows that item.
  async function onAddTo(target: Item, by: number): Promise<{ ok: true } | Fail> {
    const result = await addToItem(target.id, target.quantity, by);
    if (!result.ok) return result;
    setItems((current) =>
      current.map((candidate) => (candidate.id === result.item.id ? result.item : candidate)),
    );
    setItemId(result.item.id);
    setEditor(null);
    announce(`Added ${by} to ${result.item.name}. You have ${result.item.quantity} now.`);
    setFocusTarget({ to: "detail" });
    return { ok: true };
  }

  async function onDeleteItem(): Promise<{ ok: true } | Fail> {
    if (!item) return { ok: true };
    const result = await deleteItem(item.id);
    if (!result.ok) return result;
    setItems((current) => current.filter((candidate) => candidate.id !== item.id));
    setItemId(neighbourOf(placeItems, item.id));
    announce(`Deleted ${item.name}.`);
    setFocusTarget({ to: "detail" });
    return { ok: true };
  }

  // "Add from photo" saved these. Into another place, it shows that tab,
  // asking first if a form has unsaved changes.
  function onPhotoAdded(added: Item[], toPlaceId: number) {
    setItems((current) => [...current, ...added]);
    const destination = places.find((candidate) => candidate.id === toPlaceId);
    announce(`Added ${added.length} from your photo to ${destination?.name ?? "that place"}.`);
    if (toPlaceId === placeId) return;
    guard(() => {
      setPlaceId(toPlaceId);
      setItemId(added[0]?.id ?? null);
      setEditor(null);
    });
  }

  // From the check's results: open that item in its tab.
  function jumpTo(toPlaceId: number, toItemId: number) {
    guard(() => {
      setWelcoming(false);
      setOverview(false);
      setPlaceId(toPlaceId);
      setItemId(toItemId);
      setEditor(null);
      setFocusTarget({ to: "detail" });
    });
  }

  const liveRegion = (
    <p className="sr-only" aria-live="polite">
      {announcement}
    </p>
  );
  const checkButton = <CheckButton places={places} items={items} onJump={jumpTo} />;

  if (showWelcome) {
    return (
      <>
        {checkButton}
        <WelcomePanel
          places={places}
          onAdd={onAddPlace}
          onStart={() => {
            const first = places[0];
            setWelcoming(false);
            setPlaceId(first.id);
            setItemId(firstItemIn(items, first.id));
            setFocusTarget({ to: "tab", placeId: first.id });
          }}
        />
        {liveRegion}
      </>
    );
  }

  const editing = editor?.mode === "edit" ? items.find((c) => c.id === editor.itemId) ?? null : null;

  return (
    <>
      {checkButton}
      <section className="window" aria-label="Your stash">
        <h1 className="sr-only">Your stash</h1>
        <PlaceTabs
          places={places}
          counts={counts}
          items={items}
          selectedId={placeId}
          overview={overview}
          onSelect={selectPlace}
          onAdd={onAddPlace}
        />
        {place && !overview && (
          <div role="tabpanel" id="place-panel" aria-labelledby={tabId(place.id)}>
            <PlaceHeader
              key={place.id}
              place={place}
              count={placeItems.length}
              onAllPlaces={showAllPlaces}
              onRename={onRenamePlace}
              onChangeLook={onChangePlaceLook}
              onDelete={onDeletePlace}
            />
            <div className="split">
              <ItemList
                placeName={place.name}
                items={placeItems}
                selectedId={item?.id ?? null}
                onPick={pickItem}
                onLeaveRows={() => {
                  pinnedByClick.current = false;
                }}
                onAdd={() => {
                  guard(() => openEditor({ mode: "add" }));
                }}
                photoButton={
                  <PhotoButton places={places} items={items} placeId={place.id} onAdded={onPhotoAdded} />
                }
              />
              {editor ? (
                <ItemForm
                  key={`${editor.mode === "edit" ? `edit-${editor.itemId}` : `add-${place.id}`}-${formNonce}`}
                  item={editing}
                  placeId={place.id}
                  placeName={place.name}
                  places={places}
                  items={items}
                  onSave={onSaveItem}
                  onAddTo={onAddTo}
                  onCancel={() => {
                    setEditor(null);
                    setFocusTarget(
                      editing ? { to: "row", itemId: editing.id } : { to: "detail" },
                    );
                  }}
                  onDirtyChange={noteDirty}
                  confirmDiscard={waitingToLeave !== null}
                  onDiscard={() => {
                    const leave = waitingToLeave;
                    setWaitingToLeave(null);
                    formDirty.current = false;
                    setFormNonce((n) => n + 1);
                    leave?.();
                  }}
                  onKeepEditing={() => setWaitingToLeave(null)}
                />
              ) : (
                <InspectPanel
                  key={item?.id ?? "none"}
                  item={item}
                  placeName={place.name}
                  now={new Date(now)}
                  emptyPlace={placeItems.length === 0}
                  onEdit={() => item && openEditor({ mode: "edit", itemId: item.id })}
                  onDelete={onDeleteItem}
                  onBack={() => item && setFocusTarget({ to: "row", itemId: item.id })}
                />
              )}
            </div>
          </div>
        )}
      </section>
      {liveRegion}
    </>
  );
}
