"use client";

// "You have 2 like this: …" in the add and edit form. Calm, not a warning:
// stocking up is sometimes the point. The status region stays mounted so
// screen readers hear the line when it appears.
export function LikeThisLine({
  line,
  addLabel,
  pending,
  onAdd,
}: {
  line: string | null;
  addLabel: string | null;
  pending: boolean;
  onAdd: () => void;
}) {
  return (
    <div role="status">
      {line && (
        <div className="like-this">
          <p className="m-0 min-w-0 wrap-anywhere">{line}</p>
          {addLabel && (
            <>
              <button type="button" className="btn btn-small" disabled={pending} onClick={onAdd}>
                {addLabel}
              </button>
              <p className="m-0 basis-full text-sm font-bold">
                That raises its count. Save keeps this one as its own item.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
