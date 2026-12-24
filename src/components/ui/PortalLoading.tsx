export default function PortalLoading() {
  return <div role="status" aria-label="Loading page" className="max-w-6xl mx-auto space-y-5 animate-pulse">
    <div className="h-8 w-48 max-w-full bg-slate-800 rounded-xl" />
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {[0,1,2].map(i => <div key={i} className="h-28 bg-slate-900 border border-slate-800 rounded-2xl" />)}
    </div>
    <div className="h-56 bg-slate-900 border border-slate-800 rounded-2xl" />
    <span className="sr-only">Loading…</span>
  </div>;
}
