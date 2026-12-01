import { ItemIcon } from "../ui/ItemIcon";

export default function Loading() {
  return (
    <section className="window grid justify-items-center gap-3 py-10 text-center" aria-busy="true">
      <div className="pedestal w-full max-w-64">
        <ItemIcon kind="notebook" className="float size-20" decorative />
      </div>
      <p className="m-0 font-display text-lg">Opening your stash…</p>
    </section>
  );
}
