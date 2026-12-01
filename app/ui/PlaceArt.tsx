import type { PlaceType } from "@/lib/places";

// A place's container, drawn from the front in the app's ink style. Always
// decorative: the place's name says what it is.
const INK = "#3b2f3a";

function Backpack() {
  return (
    <>
      <path d="M36 22 Q50 6 64 22" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="20" y="20" width="60" height="74" rx="22" fill="#f4a3bd" stroke={INK} strokeWidth="3" />
      <path d="M30 40 H70" stroke={INK} strokeWidth="2.5" strokeDasharray="4 3" />
      <circle cx="70" cy="40" r="3" fill="#fffdf8" stroke={INK} strokeWidth="2" />
      <rect x="30" y="56" width="40" height="28" rx="10" fill="#f7cfc8" stroke={INK} strokeWidth="2.5" />
    </>
  );
}

function Desk() {
  return (
    <>
      <path d="M26 44 L22 24 L34 16" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M28 12 L42 12 L38 22 L32 22 Z" fill="#f5a524" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="8" y="44" width="84" height="10" rx="3" fill="#c99f74" stroke={INK} strokeWidth="3" />
      <rect x="13" y="54" width="7" height="38" fill="#b38660" stroke={INK} strokeWidth="2.5" />
      <rect x="80" y="54" width="7" height="38" fill="#b38660" stroke={INK} strokeWidth="2.5" />
      <rect x="50" y="54" width="30" height="18" rx="2" fill="#d8b38a" stroke={INK} strokeWidth="2.5" />
      <circle cx="65" cy="63" r="2.5" fill={INK} />
      <rect x="62" y="36" width="10" height="8" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="2" />
    </>
  );
}

function Shelf() {
  return (
    <>
      <rect x="18" y="6" width="64" height="88" rx="3" fill="#d8b38a" stroke={INK} strokeWidth="3" />
      <path d="M18 36 H82 M18 66 H82" stroke={INK} strokeWidth="3" />
      <g stroke={INK} strokeWidth="1.8">
        <rect x="24" y="14" width="8" height="22" fill="#4b4f63" />
        <rect x="32" y="12" width="7" height="24" fill="#cfe9da" />
        <rect x="39" y="16" width="9" height="20" fill="#f4a3bd" />
        <rect x="24" y="44" width="10" height="22" fill="#f5a524" />
        <rect x="34" y="46" width="7" height="20" fill="#4f7fc4" />
        <rect x="60" y="48" width="8" height="18" fill="#cfe9da" />
        <rect x="68" y="44" width="8" height="22" fill="#4b4f63" />
        <rect x="26" y="74" width="20" height="20" fill="#fffdf8" />
      </g>
    </>
  );
}

function Pouch() {
  return (
    <>
      <rect x="10" y="36" width="80" height="36" rx="18" fill="#c9b8ea" stroke={INK} strokeWidth="3" />
      <path d="M22 49 H78" stroke={INK} strokeWidth="2.5" strokeDasharray="4 3" />
      <path d="M78 49 L86 59" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function Box() {
  return (
    <>
      <path d="M14 38 L26 22 H74 L86 38 Z" fill="#e2b77f" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="14" y="38" width="72" height="52" rx="3" fill="#d8a565" stroke={INK} strokeWidth="3" />
      <rect x="40" y="50" width="20" height="10" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="2" />
    </>
  );
}

const ART: Record<PlaceType, () => React.JSX.Element> = {
  backpack: Backpack,
  desk: Desk,
  shelf: Shelf,
  pouch: Pouch,
  box: Box,
};

export function PlaceArt({ type, className }: { type: PlaceType; className?: string }) {
  const Drawing = ART[type];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <Drawing />
    </svg>
  );
}
