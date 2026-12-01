"use client";

import Link from "next/link";
import { CHANGED_ELSEWHERE, SESSION_ENDED } from "@/lib/inventory";

// The alert region stays mounted, so screen readers announce a message as
// soon as it appears.
export function Problem({ id, message }: { id?: string; message: string }) {
  return (
    <div id={id} role="alert">
      {message && (
        <p className="error">
          {message === SESSION_ENDED ? (
            <>
              Your session ended.{" "}
              {/* A new tab, so what's typed here survives signing in again. */}
              <Link
                href="/sign-in?redirect_url=/inventory"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                Sign in again.<span className="sr-only"> (opens in a new tab)</span>
              </Link>
            </>
          ) : message === CHANGED_ELSEWHERE ? (
            <span className="flex flex-wrap items-center gap-2">
              {message}
              <button
                type="button"
                className="btn btn-small"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </span>
          ) : (
            message
          )}
        </p>
      )}
    </div>
  );
}
