"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { iconColour } from "@/lib/icon-colours";
import { deletePlaceBlockedMessage, type Fail, type Item, type Place, SAVE_FAILED } from "@/lib/inventory";
import {
  PLACE_COLOUR_LABELS,
  PLACE_COLOUR_NAMES,
  PLACE_COLOURS,
  PLACE_TYPE_LABELS,
  PLACE_TYPES,
  type PlaceLook,
  placeLook,
} from "@/lib/places";
import { ItemIcon } from "../ui/ItemIcon";
import { PlaceArt } from "../ui/PlaceArt";
import { PlaceNameForm } from "./PlaceNameForm";
import { Problem } from "./Problem";

const PEEK = 3;

function countLine(count: number, newCount: number): string {
  if (count === 0) return "Empty for now";
  const items = count === 1 ? "1 item" : `${count} items`;
  return newCount > 0 ? `${items} · ${newCount} new` : items;
}

export function tabId(placeId: number): string {
  return `place-tab-${placeId}`;
}

// The places as tabs, each with its item count, and a "+" tab at the end
// that names a new place. On the overview the same tabs are drawn as big
// fields of colour, two per row; inside a place they're a strip.
export function PlaceTabs({
  places,
  counts,
  items,
  selectedId,
  overview,
  onSelect,
  onAdd,
}: {
  places: Place[];
  counts: Map<number, number>;
  items: Item[];
  selectedId: number | null;
  overview: boolean;
  onSelect: (placeId: number) => void;
  onAdd: (name: string) => Promise<{ ok: true } | Fail>;
}) {
  const [adding, setAdding] = useState(false);
  const tabs = useRef(new Map<number, HTMLButtonElement>());

  useEffect(() => {
    if (selectedId !== null) {
      tabs.current.get(selectedId)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [selectedId]);

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = places.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % places.length
        : event.key === "ArrowLeft"
          ? (index - 1 + places.length) % places.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    // On the overview the arrows only move between fields; Enter opens one.
    if (!overview) onSelect(places[next].id);
    tabs.current.get(places[next].id)?.focus();
  }

  // With no place chosen yet, the first field takes the keyboard's Tab stop.
  const focusable = selectedId ?? places[0]?.id ?? null;
  const addButton = (
    <button
      type="button"
      className={overview ? "place-add" : "tab tab-add"}
      aria-label="Add a place"
      aria-expanded={adding}
      aria-controls={adding ? "new-place-form" : undefined}
      onClick={() => setAdding((open) => !open)}
    >
      {overview ? <span aria-hidden="true">＋ Add a place</span> : "+"}
    </button>
  );

  return (
    <div>
      <div className={overview ? "place-overview" : "tabbar"}>
        <div role="tablist" aria-label="Places" className={overview ? "place-grid" : "tabs"}>
          {places.map((place, index) => {
            const selected = !overview && place.id === selectedId;
            const count = counts.get(place.id) ?? 0;
            const look = placeLook(place);
            const inside = overview ? items.filter((item) => item.placeId === place.id) : [];
            return (
              <button
                key={place.id}
                ref={(element) => {
                  if (element) tabs.current.set(place.id, element);
                  else tabs.current.delete(place.id);
                }}
                type="button"
                role="tab"
                id={tabId(place.id)}
                aria-selected={selected}
                aria-controls={overview ? undefined : "place-panel"}
                tabIndex={place.id === focusable ? 0 : -1}
                data-place-id={place.id}
                className={overview ? "place-field" : `tab ${selected ? "tab-on" : ""}`}
                // The open place's tab matches its band below.
                style={overview || selected ? { background: PLACE_COLOURS[look.colour] } : undefined}
                data-colour={look.colour}
                onClick={() => onSelect(place.id)}
                onKeyDown={(event) => moveWithKeys(event, index)}
              >
                {overview ? (
                  <>
                    <PlaceArt type={look.art} className="place-field-art" />
                    <span className="min-w-0">
                      <span className="place-field-name">{place.name}</span>
                      <span className="place-field-count">
                        <span className="sr-only">, </span>
                        {countLine(count, inside.filter((item) => item.state === "unused").length)}
                      </span>
                      {inside.length > 0 && (
                        <span className="place-field-peek" aria-hidden="true">
                          {inside.slice(0, PEEK).map((item) => (
                            <ItemIcon
                              key={item.id}
                              kind={item.kind}
                              className="size-7"
                              decorative
                              colour={iconColour(item.kind, item.details)}
                            />
                          ))}
                        </span>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    {place.name}
                    <span className="count">
                      <span className="sr-only">, </span>
                      {count}
                      <span className="sr-only">{count === 1 ? " item" : " items"}</span>
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        {addButton}
      </div>
      {adding && (
        <div id="new-place-form" className="panel mb-3">
          <PlaceNameForm
            label="Name the new place"
            submitLabel="Add place"
            placeholder="Small box"
            autoFocus
            onSubmit={async (name) => {
              const result = await onAdd(name);
              if (result.ok) setAdding(false);
              return result;
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}
    </div>
  );
}

// The selected place's band: its colour and drawing, its name, the way back
// to all places, and its Rename and Delete options.
export function PlaceHeader({
  place,
  count,
  onAllPlaces,
  onRename,
  onChangeLook,
  onDelete,
}: {
  place: Place;
  count: number;
  onAllPlaces: () => void;
  onRename: (name: string) => Promise<{ ok: true } | Fail>;
  onChangeLook: (look: PlaceLook) => Promise<{ ok: true } | Fail>;
  onDelete: () => Promise<{ ok: true } | Fail>;
}) {
  // While Change look is open, the band shows the look being chosen.
  const [draft, setDraft] = useState<PlaceLook | null>(null);
  const [savingLook, setSavingLook] = useState(false);
  const look = draft ?? placeLook(place);

  async function saveLook() {
    if (!draft || savingLook) return;
    setSavingLook(true);
    setError("");
    try {
      const result = await onChangeLook(draft);
      if (result.ok) setDraft(null);
      else setError(result.message);
    } catch {
      setError(SAVE_FAILED);
    } finally {
      setSavingLook(false);
    }
  }
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  async function confirmDelete() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const result = await onDelete();
      if (!result.ok) {
        setError(result.message);
        setConfirming(false);
      }
    } catch {
      setError(SAVE_FAILED);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <div className="mb-3">
      <div
        className="place-band"
        style={{ background: PLACE_COLOURS[look.colour] }}
        data-art={look.art}
        data-colour={look.colour}
      >
        <PlaceArt type={look.art} className="place-band-art" />
        <div className="min-w-0 flex-1">
          <button type="button" className="link-button" onClick={onAllPlaces}>
            <span aria-hidden="true">← </span>All places
          </button>
          <h2 className="m-0 text-2xl wrap-anywhere">{place.name}</h2>
        </div>
        <button
          type="button"
          className="btn btn-small"
          aria-label={`Options for ${place.name}`}
          aria-expanded={optionsOpen}
          aria-controls={optionsOpen ? "place-options" : undefined}
          onClick={() => setOptionsOpen((open) => !open)}
        >
          ⋯
        </button>
      </div>
      {optionsOpen && (
        <div id="place-options" className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              setOptionsOpen(false);
              setConfirming(false);
              setError("");
              setRenaming(true);
            }}
          >
            Rename
          </button>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              setOptionsOpen(false);
              setRenaming(false);
              setConfirming(false);
              setError("");
              setDraft(placeLook(place));
            }}
          >
            Change look
          </button>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              setOptionsOpen(false);
              setRenaming(false);
              if (count > 0) {
                setError(deletePlaceBlockedMessage(place.name, count));
              } else {
                setError("");
                setConfirming(true);
              }
            }}
          >
            Delete place
          </button>
        </div>
      )}
      {draft && (
        <div className="look-panel">
          <div role="group" aria-labelledby={`look-art-${place.id}`}>
            <p id={`look-art-${place.id}`} className="field-label">
              Drawing
            </p>
            <div className="look-options">
              {PLACE_TYPES.map((art) => (
                <button
                  key={art}
                  type="button"
                  className="look-option"
                  aria-pressed={draft.art === art}
                  onClick={() => setDraft({ ...draft, art })}
                >
                  <PlaceArt type={art} className="size-10" />
                  {PLACE_TYPE_LABELS[art]}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby={`look-colour-${place.id}`}>
            <p id={`look-colour-${place.id}`} className="field-label">
              Colour
            </p>
            <div className="look-options">
              {PLACE_COLOUR_NAMES.map((colour) => (
                <button
                  key={colour}
                  type="button"
                  className="look-option"
                  aria-pressed={draft.colour === colour}
                  onClick={() => setDraft({ ...draft, colour })}
                >
                  <span className="look-swatch" style={{ background: PLACE_COLOURS[colour] }} aria-hidden="true" />
                  {PLACE_COLOUR_LABELS[colour]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={savingLook} onClick={saveLook}>
              {savingLook ? "Saving…" : "Save look"}
            </button>
            <button type="button" className="btn" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {renaming && (
        <PlaceNameForm
          label={`Rename ${place.name}`}
          submitLabel="Save"
          initial={place.name}
          autoFocus
          onSubmit={async (name) => {
            const result = await onRename(name);
            if (result.ok) setRenaming(false);
            return result;
          }}
          onCancel={() => setRenaming(false)}
        />
      )}
      {confirming && (
        <div className="panel mt-2 flex flex-wrap items-center gap-2">
          <p className="m-0 flex-1 basis-40 font-extrabold wrap-anywhere">Delete {place.name}?</p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            autoFocus
            onClick={confirmDelete}
          >
            {pending ? "Deleting…" : "Delete"}
          </button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>
            Keep it
          </button>
        </div>
      )}
      <Problem message={error} />
    </div>
  );
}
