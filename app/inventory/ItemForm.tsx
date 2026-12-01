"use client";

import { type FormEvent, useId, useMemo, useRef, useState } from "react";
import {
  checkItemName,
  checkQuantity,
  type Details,
  detailsForKind,
  type Fail,
  type Item,
  type ItemInput,
  type ItemState,
  type Kind,
  type Place,
  SAVE_FAILED,
  STATE_LABELS,
  STATES,
} from "@/lib/inventory";
import { PRODUCTS } from "@/lib/products";
import { guessKind, type Suggestion, suggestionPool } from "@/lib/suggest";
import { DetailsDisclosure } from "./DetailsPicker";
import { DETAIL_HEADING_ID } from "./InspectPanel";
import { KindPicker } from "./KindPicker";
import { NameCombobox } from "./NameCombobox";
import { Problem } from "./Problem";
import { QuantityStepper } from "./QuantityStepper";

// Adding and editing share one form. Adding files the item into the selected
// tab's place; editing can also move it to another place.
export function ItemForm({
  item,
  placeId,
  placeName,
  places,
  items,
  onSave,
  onCancel,
}: {
  item: Item | null;
  placeId: number;
  placeName: string;
  places: Place[];
  items: Item[];
  onSave: (input: ItemInput) => Promise<{ ok: true } | Fail>;
  onCancel: () => void;
}) {
  const id = useId();
  const pool = useMemo(() => suggestionPool(items, PRODUCTS), [items]);
  // While adding, a type word in the name sets the type until the person
  // picks a type or a suggestion. Editing never guesses.
  const [kindChosen, setKindChosen] = useState(item !== null);
  const [name, setName] = useState(item?.name ?? "");
  const [kind, setKind] = useState<Kind>(item?.kind ?? "notebook");
  const [details, setDetails] = useState<Details>(item?.details ?? {});
  const [state, setState] = useState<ItemState>(item?.state ?? "unused");
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [place, setPlace] = useState(item?.placeId ?? placeId);
  const [nameError, setNameError] = useState("");
  const [quantityError, setQuantityError] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  // A new type keeps only the details that belong to it.
  function chooseKind(next: Kind) {
    setKind(next);
    setDetails((current) => detailsForKind(next, current));
  }

  function changeName(next: string) {
    setName(next);
    if (kindChosen) return;
    const guess = guessKind(next);
    if (guess !== null && guess !== kind) chooseKind(guess);
  }

  function pickSuggestion(suggestion: Suggestion) {
    setName(suggestion.name);
    setKind(suggestion.kind);
    setDetails(suggestion.details);
    setKindChosen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setError("");
    const checkedName = checkItemName(name);
    const checkedQuantity = checkQuantity(quantity);
    setNameError(checkedName.ok ? "" : checkedName.message);
    setQuantityError(checkedQuantity.ok ? "" : checkedQuantity.message);
    if (!checkedName.ok || !checkedQuantity.ok) return;
    busy.current = true;
    setPending(true);
    try {
      const result = await onSave({
        placeId: place,
        name: checkedName.value,
        kind,
        state,
        details: detailsForKind(kind, details),
        quantity: checkedQuantity.value,
      });
      if (!result.ok) setError(result.message);
    } catch {
      setError(SAVE_FAILED);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <section className="detail" aria-labelledby={DETAIL_HEADING_ID}>
      <h2 id={DETAIL_HEADING_ID} tabIndex={-1} className="mt-0 mb-3 text-xl wrap-anywhere">
        {item ? `Edit ${item.name}` : `New item in ${placeName}`}
      </h2>
      <form onSubmit={submit} noValidate className="grid gap-3.5">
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
            placeholder="Mnemosyne A5 Spiral"
            autoFocus
            invalid={nameError !== ""}
            describedBy={`${id}-name-problem`}
          />
          <Problem id={`${id}-name-problem`} message={nameError} />
        </div>

        <KindPicker
          name={`${id}-kind`}
          value={kind}
          onChange={(next) => {
            chooseKind(next);
            setKindChosen(true);
          }}
        />

        <DetailsDisclosure kind={kind} details={details} onChange={setDetails} />

        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-40 flex-1">
            <label htmlFor={`${id}-state`} className="field-label">
              State
            </label>
            <select
              id={`${id}-state`}
              className="field"
              value={state}
              onChange={(event) => setState(event.target.value as ItemState)}
            >
              {STATES.map((option) => (
                <option key={option} value={option}>
                  {STATE_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <QuantityStepper
              id={`${id}-quantity`}
              value={quantity}
              onChange={setQuantity}
              invalid={quantityError !== ""}
              describedBy={`${id}-quantity-problem`}
            />
            <Problem id={`${id}-quantity-problem`} message={quantityError} />
          </div>
        </div>

        {item && (
          <div>
            <label htmlFor={`${id}-place`} className="field-label">
              Place
            </label>
            <select
              id={`${id}-place`}
              className="field"
              value={place}
              onChange={(event) => setPlace(Number(event.target.value))}
            >
              {places.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
        <Problem message={error} />
      </form>
    </section>
  );
}
