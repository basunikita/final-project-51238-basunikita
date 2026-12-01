"use client";

import { useEffect, useId, useRef, useState } from "react";
import { iconColour } from "@/lib/icon-colours";
import {
  checkItemName,
  detailSummary,
  ITEM_NAME_MAX,
  type Item,
  KIND_LABELS,
  type Place,
  QUANTITY_MAX,
  QUANTITY_PROBLEM,
  SAVE_FAILED,
  SESSION_ENDED,
} from "@/lib/inventory";
import {
  type Find,
  type FindDraft,
  likeOneHere,
  PHOTO_LONG_EDGE,
  PHOTO_MAX_BYTES,
  type ReadAnswer,
} from "@/lib/photo";
import { ItemIcon } from "../ui/ItemIcon";
import { addItems } from "./actions";
import { Problem } from "./Problem";
import { QuantityStepper } from "./QuantityStepper";

// "Add from photo": the photo is shrunk here, read by /api/photo-read, and
// what it found is listed to check. Nothing is saved until Add.

// The name starts as the model's guess and can be corrected before adding.
type Row = { find: Find; ticked: boolean; quantity: string; name: string };
type Step =
  | { name: "reading" }
  | { name: "found"; rows: Row[] }
  | { name: "nothing" }
  | { name: "unreadable" }
  | { name: "limit" }
  | { name: "session" };

function foundLine(count: number): string {
  return count === 1 ? "Found 1 thing" : `Found ${count} things`;
}

function validQuantity(value: string): boolean {
  return /^\d+$/.test(value.trim()) && Number(value) >= 1 && Number(value) <= QUANTITY_MAX;
}

// Unsure finds, and ones that look like something already here, start
// unticked: they're only added if you tick them.
function rowsFor(finds: Find[], items: Item[], placeId: number): Row[] {
  return finds.map((find) => ({
    find,
    ticked: find.sure && likeOneHere(find, items, placeId) === null,
    quantity: String(find.quantity),
    name: find.name,
  }));
}

// Scaled so the long edge is at most PHOTO_LONG_EDGE, as a JPEG. Throws
// for a file the browser can't open, such as a HEIC on desktop Chrome.
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_LONG_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || blob.size > PHOTO_MAX_BYTES) throw new Error("Couldn't make a small enough JPEG");
  return blob;
}

function stepFor(answer: ReadAnswer, items: Item[], placeId: number): Step {
  if (answer.ok) {
    return answer.finds.length === 0 ? { name: "nothing" } : { name: "found", rows: rowsFor(answer.finds, items, placeId) };
  }
  if (answer.problem === "limit") return { name: "limit" };
  if (answer.problem === "session") return { name: "session" };
  return { name: "unreadable" };
}

export function PhotoButton({
  places,
  items,
  placeId,
  onAdded,
}: {
  places: Place[];
  items: Item[];
  placeId: number;
  onAdded: (added: Item[], placeId: number) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const reading = useRef<AbortController | null>(null);
  const saving = useRef(false);
  // The shrunk photo and its name, so "Try again" can send it again.
  const lastPhoto = useRef<{ jpeg: Blob; name: string } | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [destination, setDestination] = useState(placeId);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProblem, setSaveProblem] = useState("");

  useEffect(() => () => reading.current?.abort(), []);
  useEffect(() => {
    if (!thumb) return;
    return () => URL.revokeObjectURL(thumb);
  }, [thumb]);

  function choosePhoto() {
    input.current?.click();
  }

  function open() {
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  async function send(jpeg: Blob, name: string, target: number) {
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    setStep({ name: "reading" });
    setSaveProblem("");
    try {
      const form = new FormData();
      form.append("photo", jpeg, name);
      const response = await fetch("/api/photo-read", { method: "POST", body: form, signal: controller.signal });
      const answer = (await response.json()) as ReadAnswer;
      if (controller.signal.aborted) return;
      setStep(stepFor(answer, items, target));
    } catch {
      if (!controller.signal.aborted) setStep({ name: "unreadable" });
    }
  }

  async function readFile(file: File) {
    reading.current?.abort();
    // A fresh photo starts on the current tab; Retake keeps the place picked.
    const target = dialog.current?.open && places.some((place) => place.id === destination) ? destination : placeId;
    setDestination(target);
    setStep({ name: "reading" });
    setThumb(null);
    lastPhoto.current = null;
    open();
    let jpeg: Blob;
    try {
      jpeg = await shrink(file);
    } catch {
      setStep({ name: "unreadable" });
      return;
    }
    lastPhoto.current = { jpeg, name: file.name };
    setThumb(URL.createObjectURL(jpeg));
    await send(jpeg, file.name, target);
  }

  function tryAgain() {
    if (lastPhoto.current) void send(lastPhoto.current.jpeg, lastPhoto.current.name, destination);
    else choosePhoto();
  }

  function close() {
    dialog.current?.close();
  }

  function changeRows(change: (rows: Row[]) => Row[]) {
    setStep((current) => (current?.name === "found" ? { name: "found", rows: change(current.rows) } : current));
  }

  // Keeps what the person unticked, ticked and counted. Only a row that now
  // looks like something in the new place is unticked.
  function changeDestination(next: number) {
    const before = destination;
    setDestination(next);
    changeRows((current) =>
      current.map((row) => {
        const named = { kind: row.find.kind, name: row.name };
        return likeOneHere(named, items, next) && !likeOneHere(named, items, before) ? { ...row, ticked: false } : row;
      }),
    );
  }

  const rows = step?.name === "found" ? step.rows : [];
  const ticked = rows.filter((row) => row.ticked);
  const badCount = ticked.some((row) => !validQuantity(row.quantity));
  const nameProblem = ticked.map((row) => checkItemName(row.name)).find((checked) => !checked.ok);
  const destinationName = places.find((place) => place.id === destination)?.name ?? "";

  async function add() {
    if (saving.current || ticked.length === 0 || badCount || nameProblem) return;
    saving.current = true;
    setIsSaving(true);
    setSaveProblem("");
    const drafts: FindDraft[] = ticked.map((row) => ({
      kind: row.find.kind,
      name: row.name.trim(),
      details: row.find.details,
      quantity: Number(row.quantity),
    }));
    // The action itself can fail, as when the network drops or a deploy
    // replaces it; then the person can press Add again.
    let result: Awaited<ReturnType<typeof addItems>>;
    try {
      result = await addItems(destination, drafts);
    } catch {
      result = { ok: false, message: SAVE_FAILED };
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
    if (!result.ok) {
      setSaveProblem(result.message);
      return;
    }
    close();
    onAdded(result.items, destination);
  }

  let body;
  if (step?.name === "reading") {
    body = (
      <div className="photo-reading">
        <ItemIcon kind="notebook" className="photo-reading-icon size-12" decorative />
        <p role="status" className="m-0 font-extrabold">
          Reading your photo…
        </p>
        <button type="button" className="btn btn-small" onClick={close}>
          Cancel
        </button>
      </div>
    );
  } else if (step?.name === "nothing") {
    body = (
      <div className="grid justify-items-start gap-2">
        <p role="status" className="m-0 font-extrabold">
          Couldn&apos;t find any stationery in that photo.
        </p>
        <button type="button" className="btn btn-small btn-primary" onClick={choosePhoto}>
          Try another photo
        </button>
      </div>
    );
  } else if (step?.name === "unreadable") {
    body = (
      <div className="grid justify-items-start gap-2">
        <p role="alert" className="m-0 font-extrabold">
          Couldn&apos;t read that photo. Try again.
        </p>
        <button type="button" className="btn btn-small btn-primary" onClick={tryAgain}>
          Try again
        </button>
      </div>
    );
  } else if (step?.name === "limit") {
    body = (
      <p role="alert" className="m-0 font-extrabold">
        That&apos;s 50 photos today. You can add more tomorrow.
      </p>
    );
  } else if (step?.name === "session") {
    body = <Problem message={SESSION_ENDED} />;
  } else if (step?.name === "found") {
    body = (
      <>
        <div role="status">
          <p className="check-count">{foundLine(rows.length)}</p>
          <p className="m-0 font-extrabold text-muted">Untick anything that&apos;s wrong.</p>
        </div>
        <ul className="m-0 grid list-none gap-2 p-0" aria-label="What's in your photo">
          {rows.map((row, index) => {
            const like = likeOneHere({ kind: row.find.kind, name: row.name }, items, destination);
            const summary = detailSummary(row.find.kind, row.find.details);
            const rowId = `${id}-row-${index}`;
            // Once renamed, the person has said what it is.
            const unsure = !row.find.sure && row.name === row.find.name;
            const nameInvalid = !checkItemName(row.name).ok;
            return (
              <li key={rowId} className={row.ticked ? "photo-row" : "photo-row photo-row-off"}>
                <input
                  type="checkbox"
                  className="photo-tick"
                  aria-label={`Add ${row.find.name}`}
                  checked={row.ticked}
                  onChange={(event) => {
                    const on = event.target.checked;
                    changeRows((current) => current.map((r, i) => (i === index ? { ...r, ticked: on } : r)));
                  }}
                />
                <ItemIcon
                  kind={row.find.kind}
                  className="size-8 shrink-0"
                  decorative
                  colour={iconColour(row.find.kind, row.find.details)}
                />
                <span className="min-w-0 flex-1">
                  {/* Labelled by the model's guess, so the label holds still while typing. */}
                  <input
                    className="field photo-name"
                    aria-label={`Name of ${row.find.name}`}
                    value={row.name}
                    maxLength={ITEM_NAME_MAX}
                    autoComplete="off"
                    aria-invalid={nameInvalid ? true : undefined}
                    onChange={(event) => {
                      const next = event.target.value;
                      changeRows((current) => current.map((r, i) => (i === index ? { ...r, name: next } : r)));
                    }}
                  />
                  <span className="check-row-meta">
                    {KIND_LABELS[row.find.kind]}
                    {summary === "None yet" ? "" : ` · ${summary}`}
                  </span>
                  {(unsure || like) && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {unsure && <span className="photo-badge">Not sure which</span>}
                      {like && <span className="photo-badge">Like one here: {like.name}</span>}
                    </span>
                  )}
                </span>
                <span className="photo-qty">
                  <QuantityStepper
                    id={`${rowId}-qty`}
                    value={row.quantity}
                    onChange={(next) =>
                      changeRows((current) => current.map((r, i) => (i === index ? { ...r, quantity: next } : r)))
                    }
                    invalid={!validQuantity(row.quantity)}
                    itemName={row.find.name}
                  />
                </span>
              </li>
            );
          })}
        </ul>
        <div className="photo-foot">
          {nameProblem && !nameProblem.ok && <p className="error m-0">{nameProblem.message}</p>}
          {badCount && <p className="error m-0">{QUANTITY_PROBLEM}</p>}
          <Problem message={saveProblem} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={`${id}-place`} className="font-extrabold">
              Add to
            </label>
            <select
              id={`${id}-place`}
              className="field photo-place"
              value={destination}
              onChange={(event) => changeDestination(Number(event.target.value))}
            >
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={ticked.length === 0 || badCount || Boolean(nameProblem) || isSaving}
            onClick={add}
          >
            {isSaving ? "Adding…" : ticked.length === 0 ? "Tick something to add" : `Add ${ticked.length} to ${destinationName}`}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <button type="button" className="btn btn-small" onClick={choosePhoto}>
        Add from photo
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void readFile(file);
        }}
      />
      {/* Escape and Close stop a read that's still going. */}
      <dialog
        ref={dialog}
        className="check-dialog photo-dialog"
        aria-labelledby={`${id}-title`}
        onClose={() => {
          reading.current?.abort();
          setStep(null);
        }}
      >
        {step && (
          <div className="grid gap-3.5">
            <div className="flex items-start justify-between gap-3">
              <h2 id={`${id}-title`} className="m-0 text-2xl">
                From your photo
              </h2>
              <button type="button" className="btn btn-small shrink-0" onClick={close}>
                Close
              </button>
            </div>
            {thumb && (
              <div className="flex items-center gap-3">
                {/* A local preview of the shrunk photo; next/image adds nothing for a blob URL. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb} alt="Your photo" className="photo-thumb" />
                {step.name !== "reading" && (
                  <button type="button" className="btn btn-small" onClick={choosePhoto}>
                    Retake
                  </button>
                )}
              </div>
            )}
            {body}
          </div>
        )}
      </dialog>
    </>
  );
}
