'use client';

import Link from 'next/link';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function PortalError({ reset, home }: { reset: () => void; home: string }) {
  return <section role="alert" className="max-w-lg mx-auto my-8 rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-8 space-y-4">
    <AlertCircle className="w-7 h-7 text-amber-400" aria-hidden="true" />
    <h2 className="text-lg font-bold text-white">Page could not load</h2>
    <p className="text-sm text-slate-400">Try again. If the issue continues, return to your dashboard.</p>
    <div className="flex flex-wrap gap-2">
      <button onClick={reset} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm"><RefreshCw className="w-4 h-4" /> Try again</button>
      <Link href={home} className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold">Dashboard</Link>
    </div>
  </section>;
}
