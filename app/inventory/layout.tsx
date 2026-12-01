import { UserButton } from "@clerk/nextjs";
import { ItemIcon } from "../ui/ItemIcon";
import { CHECK_SLOT_ID } from "./slots";

export default function InventoryLayout({ children }: LayoutProps<"/inventory">) {
  return (
    <>
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 pt-4">
        <p className="m-0 flex items-center gap-2 font-display text-lg">
          <ItemIcon kind="notebook" className="size-8" decorative />
          {/* On a phone, the name gives its room to "Do I have this?". */}
          <span className="max-sm:sr-only">Stationery Inventory</span>
        </p>
        <div className="flex items-center gap-2">
          {/* The stash screen puts "Do I have this?" here. */}
          <div id={CHECK_SLOT_ID} className="contents" />
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-3 pb-12">{children}</main>
    </>
  );
}
