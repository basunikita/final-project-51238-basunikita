"use client";

import { QUANTITY_MAX } from "@/lib/inventory";

function wholeNumber(value: string): number | null {
  return /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
}

// One step up or down, kept within 1 to 99. From something that isn't a
// number yet, + gives 1.
function step(value: string, by: 1 | -1): string {
  const from = wholeNumber(value) ?? (by > 0 ? 0 : 2);
  return String(Math.min(QUANTITY_MAX, Math.max(1, from + by)));
}

// How many: − and + around a field that can also be typed in. With an item's
// name, as in a list of several, the labels name it and "How many" is only
// read out.
export function QuantityStepper({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  itemName,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  invalid: boolean;
  describedBy?: string;
  itemName?: string;
}) {
  const number = wholeNumber(value);
  const of = itemName ? ` ${itemName}` : "";
  return (
    <div>
      <label htmlFor={id} className={itemName ? "sr-only" : "field-label"}>
        How many{of}
      </label>
      <div className="stepper">
        <button
          type="button"
          className="btn btn-small stepper-btn"
          aria-label={`One fewer${of}`}
          disabled={number !== null && number <= 1}
          onClick={() => onChange(step(value, -1))}
        >
          −
        </button>
        <input
          id={id}
          className="field stepper-input"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="btn btn-small stepper-btn"
          aria-label={`One more${of}`}
          disabled={number !== null && number >= QUANTITY_MAX}
          onClick={() => onChange(step(value, 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}
