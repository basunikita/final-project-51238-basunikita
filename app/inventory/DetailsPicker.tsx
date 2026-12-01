"use client";

import { useId, useState } from "react";
import { DETAILS, type Details, detailSummary, type Kind } from "@/lib/inventory";

// One row of chips per detail of the type. Pressing the picked chip again
// clears that detail, since every detail is optional.
export function DetailChips({
  kind,
  details,
  onChange,
}: {
  kind: Kind;
  details: Details;
  onChange: (next: Details) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-2.5">
      {DETAILS[kind].map((spec) => {
        const labelId = `${id}-${spec.key}`;
        return (
          <div key={spec.key} role="group" aria-labelledby={labelId}>
            <span id={labelId} className="field-label">
              {spec.label}
            </span>
            <div className="chip-row">
              {spec.options.map((option) => {
                const picked = details[spec.key] === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className="chip chip-detail"
                    aria-pressed={picked}
                    onClick={() => {
                      const next = { ...details };
                      if (picked) delete next[spec.key];
                      else next[spec.key] = option.value;
                      onChange(next);
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The form's Details: one summary line, with the chips tucked behind Edit so
// adding an item stays as short as in v1.
export function DetailsDisclosure({
  kind,
  details,
  onChange,
}: {
  kind: Kind;
  details: Details;
  onChange: (next: Details) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <span className="field-label">Details</span>
      <div className="summary-line">
        <span className="min-w-0 wrap-anywhere">{detailSummary(kind, details)}</span>
        <button
          type="button"
          className="link-btn shrink-0"
          aria-expanded={open}
          aria-controls={`${id}-chips`}
          onClick={() => setOpen((was) => !was)}
        >
          Edit<span className="sr-only"> details</span>{" "}
          <span aria-hidden="true">{open ? "▾" : "▸"}</span>
        </button>
      </div>
      <div id={`${id}-chips`} hidden={!open} className="mt-2.5">
        <DetailChips kind={kind} details={details} onChange={onChange} />
      </div>
    </div>
  );
}
