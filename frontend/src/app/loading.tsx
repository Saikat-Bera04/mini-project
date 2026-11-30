export default function Loading() {
  return (
    <div className="p-8 space-y-6 animate-pulse">
      <div className="h-10 w-64 rounded-[8px] bg-black/10" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-32 rounded-[24px] bg-black/10" />
        <div className="h-32 rounded-[24px] bg-black/10" />
        <div className="h-32 rounded-[24px] bg-black/10" />
      </div>
    </div>
  );
}
