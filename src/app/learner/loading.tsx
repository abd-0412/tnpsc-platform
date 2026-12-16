export default function LearnerLoading() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
      <div className="h-10 w-64 bg-slate-800/80 rounded-2xl" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-28 bg-slate-900/80 border border-slate-800 rounded-2xl" />
        <div className="h-28 bg-slate-900/80 border border-slate-800 rounded-2xl" />
        <div className="h-28 bg-slate-900/80 border border-slate-800 rounded-2xl" />
      </div>
      <div className="h-64 bg-slate-900/80 border border-slate-800 rounded-3xl" />
    </div>
  );
}
