export default function StudentLoading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse space-y-5 py-4">
      <div className="h-8 w-56 rounded-xl bg-paper-muted" />
      <div className="h-4 w-80 rounded-lg bg-paper-linen" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-24 rounded-2xl bg-white" />
        <div className="h-24 rounded-2xl bg-white" />
        <div className="h-24 rounded-2xl bg-white" />
        <div className="h-24 rounded-2xl bg-white" />
      </div>
      <div className="h-56 rounded-2xl bg-white" />
    </div>
  );
}
