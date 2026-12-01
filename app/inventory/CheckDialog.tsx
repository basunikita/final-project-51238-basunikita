"use client";

import { useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { checkStash, countLine, placesLine, usedUpLine } from "@/lib/check";
import { iconColour } from "@/lib/icon-colours";
import {
  type Details,
  detailsForKind,
  type Item,
  type Kind,
  normaliseName,
  type Place,
  STATE_LABELS,
} from "@/lib/inventory";
import { PRODUCTS } from "@/lib/products";
import { guessKind, type Suggestion, suggestionPool } from "@/lib/suggest";
import { ItemIcon } from "../ui/ItemIcon";
import { DetailsDisclosure } from "./DetailsPicker";
import { KindPicker } from "./KindPicker";
import { NameCombobox } from "./NameCombobox";
import { CHECK_SLOT_ID } from "./slots";

const noSubscription = () => () => {};

// "Do I have this?" in the header, for checking in a shop before buying.
// The slot is null on the server and while hydrating, so both render the same.
export function CheckButton({
  places,
  items,
  onJump,
}: {
  places: Place[];
  items: Item[];
  onJump: (placeId: number, itemId: number) => void;
}) {
  const slot = useSyncExternalStore(
    noSubscription,
    () => document.getElementById(CHECK_SLOT_ID),
    () => null,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [open, setOpen] = useState(false);
  if (!slot) return null;

  return createPortal(
    <>
      <button
        type="button"
        className="btn btn-small btn-primary whitespace-nowrap"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Do I have this?
      </button>
      {/* Escape and Close return focus to the button, as dialogs do natively. */}
      <dialog
        ref={dialog}
        className="check-dialog"
        aria-labelledby={headingId}
        onClose={() => setOpen(false)}
      >
        {open && (
          <CheckPanel
            headingId={headingId}
            places={places}
            items={items}
            onClose={() => dialog.current?.close()}
            onJump={(placeId, itemId) => {
              dialog.current?.close();
              onJump(placeId, itemId);
            }}
          />
        )}
      </dialog>
    </>,
    slot,
  );
}

function CheckPanel({
  headingId,
  places,
  items,
  onClose,
  onJump,
}: {
  headingId: string;
  places: Place[];
  items: Item[];
  onClose: () => void;
  onJump: (placeId: number, itemId: number) => void;
}) {
  const id = useId();
  const pool = useMemo(() => suggestionPool(items, PRODUCTS), [items]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [details, setDetails] = useState<Details>({});
  // Until a tile or a suggestion is picked, a type word in the name sets the type.
  const [kindChosen, setKindChosen] = useState(false);

  function chooseKind(next: Kind) {
    setKind(next);
    setDetails((current) => detailsForKind(next, current));
  }

  // The guess comes from the whole name each time, so "pen" on the way to
  // "Pentel" doesn't stick, and no type word means no type: then the name
  // is looked up across every type.
  function changeName(next: string) {
    setName(next);
    if (!kindChosen) setKind(guessKind(next));
  }

  function pickSuggestion(suggestion: Suggestion) {
    setName(suggestion.name);
    setKind(suggestion.kind);
    setDetails(suggestion.details);
    setKindChosen(true);
  }

  const placeNames = new Map(places.map((place) => [place.id, place.name]));
  // A name alone is enough to answer: in a shop people type it their own way
  // and may not pick a type.
  const asked = kind !== null || normaliseName(name) !== "";
  const kindDetails = kind === null ? {} : detailsForKind(kind, details);
  const result = asked
    ? checkStash(items, places, { kind, name, details: kindDetails, nameMatch: "words" })
    : null;

  let status;
  if (places.length === 0) {
    status = (
      <>
        <p className="m-0">Your stash is empty. Add a place first.</p>
        <button type="button" className="btn btn-small btn-primary mt-2" onClick={onClose}>
          Add a place
        </button>
      </>
    );
  } else if (result === null) {
    status = <p className="empty">Pick what you&apos;re about to buy.</p>;
  } else if (result.count === 0) {
    status = <p className="empty">Nothing like this yet.</p>;
  } else {
    status = (
      <>
        <p className="check-count">{countLine(kind, result.count, result.broad)}</p>
        <p className="m-0 font-extrabold text-muted wrap-anywhere">{placesLine(result.places)}</p>
      </>
    );
  }

  return (
    <div className="grid gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <h2 id={headingId} className="m-0 text-2xl">
          Do I already have this?
        </h2>
        <button type="button" className="btn btn-small shrink-0" onClick={onClose}>
          Close
        </button>
      </div>

      <div>
        <label htmlFor={`${id}-name`} className="field-label">
          Name
        </label>
        <NameCombobox
          id={`${id}-name`}
          value={name}
          onChange={changeName}
          onPick={pickSuggestion}
          pool={pool}
          placeholder="What you're about to buy"
          autoFocus
        />
      </div>

      <KindPicker
        name={`${id}-kind`}
        value={kind}
        onChange={(next) => {
          chooseKind(next);
          setKindChosen(true);
        }}
      />
      {/* Tucked away like the add form's, so the answer stays in view on a phone. */}
      {kind && <DetailsDisclosure kind={kind} details={details} onChange={setDetails} />}

      <div className="check-result">
        <div role="status">{status}</div>
        {result && result.matches.length > 0 && (
          <ul className="m-0 mt-2 grid list-none gap-1.5 p-0" aria-label="What you have like this">
            {result.matches.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="check-row"
                  onClick={() => onJump(item.placeId, item.id)}
                >
                  <ItemIcon
                    kind={item.kind}
                    className="size-8"
                    decorative
                    colour={iconColour(item.kind, item.details)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="check-row-name">{item.name}</span>
                    <span className="check-row-meta">
                      {placeNames.get(item.placeId)} · {STATE_LABELS[item.state]}
                    </span>
                  </span>
                  {item.quantity > 1 && (
                    <span className="li-qty">
                      <span aria-hidden="true">×{item.quantity}</span>
                      <span className="sr-only">, {item.quantity} of them</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {result && result.usedUp.length > 0 && (
          <p className="m-0 mt-2 text-sm font-extrabold text-muted wrap-anywhere">
            {usedUpLine(result.usedUpPlaces)}
          </p>
        )}
      </div>
    </div>
  );
}
