"use client";

import { KIND_LABELS, KINDS, type Kind } from "@/lib/inventory";
import { ItemIcon } from "../ui/ItemIcon";

// The four type tiles. `null` means none is picked yet, which only the
// "Do I have this?" check starts with.
export function KindPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Kind | null;
  onChange: (kind: Kind) => void;
}) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="field-label">Type</legend>
      <div className="kind-picker">
        {KINDS.map((option) => (
          <label key={option} className="kind-option">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            <ItemIcon kind={option} className="size-9" decorative />
            {KIND_LABELS[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
