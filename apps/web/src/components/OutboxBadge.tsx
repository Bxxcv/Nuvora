export default function OutboxBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      data-testid="outbox-badge"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10.5px] font-semibold text-amber-700"
    >
      Antrean: {count}
    </span>
  );
}
