import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react';

export function PageHeading({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return <header className="ui-page-header"><div className="min-w-0 flex-1"><h1 className="ui-page-title">{title}</h1>{description && <p className="ui-muted mt-1">{description}</p>}</div>{actions && <div className="flex flex-wrap items-center gap-2 min-w-0">{actions}</div>}</header>;
}
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`ui-panel ${className}`}>{children}</section>;
}
export function SectionHeading({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 mb-4"><h2 className="ui-section-title">{title}</h2>{action}</div>;
}
export function ActionLink({ href, children, primary = false, icon: Icon }: { href: string; children: ReactNode; primary?: boolean; icon?: LucideIcon }) {
  return <Link href={href} className={`ui-button ${primary ? 'ui-button-primary' : ''}`}>{Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}<span className="min-w-0">{children}</span></Link>;
}
export function MetricCard({ label, value, icon: Icon, href }: { label: ReactNode; value: ReactNode; icon: LucideIcon; href?: string }) {
  const body = <><div className="flex items-center justify-between gap-2"><span className="ui-icon"><Icon aria-hidden="true" /></span>{href && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}</div><div className="ui-metric-value mt-3">{value}</div><div className="ui-muted mt-1">{label}</div></>;
  return href ? <Link href={href} className="ui-panel ui-focus-ring block hover:border-[var(--ui-accent)] transition-colors">{body}</Link> : <div className="ui-panel">{body}</div>;
}
export function NavigationRow({ href, title, detail, icon: Icon }: { href: string; title: ReactNode; detail?: ReactNode; icon: LucideIcon }) {
  return <Link href={href} className="ui-row ui-focus-ring"><span className="ui-icon"><Icon aria-hidden="true" /></span><div className="flex-1 min-w-0"><div className="font-semibold text-sm leading-relaxed break-words">{title}</div>{detail && <div className="ui-muted mt-0.5">{detail}</div>}</div><ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" /></Link>;
}
