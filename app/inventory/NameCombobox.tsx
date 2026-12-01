"use client";

import { type KeyboardEvent, useId, useState } from "react";
import { iconColour } from "@/lib/icon-colours";
import { detailSummary, KIND_LABELS } from "@/lib/inventory";
import { matchSuggestions, type Suggestion } from "@/lib/suggest";
import { ItemIcon } from "../ui/ItemIcon";

// The item name with suggestions, following the WAI-ARIA combobox pattern
// with a listbox popup. The <label> stays with the caller.
export function NameCombobox({
  id,
  value,
  onChange,
  onPick,
  pool,
  invalid = false,
  describedBy,
  autoFocus = false,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  onPick: (suggestion: Suggestion) => void;
  pool: Suggestion[];
  invalid?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = open ? matchSuggestions(value, pool) : [];
  const expanded = matches.length > 0;
  const highlighted = active >= 0 && active < matches.length ? active : -1;

  function pick(suggestion: Suggestion) {
    onPick(suggestion);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
      } else {
        setActive(Math.min(highlighted + 1, matches.length - 1));
      }
    } else if (event.key === "ArrowUp" && expanded) {
      event.preventDefault();
      setActive(Math.max(highlighted - 1, 0));
    } else if (event.key === "Enter" && expanded && highlighted >= 0) {
      // Enter picks the highlighted suggestion; with none, it submits the form.
      event.preventDefault();
      pick(matches[highlighted]);
    } else if (event.key === "Escape" && expanded) {
      // Close only the list, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className="combo">
      <input
        id={id}
        role="combobox"
        className="field"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {expanded && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="combo-list">
          {matches.map((suggestion, index) => (
            <li
              key={`${suggestion.own ? "own" : "starter"}-${suggestion.name}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === highlighted}
              className={`combo-option ${index === highlighted ? "combo-on" : ""}`}
              // Keep focus in the field so the click lands as a pick.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(suggestion)}
            >
              <ItemIcon
                kind={suggestion.kind}
                className="size-7"
                decorative
                colour={iconColour(suggestion.kind, suggestion.details)}
              />
              <span className="min-w-0">
                <span className="combo-name">{suggestion.name}</span>
                <span className="sr-only">, </span>
                <span className="combo-meta">
                  {KIND_LABELS[suggestion.kind]}
                  {Object.keys(suggestion.details).length > 0 &&
                    ` · ${detailSummary(suggestion.kind, suggestion.details)}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
