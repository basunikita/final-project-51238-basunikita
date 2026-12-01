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

// How many: − and + around a field that can also be typed in.
export function QuantityStepper({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  invalid: boolean;
  describedBy: string;
}) {
  const number = wholeNumber(value);
  return (
    <div>
      <label htmlFor={id} className="field-label">
        How many
      </label>
      <div className="stepper">
        <button
          type="button"
          className="btn btn-small stepper-btn"
          aria-label="One fewer"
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
          aria-label="One more"
          disabled={number !== null && number >= QUANTITY_MAX}
          onClick={() => onChange(step(value, 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}
