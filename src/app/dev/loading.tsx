export default function DevLoading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-5 py-4">
      <div className="h-8 w-64 rounded-xl bg-slate-800" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-24 rounded-xl bg-slate-900" />
        <div className="h-24 rounded-xl bg-slate-900" />
        <div className="h-24 rounded-xl bg-slate-900" />
        <div className="h-24 rounded-xl bg-slate-900" />
      </div>
      <div className="h-64 rounded-xl bg-slate-900" />
    </div>
  );
}
